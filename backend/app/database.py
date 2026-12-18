"""Accès PostgreSQL en production, avec SQLite gardé pour le développement local."""
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone

from app import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS news (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL,
    published_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    url TEXT NOT NULL,
    published_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS media (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    media_type TEXT NOT NULL,
    url TEXT NOT NULL,
    published_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS app_settings (
    setting_key TEXT PRIMARY KEY,
    setting_value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS agents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    grade TEXT NOT NULL,
    level TEXT NOT NULL,
    unit_name TEXT NOT NULL,
    position TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'en_poste',
    assigned_at TEXT,
    is_public INTEGER NOT NULL DEFAULT 0,
    avatar_url TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_agents_org ON agents(level, grade, status);
CREATE TABLE IF NOT EXISTS request_rate_limits (
    key_hash TEXT PRIMARY KEY,
    window_start BIGINT NOT NULL,
    request_count INTEGER NOT NULL,
    last_seen BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS push_subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    created_at TEXT NOT NULL
);
"""


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


class ConnectionAdapter:
    """Expose SQLite-style qmark SQL on both SQLite and psycopg connections."""

    def __init__(self, connection, *, postgres: bool):
        self._connection = connection
        self._postgres = postgres

    def execute(self, query: str, parameters=()):
        if self._postgres:
            if query.strip().upper() == "BEGIN IMMEDIATE":
                query = "BEGIN"
            query = query.replace("?", "%s")
        return self._connection.execute(query, parameters)

    def __getattr__(self, name):
        return getattr(self._connection, name)


@contextmanager
def get_conn():
    postgres = bool(config.DATABASE_URL)
    if postgres:
        import psycopg
        from psycopg.rows import dict_row

        raw_conn = psycopg.connect(
            config.DATABASE_URL,
            row_factory=dict_row,
            connect_timeout=10,
        )
    else:
        if os.getenv("VERCEL"):
            raise RuntimeError("DATABASE_URL doit être défini sur Vercel pour utiliser PostgreSQL.")
        config.DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
        raw_conn = sqlite3.connect(config.DATABASE_PATH, timeout=5)
        raw_conn.row_factory = sqlite3.Row
    conn = ConnectionAdapter(raw_conn, postgres=postgres)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with get_conn() as conn:
        schema = SCHEMA.replace(
            "INTEGER PRIMARY KEY AUTOINCREMENT",
            "BIGSERIAL PRIMARY KEY" if config.DATABASE_URL else "INTEGER PRIMARY KEY AUTOINCREMENT",
        )
        for statement in schema.split(";"):
            if statement.strip():
                conn.execute(statement)
        if config.DATABASE_URL:
            agent_columns = {
                row["name"]
                for row in conn.execute(
                    "SELECT column_name AS name FROM information_schema.columns "
                    "WHERE table_schema = current_schema() AND table_name = 'agents'"
                ).fetchall()
            }
        else:
            agent_columns = {row["name"] for row in conn.execute("PRAGMA table_info(agents)").fetchall()}
        if "is_public" not in agent_columns:
            conn.execute("ALTER TABLE agents ADD COLUMN is_public INTEGER NOT NULL DEFAULT 0")
        if "avatar_url" not in agent_columns:
            conn.execute("ALTER TABLE agents ADD COLUMN avatar_url TEXT")
        document_url = "/documents/182.08.15.-Loi-du-25-aout-2015_Statut-des-chefs-coutumiers.pdf"
        seeded_document = conn.execute(
            "INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?) "
            "ON CONFLICT(setting_key) DO NOTHING RETURNING setting_key",
            ("initial_law_published", "1"),
        ).fetchone()
        if seeded_document is not None:
            if conn.execute("SELECT 1 FROM documents WHERE url = ?", (document_url,)).fetchone() is None:
                conn.execute(
                    "INSERT INTO documents (title, category, url, published_at) VALUES (?, ?, ?, ?)",
                    (
                        "Loi du 25 août 2015 portant statut des chefs coutumiers",
                        "Textes légaux",
                        document_url,
                        now_iso(),
                    ),
                )
        seeded_news = conn.execute(
            "INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?) "
            "ON CONFLICT(setting_key) DO NOTHING RETURNING setting_key",
            ("initial_news_seeded", "1"),
        ).fetchone()
        news_count = conn.execute("SELECT COUNT(*) AS count FROM news").fetchone()["count"]
        if seeded_news is not None and news_count == 0:
            conn.execute(
                "INSERT INTO news (title, summary, body, published_at) VALUES (?, ?, ?, ?)",
                (
                    "Mise en ligne du site de la Division",
                    "Ce site présente les bureaux de la Division, leurs missions et les moyens de les contacter.",
                    "La Division Provinciale des Affaires Coutumières ouvre son site officiel.\n\n"
                    "Vous y trouverez la présentation de ses bureaux, de leurs attributions, "
                    "ainsi que les documents et les actualités de la Division.",
                    now_iso(),
                ),
            )
