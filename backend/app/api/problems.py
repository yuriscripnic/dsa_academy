"""Problem hint, run, and mistake endpoints."""

from dataclasses import asdict

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_progress_service, get_settings
from app.config import Settings
from app.schemas.catalog import HintOut
from app.schemas.profile import ProfileOut
from app.schemas.run import (
    MistakeOut,
    MistakeRequest,
    ProgressOut,
    RunErrorOut,
    RunRequest,
    RunResponse,
    RunSummaryOut,
)
from app.services.grading import case_specs, redact_for_client
from app.services.progress import HintOrderError, ProgressService
from app.services.runner import RunResult, SubprocessRunner

router = APIRouter(prefix="/api", tags=["problems"])


def _run_error(result: RunResult) -> RunErrorOut | None:
    if result.fatal is not None:
        return RunErrorOut(
            type=str(result.fatal.get("fatal", "Error")),
            message=str(result.fatal.get("message", "The runner failed.")),
        )
    if result.status == "error" and not any(
        case.error_type for case in result.cases
    ):
        return RunErrorOut(
            type="Error",
            message="The runner exited without producing results.",
        )
    return None


@router.post("/problems/{slug}/hints/{level}", response_model=HintOut)
async def reveal_hint(
    slug: str,
    level: int,
    service: ProgressService = Depends(get_progress_service),
) -> HintOut:
    try:
        text = await service.reveal_hint(slug, level)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="problem not found") from exc
    except HintOrderError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return HintOut(level=level, text=text)


@router.post("/problems/{slug}/run", response_model=RunResponse)
async def run_problem(
    slug: str,
    request: RunRequest,
    service: ProgressService = Depends(get_progress_service),
    settings: Settings = Depends(get_settings),
) -> RunResponse:
    try:
        problem = service.content.problem(slug)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="problem not found") from exc

    if len(request.code.encode("utf-8")) > 65536:
        raise HTTPException(status_code=413, detail="solution code exceeds 64 KiB")

    runner = SubprocessRunner()
    result = await runner.run(
        request.code,
        case_specs(problem, visible_only=request.mode == "run"),
        timeout_s=settings.runner_timeout_s,
    )
    outcome = await service.record_submission(
        problem, request.code, request.mode, result
    )
    progress = await service.progress_for(slug)
    return RunResponse(
        attempt_id=outcome.attempt_id,
        status=result.status,
        cases=redact_for_client(result.cases),
        summary=RunSummaryOut(
            total=len(result.cases),
            passed=sum(1 for case in result.cases if case.passed),
            failed=sum(1 for case in result.cases if not case.passed),
            duration_ms=result.duration_ms,
        ),
        xp_awarded=outcome.xp_awarded,
        mistake_type=outcome.mistake_type,
        profile=ProfileOut(**asdict(outcome.profile)),
        progress=ProgressOut(**asdict(progress)),
        error=_run_error(result),
    )


@router.post("/problems/{slug}/mistakes", response_model=MistakeOut)
async def classify_mistake(
    slug: str,
    request: MistakeRequest,
    service: ProgressService = Depends(get_progress_service),
) -> MistakeOut:
    try:
        service.content.problem(slug)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="problem not found") from exc
    try:
        mistake = await service.add_manual_mistake(
            slug, request.attempt_id, request.type, request.note
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return MistakeOut(
        id=mistake.id,
        problem_slug=mistake.problem_slug,
        attempt_id=mistake.attempt_id,
        type=mistake.type,
        source=mistake.source,
        note=mistake.note,
    )
