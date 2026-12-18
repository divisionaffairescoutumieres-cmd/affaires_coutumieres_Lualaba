"""SQLite-backed rate limits shared by all API workers on the same database."""
import hashlib
import ipaddress
import sqlite3
from math import ceil
from time import time

from app import config


def client_ip(request) -> str:
    remote = request.client.host if request.client else "unknown"
    if remote not in config.TRUSTED_PROXY_IPS:
        return remote
    # Only use the forwarded address when the connecting proxy is explicitly
    # trusted and configured to overwrite the incoming header.
    forwarded = request.headers.get("x-forwarded-for", "").split(",", 1)[0].strip()
    try:
        return str(ipaddress.ip_address(forwarded)) if forwarded else remote
    except ValueError:
        return remote


def consume(key: str, limit: int, window_seconds: int, *, count: bool = True) -> int:
    """Record an event and return retry-after seconds, or zero when allowed."""
    now = int(time())
    key_hash = hashlib.sha256(key.encode("utf-8")).hexdigest()
    config.DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(config.DATABASE_PATH, timeout=5) as conn:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS request_rate_limits ("
            "key_hash TEXT PRIMARY KEY, window_start INTEGER NOT NULL, "
            "request_count INTEGER NOT NULL, last_seen INTEGER NOT NULL)"
        )
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            "SELECT window_start, request_count FROM request_rate_limits WHERE key_hash = ?",
            (key_hash,),
        ).fetchone()
        if row and now - row[0] < window_seconds and row[1] >= limit:
            retry_after = max(1, ceil(window_seconds - (now - row[0])))
            conn.commit()
            return retry_after
        if not count:
            conn.commit()
            return 0
        if row and now - row[0] < window_seconds:
            conn.execute(
                "UPDATE request_rate_limits SET request_count = request_count + 1, last_seen = ? WHERE key_hash = ?",
                (now, key_hash),
            )
        else:
            conn.execute(
                "INSERT INTO request_rate_limits (key_hash, window_start, request_count, last_seen) "
                "VALUES (?, ?, 1, ?) ON CONFLICT(key_hash) DO UPDATE SET "
                "window_start = excluded.window_start, request_count = 1, last_seen = excluded.last_seen",
                (key_hash, now, now),
            )
        conn.execute("DELETE FROM request_rate_limits WHERE last_seen < ?", (now - 24 * 60 * 60,))
        conn.commit()
    return 0


def reset(key: str) -> None:
    key_hash = hashlib.sha256(key.encode("utf-8")).hexdigest()
    with sqlite3.connect(config.DATABASE_PATH, timeout=5) as conn:
        conn.execute("DELETE FROM request_rate_limits WHERE key_hash = ?", (key_hash,))
