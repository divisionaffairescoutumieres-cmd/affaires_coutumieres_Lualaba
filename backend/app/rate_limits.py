"""Rate limits stored in the same database as application data."""
import hashlib
import ipaddress
from math import ceil
from time import time

from app import config
from app.database import get_conn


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
    with get_conn() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute(
            "SELECT window_start, request_count FROM request_rate_limits WHERE key_hash = ?",
            (key_hash,),
        ).fetchone()
        if row and now - row["window_start"] < window_seconds and row["request_count"] >= limit:
            retry_after = max(1, ceil(window_seconds - (now - row["window_start"])))
            conn.commit()
            return retry_after
        if not count:
            conn.commit()
            return 0
        if row and now - row["window_start"] < window_seconds:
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
    with get_conn() as conn:
        conn.execute("DELETE FROM request_rate_limits WHERE key_hash = ?", (key_hash,))

