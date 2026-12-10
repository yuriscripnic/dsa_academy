from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def test_health(tmp_path):
    app = create_app(Settings(db_path=tmp_path / "db.sqlite", content_dir=tmp_path / "content"))
    with TestClient(app) as client:
        response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "version": "0.1.0"}
