"""Streaming tutor endpoints."""

import json

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_content, get_session, get_settings, get_tutor_provider
from app.config import Settings
from app.content.registry import ContentRegistry
from app.schemas.tutor import TutorChatRequest
from app.services.tutor import TutorService
from app.services.tutor_providers import DisabledProvider, TutorProvider

router = APIRouter(prefix="/api", tags=["tutor"])


@router.post("/tutor/chat")
async def chat(
    request: TutorChatRequest,
    content: ContentRegistry = Depends(get_content),
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
    provider: TutorProvider = Depends(get_tutor_provider),
) -> StreamingResponse:
    try:
        content.problem(request.problem_slug)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="problem not found") from exc
    if isinstance(provider, DisabledProvider):
        raise HTTPException(status_code=503, detail="tutor is not configured")

    service = TutorService(
        session, content, provider, settings.tutor_max_context_tokens
    )

    async def events():
        async for event in service.stream(
            request.problem_slug,
            request.code,
            request.message,
            mode=request.mode,
            attempt_id=request.attempt_id,
        ):
            yield f"data: {json.dumps(event)}\n\n"

    return StreamingResponse(events(), media_type="text/event-stream")


@router.delete("/tutor/{slug}/messages", status_code=204)
async def clear(
    slug: str,
    content: ContentRegistry = Depends(get_content),
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings),
    provider: TutorProvider = Depends(get_tutor_provider),
) -> None:
    service = TutorService(
        session, content, provider, settings.tutor_max_context_tokens
    )
    await service.clear(slug)
