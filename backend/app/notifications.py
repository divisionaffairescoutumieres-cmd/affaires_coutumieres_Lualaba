"""Diffusion Web Push aux navigateurs qui ont choisi de s'abonner."""
from concurrent.futures import ThreadPoolExecutor
import json
import logging

from app import config
from app.database import get_conn

logger = logging.getLogger(__name__)


def notify_publication(title: str, body: str, url: str, tag: str) -> None:
    """Envoie une notification courte; une panne Push ne bloque pas la publication."""
    if not config.VAPID_PUBLIC_KEY or not config.VAPID_PRIVATE_KEY:
        return

    try:
        with get_conn() as conn:
            subscriptions = [dict(row) for row in conn.execute(
                "SELECT endpoint, p256dh, auth FROM push_subscriptions"
            ).fetchall()]
    except Exception:
        logger.warning("Impossible de charger les inscriptions aux notifications.")
        return
    if not subscriptions:
        return

    payload = json.dumps({
        "title": title[:120],
        "body": body[:180],
        "url": url,
        "tag": tag[:120],
    }, ensure_ascii=False)

    def send(subscription: dict) -> tuple[str, int | None]:
        from pywebpush import WebPushException, webpush

        try:
            webpush(
                subscription_info={
                    "endpoint": subscription["endpoint"],
                    "keys": {"p256dh": subscription["p256dh"], "auth": subscription["auth"]},
                },
                data=payload,
                vapid_private_key=config.VAPID_PRIVATE_KEY,
                vapid_claims={"sub": config.VAPID_SUBJECT},
                ttl=60 * 60,
                timeout=5,
            )
            return subscription["endpoint"], None
        except WebPushException as error:
            return subscription["endpoint"], error.status_code
        except Exception:
            logger.warning("Envoi d'une notification Web Push impossible.")
            return subscription["endpoint"], None

    with ThreadPoolExecutor(max_workers=16) as executor:
        expired = [endpoint for endpoint, code in executor.map(send, subscriptions) if code in (404, 410)]

    if expired:
        try:
            with get_conn() as conn:
                for endpoint in expired:
                    conn.execute("DELETE FROM push_subscriptions WHERE endpoint = ?", (endpoint,))
        except Exception:
            logger.warning("Impossible de nettoyer des inscriptions expirées.")
