from pathlib import Path

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings
from app.db.models import (
    Attempt,
    HintReveal,
    Mistake,
    PlaygroundAttempt,
    PlaygroundHintReveal,
    PlaygroundStageProgress,
    ProblemProgress,
    XpEvent,
)
from app.db.session import init_db, session_factory
from app.playground.loader import PlaygroundRegistry, load_playground
from app.services.playground import (
    PlaygroundHintOrderError,
    PlaygroundService,
)
from app.services.runner import CaseResult, RunResult

ROOT = Path(__file__).resolve().parents[2]


def run_result(passed: bool) -> RunResult:
    return RunResult(
        status="passed" if passed else "failed",
        cases=[CaseResult("case", True, passed, 5)],
        duration_ms=5,
        stdout="",
        stderr="",
    )


async def count_rows(session: AsyncSession, model: type) -> int:
    return int(
        (
            await session.execute(select(func.count()).select_from(model))
        ).scalar_one()
    )


@pytest.fixture
async def setup(tmp_path):
    db = tmp_path / "db.sqlite"
    await init_db(db)
    registry = PlaygroundRegistry(load_playground(ROOT / "content" / "playground"))
    settings = Settings(_env_file=None)
    return db, registry, settings


@pytest.mark.asyncio
async def test_catalog_starts_not_started_and_resumes_first_stage(setup):
    db, registry, settings = setup
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        summaries = await service.projects()
        assert len(summaries) == 6
        assert [summary.project.meta.slug for summary in summaries] == [
            "route-planner",
            "search-engine",
            "task-scheduler",
            "telemetry-lab",
            "budget-planner",
            "puzzle-solver",
        ]
        summary = summaries[0]
        assert summary.project.meta.slug == "route-planner"
        assert summary.started is False
        assert summary.stages_completed == 0
        assert summary.resume_stage_slug == "graph-representation"
        assert summary.completed is False

        search = summaries[1]
        assert search.started is False
        assert search.stages_completed == 0
        assert search.resume_stage_slug == "linear-search"
        assert search.completed is False

        scheduler = summaries[2]
        assert scheduler.started is False
        assert scheduler.stages_completed == 0
        assert scheduler.resume_stage_slug == "task-queue"
        assert scheduler.completed is False

        telemetry = summaries[3]
        assert telemetry.project.meta.slug == "telemetry-lab"
        assert telemetry.started is False
        assert telemetry.stages_completed == 0
        assert telemetry.resume_stage_slug == "balanced-stream"
        assert telemetry.completed is False

        budget = summaries[4]
        assert budget.project.meta.slug == "budget-planner"
        assert budget.started is False
        assert budget.stages_completed == 0
        assert budget.resume_stage_slug == "grid-routes"
        assert budget.completed is False

        puzzle = summaries[5]
        assert puzzle.project.meta.slug == "puzzle-solver"
        assert puzzle.started is False
        assert puzzle.stages_completed == 0
        assert puzzle.resume_stage_slug == "subset-claims"
        assert puzzle.completed is False

        assert await service.project_summary("route-planner") == summary
        with pytest.raises(KeyError):
            await service.project_summary("unknown-project")


@pytest.mark.asyncio
async def test_reveal_hint_enforces_order_and_returns_reference_at_five(setup):
    db, registry, settings = setup
    stage = registry.stage("route-planner", "graph-representation")
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)

        with pytest.raises(PlaygroundHintOrderError):
            await service.reveal_hint("route-planner", "graph-representation", 2)

        for invalid in (0, 6):
            with pytest.raises(ValueError):
                await service.reveal_hint(
                    "route-planner", "graph-representation", invalid
                )

        for level in (1, 2, 3, 4):
            expected = next(hint.text for hint in stage.hints if hint.level == level)
            assert (
                await service.reveal_hint(
                    "route-planner", "graph-representation", level
                )
                == expected
            )

        level_two = next(hint.text for hint in stage.hints if hint.level == 2)
        assert (
            await service.reveal_hint("route-planner", "graph-representation", 2)
            == level_two
        )
        assert (
            await service.reveal_hint("route-planner", "graph-representation", 5)
            == stage.reference_code
        )

        view = await service.stage_progress("route-planner", "graph-representation")
        assert view.max_hint_level == 5
        assert view.reference_revealed is True


@pytest.mark.asyncio
async def test_submit_pass_completes_and_independent_resolve_upgrades(setup):
    db, registry, settings = setup
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        first = await service.record_run_result(
            "route-planner",
            "graph-representation",
            "independent code",
            "submit",
            run_result(True),
        )
        assert first.completed is True
        assert first.independent_completed is True
        assert first.completed_at is not None

    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        await service.reveal_hint("route-planner", "bfs", 1)
        hinted = await service.record_run_result(
            "route-planner", "bfs", "hinted code", "submit", run_result(True)
        )
        assert hinted.completed is True
        assert hinted.independent_completed is False
        assert hinted.completed_at is not None
        completed_at = hinted.completed_at

        resolved = await service.record_run_result(
            "route-planner", "bfs", "clean code", "submit", run_result(True)
        )
        assert resolved.completed is True
        assert resolved.independent_completed is True
        assert resolved.completed_at == completed_at


@pytest.mark.asyncio
async def test_run_and_trace_never_complete(setup):
    db, registry, settings = setup
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        after_run = await service.record_run_result(
            "route-planner", "graph-representation", "code", "run", run_result(True)
        )
        assert after_run.completed is False
        assert after_run.completed_at is None

        after_trace = await service.record_run_result(
            "route-planner", "graph-representation", "code", "trace", run_result(True)
        )
        assert after_trace.completed is False
        assert after_trace.completed_at is None

        after_failed_submit = await service.record_run_result(
            "route-planner", "graph-representation", "code", "submit", run_result(False)
        )
        assert after_failed_submit.completed is False
        assert after_failed_submit.completed_at is None


@pytest.mark.asyncio
async def test_resume_skips_completed_stages(setup):
    db, registry, settings = setup
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        for stage_slug in ("graph-representation", "bfs", "dfs"):
            await service.record_run_result(
                "route-planner", stage_slug, "code", "submit", run_result(True)
            )
        partial = await service.project_summary("route-planner")
        assert partial.resume_stage_slug == "weighted-graph"
        assert partial.stages_completed == 3
        assert partial.started is True
        assert partial.completed is False

        await service.record_run_result(
            "route-planner",
            "weighted-graph",
            "code",
            "submit",
            run_result(True),
        )
        after_weighted = await service.project_summary("route-planner")
        assert after_weighted.completed is False
        assert after_weighted.resume_stage_slug == "dijkstra"
        assert after_weighted.stages_completed == 4

        for stage_slug in ("dijkstra", "shortest-path", "a-star"):
            await service.record_run_result(
                "route-planner", stage_slug, "code", "submit", run_result(True)
            )
        complete = await service.project_summary("route-planner")
        assert complete.completed is True
        assert complete.resume_stage_slug is None
        assert complete.stages_completed == 7


@pytest.mark.asyncio
async def test_progress_persists_in_new_session(setup):
    db, registry, settings = setup
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        await service.reveal_hint("route-planner", "bfs", 1)
        await service.record_run_result(
            "route-planner", "bfs", "saved code", "run", run_result(False)
        )

    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        view = await service.stage_progress("route-planner", "bfs")
        assert view.max_hint_level == 1
        assert view.completed is False
        row = (
            await session.execute(
                select(PlaygroundStageProgress).where(
                    PlaygroundStageProgress.project_slug == "route-planner",
                    PlaygroundStageProgress.stage_slug == "bfs",
                )
            )
        ).scalar_one()
        assert row.last_code == "saved code"
        assert row.last_attempt_at is not None


@pytest.mark.asyncio
async def test_progress_summary_counts_and_isolation(setup):
    db, registry, settings = setup
    bfs_stage = registry.stage("route-planner", "bfs")
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        await service.run_stage(
            "route-planner",
            "bfs",
            "def bfs(graph, start):\n    return []\n",
            "run",
        )
        await service.trace_stage(
            "route-planner",
            "bfs",
            bfs_stage.reference_code,
            scenario_id="city-center",
        )
        await service.run_stage(
            "route-planner", "bfs", bfs_stage.reference_code, "submit"
        )
        await service.compare_stage(
            "route-planner",
            "dijkstra",
            "dijkstra",
            "bfs-hops",
            "weighted-city",
            1,
        )
        for level in range(1, 6):
            await service.reveal_hint("route-planner", "dfs", level)

        summary = await service.progress_summary()
        assert summary.experiments_executed == 2
        assert summary.comparisons_performed == 2
        assert summary.total_attempts == 5
        assert summary.hints_used == 5
        assert summary.reference_views == 1
        assert summary.stages_completed == 1
        assert summary.independent_completions == 1
        assert summary.projects_started == 1
        assert summary.projects_completed == 0
        assert summary.stages_total == sum(
            len(project.stages) for project in registry.projects()
        )
        route = summary.projects[0]
        assert route.slug == "route-planner"
        assert route.stages_completed == 1
        assert route.stages_total == 7
        assert route.started is True
        assert route.completed is False
        assert all(
            project.started is False and project.stages_completed == 0
            for project in summary.projects[1:]
        )

        for model in (Attempt, ProblemProgress, XpEvent, HintReveal, Mistake):
            assert await count_rows(session, model) == 0


@pytest.mark.asyncio
async def test_playground_writes_no_existing_progress_tables(setup):
    db, registry, settings = setup
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        await service.reveal_hint("route-planner", "graph-representation", 1)
        await service.reveal_hint("route-planner", "graph-representation", 2)
        await service.reveal_hint("route-planner", "graph-representation", 2)
        await service.record_run_result(
            "route-planner",
            "graph-representation",
            "code",
            "run",
            run_result(False),
        )
        await service.record_run_result(
            "route-planner",
            "graph-representation",
            "code",
            "submit",
            run_result(True),
        )

        for model in (Attempt, ProblemProgress, XpEvent, HintReveal, Mistake):
            assert await count_rows(session, model) == 0
        assert await count_rows(session, PlaygroundAttempt) == 2
        assert await count_rows(session, PlaygroundHintReveal) == 2
