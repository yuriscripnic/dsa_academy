"""Algorithm playground catalog, hint, run, and trace endpoints."""

import json

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from app.api.deps import (
    get_playground_service,
    get_playground_tutor_service,
    get_tutor_provider,
)
from app.playground.schema import PlaygroundProject, PlaygroundStage
from app.schemas.catalog import ExampleOut, HintOut, ParameterOut
from app.schemas.playground import (
    PlaygroundApproachResultOut,
    PlaygroundCompareRequest,
    PlaygroundComparisonApproachOut,
    PlaygroundComparisonOut,
    PlaygroundGraphOut,
    PlaygroundListItemOut,
    PlaygroundProgressOut,
    PlaygroundProgressProjectOut,
    PlaygroundProjectDetailOut,
    PlaygroundProjectSummaryOut,
    PlaygroundRunRequest,
    PlaygroundRunResponse,
    PlaygroundScenarioOut,
    PlaygroundStageDetailOut,
    PlaygroundStageProgressOut,
    PlaygroundStageSummaryOut,
    PlaygroundTraceRequest,
    PlaygroundTraceResponse,
    PlaygroundTreeOut,
    PlaygroundTutorChatRequest,
    PlaygroundTutorHistoryOut,
    PlaygroundTutorMessageOut,
    PlaygroundVisualizationOut,
    TraceEventOut,
)
from app.schemas.run import RunErrorOut, RunSummaryOut
from app.services.grading import redact_for_client, run_error
from app.services.playground import (
    ApproachNotFoundError,
    ComparisonOutcome,
    PlaygroundHintOrderError,
    PlaygroundInputError,
    PlaygroundService,
    ProgressSummaryView,
    ProjectSummaryView,
    ScenarioNotFoundError,
    StageProgressView,
    VisualizationView,
)
from app.services.playground_tutor import PlaygroundTutorService
from app.services.runner import RunResult
from app.services.tutor_providers import DisabledProvider, TutorProvider

MAX_CODE_BYTES = 65536
router = APIRouter(prefix="/api/playground", tags=["playground"])


def _progress_out(view: StageProgressView) -> PlaygroundStageProgressOut:
    return PlaygroundStageProgressOut(
        completed=view.completed,
        completed_at=view.completed_at,
        independent_completed=view.independent_completed,
        max_hint_level=view.max_hint_level,
        reference_revealed=view.reference_revealed,
    )


def _project_summary_out(
    view: ProjectSummaryView,
) -> PlaygroundProjectSummaryOut:
    meta = view.project.meta
    return PlaygroundProjectSummaryOut(
        slug=meta.slug,
        title=meta.title,
        domain=meta.domain,
        short_description=meta.short_description,
        difficulty=meta.difficulty,
        estimated_minutes=meta.estimated_minutes,
        related_patterns=meta.related_patterns,
        algorithms=meta.algorithms,
        stages_total=len(view.project.stages),
        stages_completed=view.stages_completed,
        started=view.started,
        completed=view.completed,
        resume_stage_slug=view.resume_stage_slug,
    )


def _progress_summary_out(
    view: ProgressSummaryView,
) -> PlaygroundProgressOut:
    return PlaygroundProgressOut(
        projects_started=view.projects_started,
        projects_completed=view.projects_completed,
        stages_completed=view.stages_completed,
        stages_total=view.stages_total,
        independent_completions=view.independent_completions,
        experiments_executed=view.experiments_executed,
        comparisons_performed=view.comparisons_performed,
        hints_used=view.hints_used,
        reference_views=view.reference_views,
        total_attempts=view.total_attempts,
        projects=[
            PlaygroundProgressProjectOut(
                slug=project.slug,
                title=project.title,
                stages_total=project.stages_total,
                stages_completed=project.stages_completed,
                started=project.started,
                completed=project.completed,
            )
            for project in view.projects
        ],
    )


def _run_summary(result: RunResult) -> RunSummaryOut:
    passed = sum(1 for case in result.cases if case.passed)
    return RunSummaryOut(
        total=len(result.cases),
        passed=passed,
        failed=len(result.cases) - passed,
        duration_ms=result.duration_ms,
    )


def _visualization_out(
    view: VisualizationView | None,
) -> PlaygroundVisualizationOut | None:
    if view is None:
        return None
    graph = (
        PlaygroundGraphOut(
            nodes=view.graph.nodes,
            edges=view.graph.edges,
            weights=view.graph.weights,
        )
        if view.graph is not None
        else None
    )
    tree = (
        PlaygroundTreeOut(nodes=view.tree.nodes, edges=view.tree.edges)
        if view.tree is not None
        else None
    )
    items = (
        [
            PlaygroundListItemOut(id=item.id, label=item.label)
            for item in view.items
        ]
        if view.items is not None
        else None
    )
    return PlaygroundVisualizationOut(
        type=view.type, graph=graph, tree=tree, items=items
    )


def _comparison_out(outcome: ComparisonOutcome) -> PlaygroundComparisonOut:
    return PlaygroundComparisonOut(
        dataset_id=outcome.dataset_id,
        dataset_title=outcome.dataset_title,
        dataset_args=outcome.dataset_args,
        approaches=[
            PlaygroundApproachResultOut(
                id=approach.id,
                title=approach.title,
                time_complexity=approach.time_complexity,
                space_complexity=approach.space_complexity,
                status=approach.status,
                runs=approach.runs,
                median_ms=approach.median_ms,
                median_events=approach.median_events,
                median_visited=approach.median_visited,
                median_memory_kb=approach.median_memory_kb,
                result=approach.result,
                truncated=approach.truncated,
            )
            for approach in outcome.approaches
        ],
        note=outcome.note,
    )


def _project_or_404(
    service: PlaygroundService, project: str
) -> PlaygroundProject:
    try:
        return service.playground.project(project)
    except KeyError as exc:
        raise HTTPException(
            status_code=404, detail="playground project not found"
        ) from exc


def _stage_or_404(
    service: PlaygroundService, project: str, stage: str
) -> tuple[PlaygroundProject, PlaygroundStage]:
    project_obj = _project_or_404(service, project)
    try:
        return project_obj, service.playground.stage(project, stage)
    except KeyError as exc:
        raise HTTPException(
            status_code=404, detail="playground stage not found"
        ) from exc


@router.get("/progress", response_model=PlaygroundProgressOut)
async def get_progress(
    service: PlaygroundService = Depends(get_playground_service),
) -> PlaygroundProgressOut:
    view = await service.progress_summary()
    return _progress_summary_out(view)


@router.get("/projects", response_model=list[PlaygroundProjectSummaryOut])
async def list_projects(
    service: PlaygroundService = Depends(get_playground_service),
) -> list[PlaygroundProjectSummaryOut]:
    return [
        _project_summary_out(view) for view in await service.projects()
    ]


@router.get(
    "/projects/{project}", response_model=PlaygroundProjectDetailOut
)
async def get_project(
    project: str,
    service: PlaygroundService = Depends(get_playground_service),
) -> PlaygroundProjectDetailOut:
    project_obj = _project_or_404(service, project)
    summary = _project_summary_out(await service.project_summary(project))
    progress_map = await service.stage_progress_map(project_obj)
    return PlaygroundProjectDetailOut(
        **summary.model_dump(),
        objectives=project_obj.meta.objectives,
        prerequisites=project_obj.meta.prerequisites,
        overview=project_obj.overview,
        stages=[
            PlaygroundStageSummaryOut(
                slug=stage.meta.slug,
                title=stage.meta.title,
                order=stage.meta.order,
                progress=_progress_out(progress_map[stage.meta.slug]),
            )
            for stage in project_obj.stages
        ],
    )


@router.get(
    "/projects/{project}/stages/{stage}",
    response_model=PlaygroundStageDetailOut,
)
async def get_stage(
    project: str,
    stage: str,
    service: PlaygroundService = Depends(get_playground_service),
) -> PlaygroundStageDetailOut:
    project_obj, stage_obj = _stage_or_404(service, project, stage)
    progress = await service.stage_progress(project, stage)
    last_code = await service.stage_last_code(project, stage)
    slugs = [item.meta.slug for item in project_obj.stages]
    index = slugs.index(stage_obj.meta.slug)
    meta = stage_obj.meta
    revealed = [
        HintOut(level=hint.level, text=hint.text)
        for hint in stage_obj.hints
        if hint.level <= progress.max_hint_level and hint.level <= 4
    ]
    return PlaygroundStageDetailOut(
        project_slug=project_obj.meta.slug,
        project_title=project_obj.meta.title,
        slug=meta.slug,
        title=meta.title,
        order=meta.order,
        objective=meta.objective,
        statement=stage_obj.statement,
        constraints=meta.constraints,
        exploration_questions=meta.exploration_questions,
        completion_criteria=meta.completion_criteria,
        function_name=meta.function_name,
        parameters=[
            ParameterOut(name=parameter.name, type=parameter.type)
            for parameter in meta.parameters
        ],
        return_type=meta.return_type,
        time_complexity=meta.time_complexity,
        space_complexity=meta.space_complexity,
        visualization=meta.visualization,
        starter_code=stage_obj.starter_code,
        examples=[
            ExampleOut(args=case.args, expected=case.expected)
            for case in stage_obj.tests
            if case.visible
        ],
        hints=revealed,
        reference_revealed=progress.reference_revealed,
        reference_code=(
            stage_obj.reference_code
            if progress.max_hint_level >= 5
            else None
        ),
        progress=_progress_out(progress),
        last_code=last_code,
        scenarios=[
            PlaygroundScenarioOut(
                id=scenario.id,
                title=scenario.title,
                description=scenario.description,
                args=scenario.args,
            )
            for scenario in stage_obj.scenarios
        ],
        comparison=[
            PlaygroundComparisonApproachOut(
                id=approach.id,
                title=approach.title,
                time_complexity=approach.time_complexity,
                space_complexity=approach.space_complexity,
            )
            for approach in meta.comparison
        ],
        prev_stage_slug=slugs[index - 1] if index > 0 else None,
        next_stage_slug=(
            slugs[index + 1] if index + 1 < len(slugs) else None
        ),
    )


@router.post(
    "/projects/{project}/stages/{stage}/hints/{level}",
    response_model=HintOut,
)
async def reveal_hint(
    project: str,
    stage: str,
    level: int,
    service: PlaygroundService = Depends(get_playground_service),
) -> HintOut:
    _stage_or_404(service, project, stage)
    try:
        text = await service.reveal_hint(project, stage, level)
    except PlaygroundHintOrderError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(
            status_code=404, detail="playground stage not found"
        ) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return HintOut(level=level, text=text)


@router.post(
    "/projects/{project}/stages/{stage}/run",
    response_model=PlaygroundRunResponse,
)
async def run_stage(
    project: str,
    stage: str,
    request: PlaygroundRunRequest,
    service: PlaygroundService = Depends(get_playground_service),
) -> PlaygroundRunResponse:
    _stage_or_404(service, project, stage)
    if len(request.code.encode("utf-8")) > MAX_CODE_BYTES:
        raise HTTPException(
            status_code=413, detail="solution code exceeds 64 KiB"
        )
    try:
        outcome = await service.run_stage(
            project, stage, request.code, request.mode
        )
    except KeyError as exc:
        raise HTTPException(
            status_code=404, detail="playground stage not found"
        ) from exc
    return PlaygroundRunResponse(
        status=outcome.result.status,
        cases=redact_for_client(outcome.result.cases),
        summary=_run_summary(outcome.result),
        error=run_error(outcome.result),
        progress=_progress_out(outcome.progress),
    )


@router.post(
    "/projects/{project}/stages/{stage}/trace",
    response_model=PlaygroundTraceResponse,
)
async def trace_stage(
    project: str,
    stage: str,
    request: PlaygroundTraceRequest,
    service: PlaygroundService = Depends(get_playground_service),
) -> PlaygroundTraceResponse:
    _stage_or_404(service, project, stage)
    if len(request.code.encode("utf-8")) > MAX_CODE_BYTES:
        raise HTTPException(
            status_code=413, detail="solution code exceeds 64 KiB"
        )
    try:
        outcome = await service.trace_stage(
            project,
            stage,
            request.code,
            scenario_id=request.scenario_id,
            args=request.args,
            event_limit=request.event_limit,
        )
    except ScenarioNotFoundError as exc:
        raise HTTPException(
            status_code=404, detail="playground scenario not found"
        ) from exc
    except PlaygroundInputError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except KeyError as exc:
        raise HTTPException(
            status_code=404, detail="playground stage not found"
        ) from exc
    result = outcome.result
    error = (
        RunErrorOut(
            type=result.error_type or "Error",
            message=result.error_message or "Trace failed.",
            traceback=result.traceback,
        )
        if result.status == "error"
        else None
    )
    return PlaygroundTraceResponse(
        status=result.status,
        result=result.result,
        error=error,
        events=[
            TraceEventOut(
                step=event.step,
                type=event.type,
                ids=event.ids,
                changes=event.changes,
                state=event.state,
                explanation=event.explanation,
            )
            for event in result.events
        ],
        truncated=result.truncated,
        event_limit=outcome.event_limit,
        visualization=_visualization_out(outcome.visualization),
        progress=_progress_out(outcome.progress),
    )


@router.post(
    "/projects/{project}/stages/{stage}/compare",
    response_model=PlaygroundComparisonOut,
)
async def compare_stage(
    project: str,
    stage: str,
    request: PlaygroundCompareRequest,
    service: PlaygroundService = Depends(get_playground_service),
) -> PlaygroundComparisonOut:
    _stage_or_404(service, project, stage)
    try:
        outcome = await service.compare_stage(
            project,
            stage,
            request.approach_a,
            request.approach_b,
            request.dataset_id,
            request.runs,
        )
    except ApproachNotFoundError as exc:
        raise HTTPException(
            status_code=404, detail="playground approach not found"
        ) from exc
    except ScenarioNotFoundError as exc:
        raise HTTPException(
            status_code=404, detail="playground scenario not found"
        ) from exc
    except KeyError as exc:
        raise HTTPException(
            status_code=404, detail="playground stage not found"
        ) from exc
    except (PlaygroundInputError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return _comparison_out(outcome)


def _tutor_stage_or_404(
    service: PlaygroundTutorService, project: str, stage: str
) -> PlaygroundStage:
    try:
        service.playground.project(project)
    except KeyError as exc:
        raise HTTPException(
            status_code=404, detail="playground project not found"
        ) from exc
    try:
        return service.playground.stage(project, stage)
    except KeyError as exc:
        raise HTTPException(
            status_code=404, detail="playground stage not found"
        ) from exc


@router.post("/projects/{project}/stages/{stage}/chat")
async def chat_with_playground_tutor(
    project: str,
    stage: str,
    request: PlaygroundTutorChatRequest,
    service: PlaygroundTutorService = Depends(get_playground_tutor_service),
    provider: TutorProvider = Depends(get_tutor_provider),
) -> StreamingResponse:
    stage_obj = _tutor_stage_or_404(service, project, stage)
    if request.scenario_id is not None and not any(
        scenario.id == request.scenario_id
        for scenario in stage_obj.scenarios
    ):
        raise HTTPException(
            status_code=404, detail="playground scenario not found"
        )
    if isinstance(provider, DisabledProvider):
        raise HTTPException(
            status_code=503, detail="playground tutor is not configured"
        )

    async def events():
        async for event in service.stream(
            project,
            stage,
            request.code,
            request.message,
            request.scenario_id,
        ):
            yield f"data: {json.dumps(event)}\n\n"

    return StreamingResponse(events(), media_type="text/event-stream")


@router.get(
    "/projects/{project}/stages/{stage}/messages",
    response_model=PlaygroundTutorHistoryOut,
)
async def list_playground_tutor_messages(
    project: str,
    stage: str,
    service: PlaygroundTutorService = Depends(get_playground_tutor_service),
) -> PlaygroundTutorHistoryOut:
    _tutor_stage_or_404(service, project, stage)
    rows = await service.history(project, stage)
    return PlaygroundTutorHistoryOut(
        messages=[
            PlaygroundTutorMessageOut(
                id=row.id,
                role=row.role,
                content=row.content,
                created_at=row.created_at,
            )
            for row in rows
        ]
    )


@router.delete("/projects/{project}/stages/{stage}/messages", status_code=204)
async def clear_playground_tutor_messages(
    project: str,
    stage: str,
    service: PlaygroundTutorService = Depends(get_playground_tutor_service),
) -> None:
    _tutor_stage_or_404(service, project, stage)
    await service.clear(project, stage)
