from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="DSA_",
        env_file=".env",
        extra="ignore",
    )

    app_version: str = "0.1.0"
    db_path: Path = REPO_ROOT / "data" / "dsa-academy.db"
    content_dir: Path = REPO_ROOT / "content"
    frontend_dist: Path | None = REPO_ROOT / "frontend" / "dist"
    timezone: str = "UTC"
    tutor_provider: Literal["anthropic", "openai", "none"] = "anthropic"
    tutor_model: str = "claude-opus-5-5"
    openai_model: str = "gpt-4.1-mini"
    tutor_max_context_tokens: int = 6000
    cors_origin: str = "http://localhost:5173"
    runner_timeout_s: float = 8.0


@lru_cache
def get_settings() -> Settings:
    return Settings()
