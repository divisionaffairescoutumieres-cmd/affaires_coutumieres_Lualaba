"""Configuration lue depuis l'environnement (fichier .env en développement)."""
import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
DATABASE_PATH = Path(os.getenv("DATABASE_PATH", BASE_DIR / "data" / "site.db"))
# Vercel's function filesystem is ephemeral and only /tmp is writable.
DEFAULT_MEDIA_DIR = Path("/tmp/uploads") if os.getenv("VERCEL") else BASE_DIR / "data" / "uploads"
MEDIA_DIR = Path(os.getenv("MEDIA_DIR", DEFAULT_MEDIA_DIR))
VERCEL_BLOB_STORE_ID = os.getenv("BLOB_STORE_ID", "").strip()
VERCEL_BLOB_TOKEN = os.getenv("BLOB_READ_WRITE_TOKEN", "").strip()
ADMIN_TOKEN = os.getenv("ADMIN_TOKEN", "")
VAPID_PUBLIC_KEY = os.getenv("VAPID_PUBLIC_KEY", "").strip()
VAPID_PRIVATE_KEY = os.getenv("VAPID_PRIVATE_KEY", "").strip()
VAPID_SUBJECT = os.getenv("VAPID_SUBJECT", "mailto:divisionaffairescoutumieres@gmail.com").strip()
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
    if origin.strip()
]
TRUSTED_PROXY_IPS = {
    address.strip()
    for address in os.getenv("TRUSTED_PROXY_IPS", "").split(",")
    if address.strip()
}
FRONTEND_DIST = Path(os.getenv("FRONTEND_DIST", BASE_DIR.parent / "frontend" / "dist"))
DIVISION_FILE = BASE_DIR / "app" / "data" / "division.json"
