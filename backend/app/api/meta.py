"""Health and configuration endpoints."""

import os

from fastapi import APIRouter, Depends

from app.api.deps import get_settings
from app.config import Settings
from app.schemas.common import ConfigOut, HealthOut

router = APIRouter(prefix="/api", tags=["meta"])


@router.get("/health", response_model=HealthOut)
def health(settings: Settings = Depends(get_settings)) -> HealthOut:
    return HealthOut(status="ok", version=settings.app_version)


@router.get("/config", response_model=ConfigOut)
def config(settings: Settings = Depends(get_settings)) -> ConfigOut:
    if settings.tutor_provider == "anthropic":
        enabled = bool(os.environ.get("ANTHROPIC_API_KEY"))
    elif settings.tutor_provider == "openai":
        enabled = bool(os.environ.get("OPENAI_API_KEY"))
    else:
        enabled = False
    return ConfigOut(
        tutor_enabled=enabled,
        tutor_provider=settings.tutor_provider,
        tutor_model=settings.tutor_model,
        app_version=settings.app_version,
    )
