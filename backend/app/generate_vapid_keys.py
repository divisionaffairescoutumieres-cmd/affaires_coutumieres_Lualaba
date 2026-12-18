"""Génère une paire de clés Web Push VAPID pour les variables d'environnement."""
from base64 import urlsafe_b64encode

from cryptography.hazmat.primitives import serialization
from py_vapid import Vapid


def _base64url(value: bytes) -> str:
    return urlsafe_b64encode(value).decode("ascii").rstrip("=")


def main() -> None:
    vapid = Vapid()
    vapid.generate_keys()
    private_key = vapid.private_key.private_bytes(
        encoding=serialization.Encoding.DER,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )
    public_key = vapid.public_key.public_bytes(
        encoding=serialization.Encoding.X962,
        format=serialization.PublicFormat.UncompressedPoint,
    )
    print(f"VAPID_PUBLIC_KEY={_base64url(public_key)}")
    print(f"VAPID_PRIVATE_KEY={_base64url(private_key)}")


if __name__ == "__main__":
    main()
