"""Interview session endpoints."""

import json
from collections.abc import AsyncIterator

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from app.api.deps import get_interview_service
from app.schemas.interview import (
    InterviewChatRequest,
    InterviewCreateRequest,
    InterviewFinishRequest,
    InterviewMessageOut,
    InterviewProblemOut,
    InterviewSessionOut,
    InterviewSessionSummaryOut,
)
from app.services.interview import InterviewService
from app.services.tutor_providers import DisabledProvider

router = APIRouter(prefix="/api/interview", tags=["interview"])


def _problem_title(service: InterviewService, slug: str) -> str:
    try:
        return service.content.problem(slug).meta.title
    except KeyError:
        return slug


def _problem_out(
    service: InterviewService, slug: str
) -> InterviewProblemOut:
    try:
        problem = service.content.problem(slug)
    except KeyError:
        return InterviewProblemOut(
            slug=slug,
            title=slug,
            difficulty="unknown",
            estimated_minutes=0,
            function_name="",
            parameters=[],
            return_type="",
            statement="This problem is no longer in the curriculum.",
            examples=[],
            starter_code="",
        )
    return InterviewProblemOut(**service.problem_payload(problem))


def _session_out(
    service: InterviewService, session, messages
) -> InterviewSessionOut:
    return InterviewSessionOut(
        id=session.id,
        difficulty=session.difficulty,
        time_limit_s=session.time_limit_s,
        started_at=session.started_at,
        finished_at=session.finished_at,
        status=session.status,
        problem=_problem_out(service, session.problem_slug),
        messages=[
            InterviewMessageOut(
                id=row.id,
                role=row.role,
                content=row.content,
                created_at=row.created_at,
            )
            for row in messages
        ],
        report=session.report,
        verdict=session.verdict,
    )


async def _sse(events: AsyncIterator[dict[str, object]]) -> AsyncIterator[str]:
    async for event in events:
        yield f"data: {json.dumps(event)}\n\n"


@router.post("/sessions", response_model=InterviewSessionOut)
async def create_session(
    request: InterviewCreateRequest,
    service: InterviewService = Depends(get_interview_service),
) -> InterviewSessionOut:
    session = await service.create_session(request.difficulty)
    messages = await service.messages(session.id)
    return _session_out(service, session, messages)


@router.get("/sessions", response_model=list[InterviewSessionSummaryOut])
async def list_sessions(
    limit: int = 10,
    service: InterviewService = Depends(get_interview_service),
) -> list[InterviewSessionSummaryOut]:
    rows = await service.recent(limit=limit)
    return [
        InterviewSessionSummaryOut(
            id=row.id,
            problem_title=_problem_title(service, row.problem_slug),
            difficulty=row.difficulty,
            status=row.status,
            started_at=row.started_at,
            finished_at=row.finished_at,
            verdict=row.verdict,
        )
        for row in rows
    ]


@router.get("/sessions/{session_id}", response_model=InterviewSessionOut)
async def session_detail(
    session_id: int,
    service: InterviewService = Depends(get_interview_service),
) -> InterviewSessionOut:
    try:
        session = await service.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="interview not found") from exc
    messages = await service.messages(session_id)
    return _session_out(service, session, messages)


@router.post("/sessions/{session_id}/chat")
async def chat(
    session_id: int,
    request: InterviewChatRequest,
    service: InterviewService = Depends(get_interview_service),
) -> StreamingResponse:
    try:
        session = await service.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="interview not found") from exc
    if session.status != "active":
        raise HTTPException(status_code=409, detail="interview is finished")
    if isinstance(service.provider, DisabledProvider):
        raise HTTPException(
            status_code=503, detail="interviewer is not configured"
        )
    return StreamingResponse(
        _sse(service.stream_chat(session_id, request.message, request.code)),
        media_type="text/event-stream",
    )


@router.post("/sessions/{session_id}/finish")
async def finish(
    session_id: int,
    request: InterviewFinishRequest,
    service: InterviewService = Depends(get_interview_service),
) -> StreamingResponse:
    try:
        await service.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="interview not found") from exc
    return StreamingResponse(
        _sse(service.stream_report(session_id, request.code)),
        media_type="text/event-stream",
    )
