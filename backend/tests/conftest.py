from pathlib import Path

import pytest
from asgi_lifespan import LifespanManager
from httpx import ASGITransport, AsyncClient

from app.config import Settings
from app.main import create_app

ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture
async def app(tmp_path):
    app = create_app(
        Settings(
            db_path=tmp_path / "db.sqlite",
            content_dir=ROOT / "content",
            timezone="UTC",
            tutor_provider="none",
            runner_timeout_s=0.5,
        )
    )
    async with LifespanManager(app):
        yield app


@pytest.fixture
async def client(app):
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        yield client
