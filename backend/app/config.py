from datetime import UTC, datetime, tzinfo
from functools import lru_cache
from pathlib import Path
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import AliasChoices, Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[2]


def resolve_timezone(name: str | None) -> tzinfo:
    if not name:
        return datetime.now().astimezone().tzinfo or UTC
    try:
        return ZoneInfo(name)
    except ZoneInfoNotFoundError as exc:
        raise ValueError(f"unknown timezone: {name}") from exc


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="DSA_",
        env_file=REPO_ROOT / ".env",
        extra="ignore",
    )

    app_version: str = "0.1.0"
    db_path: Path = REPO_ROOT / "data" / "dsa-academy.db"
    content_dir: Path = REPO_ROOT / "content"
    frontend_dist: Path | None = REPO_ROOT / "frontend" / "dist"
    timezone: str | None = None
    tutor_provider: Literal["anthropic", "openai", "none"] = "openai"
    tutor_model: str = "claude-opus-5-5"
    openai_model: str = "deepseek-v4.1-flash"
    openai_base_url: str = "https://opencode.ai/inference/go/openai/v1"
    openai_api_key: SecretStr | None = Field(
        default=None,
        validation_alias=AliasChoices(
            "DSA_OPENAI_API_KEY", "OPENCODE_API_KEY", "OPENAI_API_KEY"
        ),
    )
    openai_extra_headers: dict[str, str] = Field(default_factory=dict)
    tutor_max_context_tokens: int = 6000
    cors_origin: str = "http://localhost:5173"
    runner_timeout_s: float = 8.0
    playground_trace_limit: int = Field(default=500, ge=1, le=2000)
    anthropic_api_key: SecretStr | None = Field(
        default=None, validation_alias="ANTHROPIC_API_KEY"
    )

    @property
    def tz(self) -> tzinfo:
        return resolve_timezone(self.timezone)


@lru_cache
def get_settings() -> Settings:
    return Settings()
