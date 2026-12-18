"""Routes réservées au personnel (jeton requis dans l'en-tête X-Admin-Token)."""
import json
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status

from app import config
from app.database import get_conn, now_iso
from app.notifications import notify_publication
from app.schemas import AgentIn, AgentOut, DocumentIn, DocumentOut, MediaOut, MediaUpdate, MessageOut, NewsIn, NewsOut
from app.security import require_admin

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(require_admin)])
MEDIA_EXTENSIONS = {
    ".gif": "image",
    ".jpeg": "image",
    ".jpg": "image",
    ".png": "image",
    ".webp": "image",
    ".mp4": "video",
    ".mov": "video",
    ".ogg": "video",
    ".webm": "video",
}
MAX_MEDIA_BYTES = 50 * 1024 * 1024
MAX_AGENT_AVATAR_BYTES = 5 * 1024 * 1024
AGENT_AVATAR_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
DOCUMENT_EXTENSIONS = {".csv", ".doc", ".docx", ".odt", ".pdf", ".ppt", ".pptx", ".txt", ".xls", ".xlsx"}


def _delete(table: str, item_id: int, label: str) -> Response:
    with get_conn() as conn:
        cur = conn.execute(f"DELETE FROM {table} WHERE id = ?", (item_id,))  # noqa: S608 (table fixe)
    if cur.rowcount == 0:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"{label} introuvable.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/check")
def check() -> dict:
    return {"ok": True}


# --- Personnel -------------------------------------------------------------
def _validate_agent_grade(payload: AgentIn) -> None:
    with config.DIVISION_FILE.open(encoding="utf-8") as source:
        grades = {item["grade"] for item in json.load(source)["grades"]}
    if payload.grade not in grades:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Le grade doit figurer dans le cadre organique.")


@router.get("/agents", response_model=list[AgentOut])
def list_agents() -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM agents ORDER BY lower(full_name), id").fetchall()
    return [dict(row) for row in rows]


@router.post("/agents", response_model=AgentOut, status_code=status.HTTP_201_CREATED)
def create_agent(payload: AgentIn) -> dict:
    _validate_agent_grade(payload)
    timestamp = now_iso()
    with get_conn() as conn:
        cur = conn.execute(
            "INSERT INTO agents (full_name, grade, level, unit_name, position, status, assigned_at, is_public, created_at, updated_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id",
            (payload.full_name, payload.grade, payload.level, payload.unit_name, payload.position, payload.status,
             payload.assigned_at.isoformat() if payload.assigned_at else None, int(payload.is_public and payload.status != "sorti"), timestamp, timestamp),
        )
        row = conn.execute("SELECT * FROM agents WHERE id = ?", (cur.fetchone()["id"],)).fetchone()
    return dict(row)


@router.put("/agents/{agent_id}", response_model=AgentOut)
def update_agent(agent_id: int, payload: AgentIn) -> dict:
    _validate_agent_grade(payload)
    with get_conn() as conn:
        cur = conn.execute(
            "UPDATE agents SET full_name = ?, grade = ?, level = ?, unit_name = ?, position = ?, status = ?, "
            "assigned_at = ?, is_public = ?, updated_at = ? WHERE id = ?",
            (payload.full_name, payload.grade, payload.level, payload.unit_name, payload.position, payload.status,
             payload.assigned_at.isoformat() if payload.assigned_at else None,
             int(payload.is_public and payload.status != "sorti"), now_iso(), agent_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Agent introuvable.")
        row = conn.execute("SELECT * FROM agents WHERE id = ?", (agent_id,)).fetchone()
    result = dict(row)
    if result["is_public"] and result["avatar_url"] and result["status"] != "sorti":
        notify_publication("Info sur les agents", result["full_name"], "/info-agents", f"agent-{agent_id}")
    return result


@router.delete("/agents/{agent_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_agent(agent_id: int) -> Response:
    with get_conn() as conn:
        row = conn.execute("SELECT avatar_url FROM agents WHERE id = ?", (agent_id,)).fetchone()
        if row is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Agent introuvable.")
        conn.execute("DELETE FROM agents WHERE id = ?", (agent_id,))
    if row["avatar_url"] and row["avatar_url"].startswith("/uploads/"):
        (config.MEDIA_DIR / Path(row["avatar_url"]).name).unlink(missing_ok=True)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/agents/{agent_id}/avatar", response_model=AgentOut)
async def upload_agent_avatar(agent_id: int, file: UploadFile = File(...)) -> dict:
    extension = Path(file.filename or "").suffix.lower()
    if extension not in AGENT_AVATAR_EXTENSIONS:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Utilisez une photo JPG, PNG ou WebP.")

    with get_conn() as conn:
        current = conn.execute("SELECT avatar_url FROM agents WHERE id = ?", (agent_id,)).fetchone()
    if current is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Agent introuvable.")

    config.MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"agent-{uuid4().hex}{extension}"
    destination = config.MEDIA_DIR / filename
    size = 0
    try:
        with destination.open("wb") as output:
            while chunk := await file.read(256 * 1024):
                size += len(chunk)
                if size > MAX_AGENT_AVATAR_BYTES:
                    raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "La photo dépasse la limite de 5 Mo.")
                output.write(chunk)
        if not size:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Le fichier photo est vide.")
        with get_conn() as conn:
            conn.execute("UPDATE agents SET avatar_url = ?, updated_at = ? WHERE id = ?", (f"/uploads/{filename}", now_iso(), agent_id))
            row = conn.execute("SELECT * FROM agents WHERE id = ?", (agent_id,)).fetchone()
        old_url = current["avatar_url"]
        if old_url and old_url.startswith("/uploads/"):
            (config.MEDIA_DIR / Path(old_url).name).unlink(missing_ok=True)
        result = dict(row)
        if result["is_public"] and result["status"] != "sorti":
            notify_publication("Info sur les agents", result["full_name"], "/info-agents", f"agent-{agent_id}")
        return result
    except Exception:
        destination.unlink(missing_ok=True)
        raise
    finally:
        await file.close()


@router.delete("/agents/{agent_id}/avatar", response_model=AgentOut)
def delete_agent_avatar(agent_id: int) -> dict:
    with get_conn() as conn:
        row = conn.execute("SELECT avatar_url FROM agents WHERE id = ?", (agent_id,)).fetchone()
        if row is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Agent introuvable.")
        conn.execute("UPDATE agents SET avatar_url = NULL, is_public = 0, updated_at = ? WHERE id = ?", (now_iso(), agent_id))
        updated = conn.execute("SELECT * FROM agents WHERE id = ?", (agent_id,)).fetchone()
    if row["avatar_url"] and row["avatar_url"].startswith("/uploads/"):
        (config.MEDIA_DIR / Path(row["avatar_url"]).name).unlink(missing_ok=True)
    return dict(updated)


# --- Actualités -------------------------------------------------------------
@router.post("/news", response_model=NewsOut, status_code=status.HTTP_201_CREATED)
def create_news(payload: NewsIn) -> dict:
    with get_conn() as conn:
        cur = conn.execute(
            "INSERT INTO news (title, summary, body, published_at) VALUES (?, ?, ?, ?) RETURNING id",
            (payload.title, payload.summary, payload.body, now_iso()),
        )
        row = conn.execute("SELECT * FROM news WHERE id = ?", (cur.fetchone()["id"],)).fetchone()
    result = dict(row)
    notify_publication("Nouvelle actualité", result["summary"] or result["title"], f"/actualites/{result['id']}", f"news-{result['id']}")
    return result


@router.put("/news/{news_id}", response_model=NewsOut)
def update_news(news_id: int, payload: NewsIn) -> dict:
    with get_conn() as conn:
        cur = conn.execute(
            "UPDATE news SET title = ?, summary = ?, body = ? WHERE id = ?",
            (payload.title, payload.summary, payload.body, news_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Actualité introuvable.")
        row = conn.execute("SELECT * FROM news WHERE id = ?", (news_id,)).fetchone()
    return dict(row)


@router.delete("/news/{news_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_news(news_id: int) -> Response:
    return _delete("news", news_id, "Actualité")


# --- Documents --------------------------------------------------------------
@router.post("/documents", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
def create_document(payload: DocumentIn) -> dict:
    with get_conn() as conn:
        cur = conn.execute(
            "INSERT INTO documents (title, category, url, published_at) VALUES (?, ?, ?, ?) RETURNING id",
            (payload.title, payload.category, payload.url, now_iso()),
        )
        row = conn.execute("SELECT * FROM documents WHERE id = ?", (cur.fetchone()["id"],)).fetchone()
    result = dict(row)
    notify_publication("Nouveau document", result["title"], "/documentation", f"document-{result['id']}")
    return result


@router.post("/documents/upload", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    title: str = Form(..., min_length=3, max_length=200),
    category: str = Form(..., min_length=2, max_length=80),
) -> dict:
    extension = Path(file.filename or "").suffix.lower()
    if extension not in DOCUMENT_EXTENSIONS:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Format de document non pris en charge.")

    config.MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}{extension}"
    destination = config.MEDIA_DIR / filename
    size = 0
    try:
        with destination.open("wb") as output:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_MEDIA_BYTES:
                    raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Le fichier dépasse la limite de 50 Mo.")
                output.write(chunk)
        with get_conn() as conn:
            cursor = conn.execute(
                "INSERT INTO documents (title, category, url, published_at) VALUES (?, ?, ?, ?) RETURNING id",
                (title.strip(), category.strip(), f"/uploads/{filename}", now_iso()),
            )
            row = conn.execute("SELECT * FROM documents WHERE id = ?", (cursor.fetchone()["id"],)).fetchone()
        result = dict(row)
        notify_publication("Nouveau document", result["title"], "/documentation", f"document-{result['id']}")
        return result
    except Exception:
        destination.unlink(missing_ok=True)
        raise
    finally:
        await file.close()


@router.put("/documents/{doc_id}", response_model=DocumentOut)
def update_document(doc_id: int, payload: DocumentIn) -> dict:
    with get_conn() as conn:
        cur = conn.execute(
            "UPDATE documents SET title = ?, category = ?, url = ? WHERE id = ?",
            (payload.title, payload.category, payload.url, doc_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Document introuvable.")
        row = conn.execute("SELECT * FROM documents WHERE id = ?", (doc_id,)).fetchone()
    return dict(row)


@router.delete("/documents/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(doc_id: int) -> Response:
    return _delete("documents", doc_id, "Document")


# --- Médias ---------------------------------------------------------------
@router.post("/media", response_model=MediaOut, status_code=status.HTTP_201_CREATED)
async def create_media(
    file: UploadFile = File(...),
    title: str = Form(..., min_length=3, max_length=160),
    description: str = Form(default="", max_length=2000),
) -> dict:
    extension = Path(file.filename or "").suffix.lower()
    media_type = MEDIA_EXTENSIONS.get(extension)
    if media_type is None:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Format non pris en charge.")

    config.MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}{extension}"
    destination = config.MEDIA_DIR / filename
    size = 0
    try:
        with destination.open("wb") as output:
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_MEDIA_BYTES:
                    raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Le fichier dépasse la limite de 50 Mo.")
                output.write(chunk)
        with get_conn() as conn:
            cursor = conn.execute(
                "INSERT INTO media (title, description, media_type, url, published_at) VALUES (?, ?, ?, ?, ?) RETURNING id",
                (title.strip(), description.strip(), media_type, f"/uploads/{filename}", now_iso()),
            )
            row = conn.execute("SELECT * FROM media WHERE id = ?", (cursor.fetchone()["id"],)).fetchone()
        result = dict(row)
        notify_publication("Nouveau média", result["title"], "/mediatheque", f"media-{result['id']}")
        return result
    except Exception:
        destination.unlink(missing_ok=True)
        raise
    finally:
        await file.close()


@router.put("/media/{media_id}", response_model=MediaOut)
def update_media(media_id: int, payload: MediaUpdate) -> dict:
    with get_conn() as conn:
        cur = conn.execute(
            "UPDATE media SET title = ?, description = ? WHERE id = ?",
            (payload.title, payload.description, media_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Média introuvable.")
        row = conn.execute("SELECT * FROM media WHERE id = ?", (media_id,)).fetchone()
    return dict(row)


@router.delete("/media/{media_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_media(media_id: int) -> Response:
    with get_conn() as conn:
        row = conn.execute("SELECT url FROM media WHERE id = ?", (media_id,)).fetchone()
        if row is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Média introuvable.")
        conn.execute("DELETE FROM media WHERE id = ?", (media_id,))
    if row["url"].startswith("/uploads/"):
        (config.MEDIA_DIR / Path(row["url"]).name).unlink(missing_ok=True)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Messages reçus ---------------------------------------------------------
@router.get("/messages", response_model=list[MessageOut])
def list_messages() -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM messages ORDER BY created_at DESC, id DESC").fetchall()
    return [dict(r) for r in rows]


@router.delete("/messages/{message_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_message(message_id: int) -> Response:
    return _delete("messages", message_id, "Message")
