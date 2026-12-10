from pathlib import Path

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

ROOT = Path(__file__).resolve().parents[2]


def test_serves_built_frontend(tmp_path):
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text("<html><body>DSA Academy</body></html>")
    app = create_app(
        Settings(
            db_path=tmp_path / "db.sqlite",
            content_dir=ROOT / "content",
            frontend_dist=dist,
            tutor_provider="none",
            timezone="UTC",
        )
    )
    with TestClient(app) as client:
        response = client.get("/")
    assert response.status_code == 200
    assert "DSA Academy" in response.text
