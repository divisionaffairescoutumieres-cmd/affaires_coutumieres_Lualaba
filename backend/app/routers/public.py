"""Routes publiques : structure de la Division, actualités, documents, contact."""
import json
from functools import lru_cache

from fastapi import APIRouter, HTTPException, Query, Request, status

from app import config
from app.database import get_conn, now_iso
from app.schemas import ContactIn, DocumentOut, MediaOut, NewsOut, PublicAgentOut
from app.rate_limits import client_ip, consume

router = APIRouter(prefix="/api", tags=["public"])


@lru_cache(maxsize=1)
def load_division() -> dict:
    with open(config.DIVISION_FILE, encoding="utf-8") as f:
        return json.load(f)


@router.get("/health")
def health() -> dict:
    return {"status": "ok"}


@router.get("/division")
def division() -> dict:
    return load_division()


@router.get("/services/{slug}")
def service_detail(slug: str) -> dict:
    for service in load_division()["services"]:
        if service["slug"] == slug:
            return service
    raise HTTPException(status.HTTP_404_NOT_FOUND, "Bureau introuvable.")


@router.get("/news", response_model=list[NewsOut])
def list_news(limit: int = Query(default=20, ge=1, le=100)) -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM news ORDER BY published_at DESC, id DESC LIMIT ?", (limit,)
        ).fetchall()
    return [dict(r) for r in rows]


@router.get("/news/{news_id}", response_model=NewsOut)
def get_news(news_id: int) -> dict:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM news WHERE id = ?", (news_id,)).fetchone()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Actualité introuvable.")
    return dict(row)


@router.get("/documents", response_model=list[DocumentOut])
def list_documents() -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM documents ORDER BY category, published_at DESC, id DESC"
        ).fetchall()
    return [dict(r) for r in rows]


@router.get("/media", response_model=list[MediaOut])
def list_media() -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM media ORDER BY published_at DESC, id DESC").fetchall()
    return [dict(r) for r in rows]


@router.get("/agents", response_model=list[PublicAgentOut])
def list_public_agents() -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT id, full_name, position, avatar_url, created_at AS published_at "
            "FROM agents WHERE is_public = 1 AND avatar_url IS NOT NULL AND status != 'sorti' "
            "ORDER BY full_name COLLATE NOCASE, id"
        ).fetchall()
    return [dict(row) for row in rows]


@router.post("/contact", status_code=status.HTTP_201_CREATED)
def send_message(payload: ContactIn, request: Request) -> dict:
    confirmation = {"ok": True, "message": "Votre message a bien été envoyé. La Division vous répondra."}
    if payload.website:  # robot : on fait semblant de réussir sans rien enregistrer
        return confirmation
    client_key = client_ip(request)
    retry_after = consume(f"contact:{client_key}", 5, 15 * 60)
    if retry_after:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Trop de messages envoyés. Réessayez plus tard.",
            headers={"Retry-After": str(retry_after)},
        )
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO messages (name, email, subject, message, created_at) VALUES (?, ?, ?, ?, ?)",
            (payload.name, payload.email, payload.subject, payload.message, now_iso()),
        )
    return confirmation
