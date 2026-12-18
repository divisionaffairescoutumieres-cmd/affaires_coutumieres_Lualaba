"""Accès SQLite (bibliothèque standard, aucune dépendance en plus)."""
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
"""


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@contextmanager
def get_conn():
    config.DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(config.DATABASE_PATH)
    conn.row_factory = sqlite3.Row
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
        conn.executescript(SCHEMA)
        agent_columns = {row["name"] for row in conn.execute("PRAGMA table_info(agents)").fetchall()}
        if "is_public" not in agent_columns:
            conn.execute("ALTER TABLE agents ADD COLUMN is_public INTEGER NOT NULL DEFAULT 0")
        if "avatar_url" not in agent_columns:
            conn.execute("ALTER TABLE agents ADD COLUMN avatar_url TEXT")
        document_url = "/documents/182.08.15.-Loi-du-25-aout-2015_Statut-des-chefs-coutumiers.pdf"
        seeded_document = conn.execute(
            "SELECT 1 FROM app_settings WHERE setting_key = ?", ("initial_law_published",)
        ).fetchone()
        if seeded_document is None:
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
            conn.execute(
                "INSERT INTO app_settings (setting_key, setting_value) VALUES (?, ?)",
                ("initial_law_published", "1"),
            )
        if conn.execute("SELECT COUNT(*) FROM news").fetchone()[0] == 0:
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
