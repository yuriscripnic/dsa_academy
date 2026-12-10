"""Health and configuration endpoints."""

from fastapi import APIRouter, Depends

from app.api.deps import get_settings
from app.config import Settings
from app.schemas.common import ConfigOut, HealthOut
from app.services.tutor_providers import has_anthropic_credentials

router = APIRouter(prefix="/api", tags=["meta"])


@router.get("/health", response_model=HealthOut)
def health(settings: Settings = Depends(get_settings)) -> HealthOut:
    return HealthOut(status="ok", version=settings.app_version)


@router.get("/config", response_model=ConfigOut)
def config(settings: Settings = Depends(get_settings)) -> ConfigOut:
    enabled = (
        settings.tutor_provider == "anthropic"
        and has_anthropic_credentials(settings)
    )
    return ConfigOut(
        tutor_enabled=enabled,
        tutor_provider=settings.tutor_provider,
        tutor_model=settings.tutor_model,
        app_version=settings.app_version,
    )
