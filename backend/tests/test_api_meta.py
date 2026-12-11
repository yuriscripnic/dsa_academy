from pathlib import Path

from asgi_lifespan import LifespanManager
from httpx import ASGITransport, AsyncClient

from app.config import Settings
from app.main import create_app

ROOT = Path(__file__).resolve().parents[2]


async def test_health_and_config(client):
    assert (await client.get("/api/health")).json() == {
        "status": "ok",
        "version": "0.1.0",
    }
    config = (await client.get("/api/config")).json()
    assert config["tutor_enabled"] is False
    assert config["tutor_model"] == "claude-opus-5-5"


async def test_dashboard_starts_empty(client):
    body = (await client.get("/api/dashboard")).json()
    assert body["profile"]["total_xp"] == 0
    assert len(body["patterns"]) == 5
    assert "continue_problem" in body and "weakest_pattern" in body


async def test_config_reports_openai_when_configured(tmp_path):
    app = create_app(
        Settings(
            db_path=tmp_path / "db.sqlite",
            content_dir=ROOT / "content",
            timezone="UTC",
            tutor_provider="openai",
            openai_api_key="key",
        )
    )
    async with LifespanManager(app), AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        body = (await client.get("/api/config")).json()
    assert body["tutor_enabled"] is True
    assert body["tutor_provider"] == "openai"
    assert body["tutor_model"] == "deepseek-v4.1-flash"
