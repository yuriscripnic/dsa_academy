from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

CONTENT = Path(__file__).resolve().parents[2] / "content"


def test_health(tmp_path):
    app = create_app(
        Settings(db_path=tmp_path / "db.sqlite", content_dir=CONTENT)
    )
    with TestClient(app) as client:
        response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "version": "0.1.0"}
