"""Stockage durable des fichiers publiés sur Vercel, local en développement."""
from pathlib import Path
import os

from fastapi import HTTPException, UploadFile, status

from app import config

CHUNK_SIZE = 256 * 1024


def _use_blob() -> bool:
    return bool(config.VERCEL_BLOB_STORE_ID or config.VERCEL_BLOB_TOKEN)


async def save_upload(file: UploadFile, filename: str, max_bytes: int) -> str:
    """Enregistre le fichier et retourne une URL durable ou le chemin local."""
    if not _use_blob() and os.getenv("VERCEL"):
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Le stockage des fichiers n'est pas configuré. Connectez un stockage Vercel Blob au projet.",
        )

    config.MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    destination = config.MEDIA_DIR / filename
    size = 0

    try:
        if _use_blob():
            # Vérifie la taille sans charger tout le fichier en mémoire, puis
            # transmet le flux du fichier au SDK Vercel.
            while chunk := await file.read(CHUNK_SIZE):
                size += len(chunk)
                if size > max_bytes:
                    raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Le fichier dépasse la taille maximale autorisée.")
            if not size:
                raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Le fichier est vide.")
            await file.seek(0)

            from vercel import blob

            uploaded = await blob.put_blob(
                filename,
                file,
                access="public",
                content_length=size,
                add_random_suffix=False,
            )
            return uploaded.url

        with destination.open("wb") as output:
            while chunk := await file.read(CHUNK_SIZE):
                size += len(chunk)
                if size > max_bytes:
                    raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Le fichier dépasse la taille maximale autorisée.")
                output.write(chunk)
        if not size:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Le fichier est vide.")
        return f"/uploads/{filename}"
    except Exception:
        destination.unlink(missing_ok=True)
        raise


async def delete_upload(url: str | None) -> None:
    """Supprime un fichier local ou Blob, selon l'URL enregistrée."""
    if not url:
        return
    if url.startswith("https://") and ".public.blob.vercel-storage.com/" in url:
        from vercel import blob

        await blob.delete_blob(url)
    elif url.startswith("/uploads/"):
        (config.MEDIA_DIR / Path(url).name).unlink(missing_ok=True)
