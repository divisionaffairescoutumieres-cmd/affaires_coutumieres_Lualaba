"""Protection de l'espace du personnel par jeton."""
import hmac
from fastapi import Request

from fastapi import Header, HTTPException, status

from app import config
from app.rate_limits import client_ip, consume, reset

ADMIN_ATTEMPTS = 10
ADMIN_WINDOW_SECONDS = 15 * 60


def _client_key(request: Request) -> str:
    return client_ip(request)


def require_admin(request: Request, x_admin_token: str | None = Header(default=None)) -> None:
    client_key = f"admin:{_client_key(request)}"
    retry_after = consume(client_key, ADMIN_ATTEMPTS, ADMIN_WINDOW_SECONDS, count=False)
    if retry_after:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Trop de tentatives. Réessayez plus tard.",
            headers={"Retry-After": str(retry_after)},
        )
    expected = config.ADMIN_TOKEN
    if not expected:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "L'espace du personnel est désactivé : définissez ADMIN_TOKEN dans le fichier .env.",
        )
    if not x_admin_token or not hmac.compare_digest(x_admin_token.encode(), expected.encode()):
        retry_after = consume(client_key, ADMIN_ATTEMPTS, ADMIN_WINDOW_SECONDS)
        if retry_after:
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "Trop de tentatives. Réessayez plus tard.",
                headers={"Retry-After": str(retry_after)},
            )
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Jeton d'accès invalide.")
    reset(client_key)
