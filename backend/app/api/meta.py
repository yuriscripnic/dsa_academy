"""Health and configuration endpoints."""

from fastapi import APIRouter, Depends

from app.api.deps import get_settings
from app.config import Settings
from app.schemas.common import ConfigOut, HealthOut
from app.services.tutor_providers import DisabledProvider, build_provider

router = APIRouter(prefix="/api", tags=["meta"])


@router.get("/health", response_model=HealthOut)
def health(settings: Settings = Depends(get_settings)) -> HealthOut:
    return HealthOut(status="ok", version=settings.app_version)


@router.get("/config", response_model=ConfigOut)
def config(settings: Settings = Depends(get_settings)) -> ConfigOut:
    provider = build_provider(settings)
    model = (
        settings.openai_model
        if settings.tutor_provider == "openai"
        else settings.tutor_model
    )
    return ConfigOut(
        tutor_enabled=not isinstance(provider, DisabledProvider),
        tutor_provider=settings.tutor_provider,
        tutor_model=model,
        app_version=settings.app_version,
    )
