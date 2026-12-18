import pytest
from fastapi.testclient import TestClient

from app import config
from app.database import init_db
from app.main import app

TOKEN = {"X-Admin-Token": "secret-test"}


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "DATABASE_PATH", tmp_path / "test.db")
    monkeypatch.setattr(config, "MEDIA_DIR", tmp_path / "uploads")
    monkeypatch.setattr(config, "ADMIN_TOKEN", "secret-test")
    with TestClient(app) as c:
        yield c


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_division_structure(client):
    data = client.get("/api/division").json()
    assert len(data["services"]) == 6
    assert sum(s["effectif"] for s in data["services"]) + 1 == data["niveaux"][0]["effectif"]
    for level, key in zip(data["niveaux"], ["province", "territoire", "antenne"]):
        assert sum(g[key] for g in data["grades"]) == level["effectif"]


def test_service_detail(client):
    assert client.get("/api/services/statut-chefs-coutumiers").status_code == 200
    assert client.get("/api/services/inconnu").status_code == 404


def test_news_lifecycle(client):
    assert client.get("/api/news").status_code == 200  # actualité de bienvenue
    payload = {"title": "Réunion provinciale", "summary": "", "body": "Compte rendu de la réunion."}
    assert client.post("/api/admin/news", json=payload).status_code == 401
    created = client.post("/api/admin/news", json=payload, headers=TOKEN)
    assert created.status_code == 201
    news_id = created.json()["id"]
    assert client.get(f"/api/news/{news_id}").json()["title"] == "Réunion provinciale"
    updated = client.put(f"/api/admin/news/{news_id}", json={**payload, "title": "Réunion officielle"}, headers=TOKEN)
    assert updated.status_code == 200
    assert client.get(f"/api/news/{news_id}").json()["title"] == "Réunion officielle"
    assert client.delete(f"/api/admin/news/{news_id}", headers=TOKEN).status_code == 204
    assert client.get(f"/api/news/{news_id}").status_code == 404


def test_documents(client):
    published = client.get("/api/documents").json()
    assert len(published) == 1
    assert published[0]["title"] == "Loi du 25 août 2015 portant statut des chefs coutumiers"
    initial_document_id = published[0]["id"]
    doc = {"title": "Formulaire de demande", "category": "Formulaires", "url": "https://exemple.cd/f.pdf"}
    created = client.post("/api/admin/documents", json=doc, headers=TOKEN)
    assert created.status_code == 201
    doc_id = created.json()["id"]
    assert len(client.get("/api/documents").json()) == 2
    updated = client.put(
        f"/api/admin/documents/{doc_id}",
        json={**doc, "title": "Formulaire actualisé"},
        headers=TOKEN,
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Formulaire actualisé"
    uploaded = client.post(
        "/api/admin/documents/upload",
        headers=TOKEN,
        data={"title": "Loi provinciale", "category": "Textes légaux"},
        files={"file": ("loi.pdf", b"pdf-content", "application/pdf")},
    )
    assert uploaded.status_code == 201
    assert uploaded.json()["url"].startswith("/uploads/")
    assert (config.MEDIA_DIR / uploaded.json()["url"].rsplit("/", 1)[-1]).is_file()
    bad = {**doc, "url": "javascript:alert(1)"}
    assert client.post("/api/admin/documents", json=bad, headers=TOKEN).status_code == 422
    assert client.delete(f"/api/admin/documents/{initial_document_id}", headers=TOKEN).status_code == 204
    init_db()
    assert all(item["id"] != initial_document_id for item in client.get("/api/documents").json())


def test_media_lifecycle(client):
    response = client.post(
        "/api/admin/media",
        headers=TOKEN,
        data={"title": "Réunion au village", "description": "Rencontre avec les autorités coutumières."},
        files={"file": ("reunion.jpg", b"image-content", "image/jpeg")},
    )
    assert response.status_code == 201
    media = response.json()
    assert media["media_type"] == "image"
    assert client.get("/api/media").json()[0]["title"] == "Réunion au village"

    updated = client.put(
        f"/api/admin/media/{media['id']}",
        json={"title": "Rencontre officielle", "description": "Légende mise à jour."},
        headers=TOKEN,
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Rencontre officielle"

    stored_file = config.MEDIA_DIR / media["url"].rsplit("/", 1)[-1]
    assert stored_file.is_file()
    assert client.delete(f"/api/admin/media/{media['id']}", headers=TOKEN).status_code == 204
    assert not stored_file.exists()
    assert client.get("/api/media").json() == []


def test_contact_and_admin_inbox(client):
    msg = {"name": "Jean Mukendi", "email": "jean@exemple.cd", "subject": "Question", "message": "Bonjour, je souhaite un renseignement."}
    assert client.post("/api/contact", json=msg).status_code == 201
    inbox = client.get("/api/admin/messages", headers=TOKEN).json()
    assert len(inbox) == 1 and inbox[0]["name"] == "Jean Mukendi"


def test_contact_honeypot_and_validation(client):
    spam = {"name": "Robot", "email": "bot@exemple.cd", "subject": "Promo", "message": "Achetez maintenant vite.", "website": "http://spam"}
    assert client.post("/api/contact", json=spam).status_code == 201
    assert client.get("/api/admin/messages", headers=TOKEN).json() == []
    assert client.post("/api/contact", json={**spam, "website": "", "email": "pas-un-email"}).status_code == 422


def test_admin_disabled_without_token(client, monkeypatch):
    monkeypatch.setattr(config, "ADMIN_TOKEN", "")
    assert client.get("/api/admin/check", headers=TOKEN).status_code == 503
