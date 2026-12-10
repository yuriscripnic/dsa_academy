"""Pattern and problem catalog endpoints."""

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_progress_service
from app.content.schema import PatternContent
from app.schemas.catalog import (
    ExampleOut,
    HintOut,
    LastAttemptOut,
    ParameterOut,
    PatternOut,
    ProblemDetailOut,
    ProblemSummaryOut,
)
from app.services.progress import PatternSummary, ProgressService

router = APIRouter(prefix="/api", tags=["catalog"])


def pattern_out(pattern: PatternContent, summary: PatternSummary) -> PatternOut:
    return PatternOut(
        slug=pattern.slug,
        title=pattern.title,
        description=pattern.description,
        notes=pattern.notes,
        recognition_signals=pattern.recognition_signals,
        use_when=pattern.use_when,
        avoid_when=pattern.avoid_when,
        typical_complexity=pattern.typical_complexity,
        common_mistakes=pattern.common_mistakes,
        order=pattern.order,
        total_problems=summary.total_problems,
        mastered=summary.mastered,
        solved_with_hints=summary.solved_with_hints,
        in_progress=summary.in_progress,
        average_hint_level=summary.average_hint_level,
    )


@router.get("/patterns", response_model=list[PatternOut])
async def list_patterns(
    service: ProgressService = Depends(get_progress_service),
) -> list[PatternOut]:
    summaries = {
        summary.slug: summary for summary in await service.pattern_summaries()
    }
    return [
        pattern_out(pattern, summaries[pattern.slug])
        for pattern in service.content.patterns()
    ]


@router.get("/problems", response_model=list[ProblemSummaryOut])
async def list_problems(
    pattern: str | None = None,
    service: ProgressService = Depends(get_progress_service),
) -> list[ProblemSummaryOut]:
    result: list[ProblemSummaryOut] = []
    for problem in service.content.problems(pattern):
        view = await service.progress_for(problem.meta.slug)
        result.append(
            ProblemSummaryOut(
                slug=problem.meta.slug,
                title=problem.meta.title,
                pattern=problem.meta.pattern,
                difficulty=problem.meta.difficulty,
                estimated_minutes=problem.meta.estimated_minutes,
                mastery_state=view.mastery_state,
            )
        )
    return result


@router.get("/problems/{slug}", response_model=ProblemDetailOut)
async def get_problem(
    slug: str,
    service: ProgressService = Depends(get_progress_service),
) -> ProblemDetailOut:
    try:
        problem = service.content.problem(slug)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="problem not found") from exc

    view = await service.progress_for(slug)
    last = await service.latest_attempt(slug)
    last_attempt = (
        LastAttemptOut(
            id=last.id,
            mode=last.mode,
            status=last.status,
            passed=last.passed,
            total=last.total,
            created_at=last.created_at,
            code=last.code,
        )
        if last is not None
        else None
    )
    revealed = [
        HintOut(level=hint.level, text=hint.text)
        for hint in problem.hints
        if hint.level <= view.max_hint_level
    ]
    return ProblemDetailOut(
        slug=problem.meta.slug,
        title=problem.meta.title,
        pattern=problem.meta.pattern,
        difficulty=problem.meta.difficulty,
        estimated_minutes=problem.meta.estimated_minutes,
        function_name=problem.meta.function_name,
        parameters=[
            ParameterOut(name=parameter.name, type=parameter.type)
            for parameter in problem.meta.parameters
        ],
        return_type=problem.meta.return_type,
        time_complexity=problem.meta.time_complexity,
        space_complexity=problem.meta.space_complexity,
        tags=problem.meta.tags,
        statement=problem.statement,
        examples=[
            ExampleOut(args=case.args, expected=case.expected)
            for case in problem.tests
            if case.visible
        ],
        starter_code=problem.starter_code,
        hints=revealed,
        reference_revealed=view.max_hint_level == 5,
        reference_code=(
            problem.reference_code if view.max_hint_level == 5 else None
        ),
        mastery_state=view.mastery_state,
        max_hint_level=view.max_hint_level,
        last_attempt=last_attempt,
    )
