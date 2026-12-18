"""Inscription publique des appareils aux notifications de publication."""
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException, Request, status

from app import config
from app.database import get_conn, now_iso
from app.rate_limits import client_ip, consume
from app.schemas import PushSubscriptionIn, PushUnsubscribeIn

router = APIRouter(prefix="/api/push", tags=["notifications"])
ALLOWED_PUSH_HOSTS = (
    "fcm.googleapis.com",
    "push.services.mozilla.com",
    "push.apple.com",
    "notify.windows.com",
)


def validate_endpoint(endpoint: str) -> None:
    parsed = urlsplit(endpoint)
    host = (parsed.hostname or "").lower().rstrip(".")
    try:
        port = parsed.port
    except ValueError:
        port = -1
    if (
        parsed.scheme != "https"
        or not host
        or parsed.username
        or parsed.password
        or port not in (None, 443)
        or not any(host == allowed or host.endswith("." + allowed) for allowed in ALLOWED_PUSH_HOSTS)
    ):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Adresse de notification non prise en charge.")


@router.get("/config")
def push_config() -> dict:
    enabled = bool(config.VAPID_PUBLIC_KEY and config.VAPID_PRIVATE_KEY)
    return {"enabled": enabled, "public_key": config.VAPID_PUBLIC_KEY if enabled else None}


@router.post("/subscriptions", status_code=status.HTTP_201_CREATED)
def save_subscription(payload: PushSubscriptionIn, request: Request) -> dict:
    if not config.VAPID_PUBLIC_KEY or not config.VAPID_PRIVATE_KEY:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Les notifications ne sont pas encore configurées.")
    validate_endpoint(payload.endpoint)
    retry_after = consume(f"push-subscribe:{client_ip(request)}", 20, 60 * 60)
    if retry_after:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Trop d’inscriptions. Réessayez plus tard.",
            headers={"Retry-After": str(retry_after)},
        )
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO push_subscriptions (endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, ?) "
            "ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, created_at = excluded.created_at",
            (payload.endpoint, payload.keys.p256dh, payload.keys.auth, now_iso()),
        )
    return {"ok": True}


@router.post("/unsubscribe")
def remove_subscription(payload: PushUnsubscribeIn) -> dict:
    validate_endpoint(payload.endpoint)
    with get_conn() as conn:
        conn.execute("DELETE FROM push_subscriptions WHERE endpoint = ?", (payload.endpoint,))
    return {"ok": True}
