"""FastAPI dependencies."""

from collections.abc import AsyncIterator
from zoneinfo import ZoneInfo

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.content.registry import ContentRegistry
from app.services.progress import ProgressService
from app.services.tutor_providers import TutorProvider


def get_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_content(request: Request) -> ContentRegistry:
    return request.app.state.content


async def get_session(request: Request) -> AsyncIterator[AsyncSession]:
    async with request.app.state.session_factory() as session:
        yield session


def get_progress_service(
    settings: Settings = Depends(get_settings),
    content: ContentRegistry = Depends(get_content),
    session: AsyncSession = Depends(get_session),
) -> ProgressService:
    return ProgressService(session, content, ZoneInfo(settings.timezone))


def get_tutor_provider(request: Request) -> TutorProvider:
    return request.app.state.tutor_provider
