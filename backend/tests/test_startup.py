import shutil
from pathlib import Path

import pytest
import yaml
from fastapi.testclient import TestClient

from app.config import Settings
from app.content.registry import ContentError
from app.main import create_app

ROOT = Path(__file__).resolve().parents[2]


def test_startup_fails_on_missing_content_file(tmp_path):
    content = tmp_path / "content"
    shutil.copytree(ROOT / "content", content)
    (content / "problems/arrays-hash-maps/pair-sum-indices/hints.yaml").unlink()
    app = create_app(
        Settings(
            db_path=tmp_path / "db.sqlite",
            content_dir=content,
            frontend_dist=None,
            tutor_provider="none",
            timezone="UTC",
        )
    )
    with pytest.raises(ContentError), TestClient(app):
        pass


def test_startup_fails_on_unknown_technique_project(tmp_path):
    content = tmp_path / "content"
    shutil.copytree(ROOT / "content", content)
    path = content / "techniques/dijkstra-lazy-heap.yaml"
    data = yaml.safe_load(path.read_text())
    data["projects"] = ["no-such-project"]
    path.write_text(yaml.safe_dump(data))
    app = create_app(
        Settings(
            db_path=tmp_path / "db.sqlite",
            content_dir=content,
            frontend_dist=None,
            tutor_provider="none",
            timezone="UTC",
        )
    )
    with pytest.raises(ContentError, match="unknown project"), TestClient(app):
        pass
