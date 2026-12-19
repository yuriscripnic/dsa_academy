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
    PlaygroundStageProgress,
    ProblemProgress,
    XpEvent,
)
from app.db.session import init_db, session_factory
from app.playground.loader import PlaygroundRegistry, load_playground
from app.services.playground import (
    COMPARISON_NOTE,
    ApproachNotFoundError,
    PlaygroundInputError,
    PlaygroundService,
    ScenarioNotFoundError,
)
from tests.test_playground_content import write_fixture

ROOT = Path(__file__).resolve().parents[2]

SCENARIOS = [
    {
        "id": "first",
        "title": "First",
        "description": "Double two.",
        "args": [2],
    }
]

EVENT_SOURCE = '''from playground_support import emit_event

def double(n):
    emit_event("start", ids=[n], state={"n": n}, explanation="start")
    emit_event("done", ids=[n], state={"n": n}, explanation="done")
    return n * 2
'''

ERROR_SOURCE = '''def double(n):
    raise ValueError("boom")
'''


@pytest.fixture
async def setup(tmp_path):
    db = tmp_path / "db.sqlite"
    await init_db(db)
    registry = PlaygroundRegistry(load_playground(ROOT / "content" / "playground"))
    settings = Settings(_env_file=None)
    return db, registry, settings


async def setup_service(
    tmp_path: Path, *, beta_source: str = EVENT_SOURCE
) -> tuple[Path, PlaygroundRegistry, Settings]:
    root = write_fixture(
        tmp_path / "content", comparison=True, scenarios=SCENARIOS
    )
    compare_dir = root / "demo" / "stages" / "intro" / "compare"
    (compare_dir / "alpha.py").write_text(EVENT_SOURCE, encoding="utf-8")
    (compare_dir / "beta.py").write_text(beta_source, encoding="utf-8")
    db = tmp_path / "db.sqlite"
    await init_db(db)
    registry = PlaygroundRegistry(load_playground(root))
    settings = Settings(_env_file=None)
    return db, registry, settings


async def count_rows(session: AsyncSession, model: type) -> int:
    return int(
        (
            await session.execute(select(func.count()).select_from(model))
        ).scalar_one()
    )


@pytest.mark.asyncio
async def test_a_star_pair_same_result_different_expansion(setup):
    db, registry, settings = setup
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        outcome = await service.compare_stage(
            "route-planner", "a-star", "astar", "dijkstra-goal", "detour-hint", 3
        )
    astar, dij = outcome.approaches
    assert astar.result == dij.result == ["S", "A", "G"]
    assert (astar.status, dij.status) == ("ok", "ok")
    assert astar.median_events != dij.median_events
    # no timing assertions of any kind


@pytest.mark.asyncio
async def test_compare_reports_median_visited_and_memory(setup):
    db, registry, settings = setup
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        first = await service.compare_stage(
            "route-planner", "a-star", "astar", "dijkstra-goal", "detour-hint", 3
        )
        second = await service.compare_stage(
            "route-planner", "a-star", "astar", "dijkstra-goal", "detour-hint", 3
        )
    assert first.approaches[0].median_visited == (
        second.approaches[0].median_visited
    )
    assert first.approaches[0].median_visited != first.approaches[1].median_visited
    assert first.approaches[0].median_memory_kb > 0


@pytest.mark.asyncio
async def test_a_star_pair_same_result_on_cross_town(setup):
    db, registry, settings = setup
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        outcome = await service.compare_stage(
            "route-planner", "a-star", "astar", "dijkstra-goal", "cross-town", 3
        )
    astar, dij = outcome.approaches
    assert astar.result == dij.result == ["S", "A", "C"]
    assert (astar.status, dij.status) == ("ok", "ok")


@pytest.mark.asyncio
async def test_search_engine_pairs_have_identical_results(setup):
    db, registry, settings = setup
    pairs = [
        ("linear-search", "linear-scan", "inverted-index"),
        ("autocomplete", "trie", "sorted-scan"),
        ("top-k", "heap-select", "full-sort"),
    ]
    expected = {
        ("linear-search", "small-corpus"): ["d1", "d2"],
        ("linear-search", "punctuation-corpus"): ["a"],
        ("autocomplete", "word-list"): ["car", "cart", "cat"],
        ("top-k", "score-board"): ["a", "c"],
        ("top-k", "ties-board"): ["a", "b"],
    }
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        for stage_slug, approach_a, approach_b in pairs:
            stage = registry.stage("search-engine", stage_slug)
            assert stage.scenarios
            for scenario in stage.scenarios:
                outcome = await service.compare_stage(
                    "search-engine",
                    stage_slug,
                    approach_a,
                    approach_b,
                    scenario.id,
                    1,
                )
                first, second = outcome.approaches
                assert (first.status, second.status) == ("ok", "ok")
                assert first.result == second.result
                assert first.result == expected[(stage_slug, scenario.id)]
                assert first.median_events != second.median_events


@pytest.mark.asyncio
async def test_schedule_pair_identical_results(setup):
    db, registry, settings = setup
    expected = {
        "release-train": ["a", "c", "b", "d"],
        "blocked-cycle": [],
    }
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        for scenario_id, result in expected.items():
            outcome = await service.compare_stage(
                "task-scheduler",
                "schedule",
                "heap-kahn",
                "sorted-kahn",
                scenario_id,
                3,
            )
            first, second = outcome.approaches
            assert (first.status, second.status) == ("ok", "ok")
            assert first.result == second.result == result
            visited = 4 if scenario_id == "release-train" else 0
            assert first.median_visited == second.median_visited == visited
            if scenario_id == "release-train":
                assert first.median_events != second.median_events


@pytest.mark.asyncio
async def test_compare_reports_counts_and_medians(tmp_path):
    db, registry, settings = await setup_service(tmp_path)
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        outcome = await service.compare_stage(
            "demo", "intro", "alpha", "beta", "first", 5
        )
    assert outcome.dataset_id == "first"
    assert outcome.dataset_title == "First"
    assert outcome.dataset_args == [2]
    assert [approach.id for approach in outcome.approaches] == ["alpha", "beta"]
    alpha = outcome.approaches[0]
    assert (alpha.status, alpha.runs) == ("ok", 5)
    assert alpha.median_events > 0 and alpha.median_ms > 0
    assert alpha.result == 4 and alpha.truncated is False
    assert alpha.title == "Alpha"
    assert alpha.time_complexity == "O(n)"
    assert alpha.space_complexity == "O(1)"
    assert COMPARISON_NOTE in outcome.note


@pytest.mark.asyncio
async def test_compare_event_counts_are_deterministic(tmp_path):
    db, registry, settings = await setup_service(tmp_path)
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        first = await service.compare_stage(
            "demo", "intro", "alpha", "beta", "first", 2
        )
        second = await service.compare_stage(
            "demo", "intro", "alpha", "beta", "first", 2
        )
    assert [approach.median_events for approach in first.approaches] == [
        approach.median_events for approach in second.approaches
    ]


@pytest.mark.asyncio
async def test_compare_reports_erroring_approach_without_losing_counts(tmp_path):
    db, registry, settings = await setup_service(
        tmp_path, beta_source=ERROR_SOURCE
    )
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        outcome = await service.compare_stage(
            "demo", "intro", "alpha", "beta", "first", 5
        )
    alpha, beta = outcome.approaches
    assert alpha.status == "ok" and alpha.runs == 5
    assert alpha.median_events > 0 and alpha.result == 4
    assert beta.status == "error" and beta.runs == 5
    assert beta.median_events == 0
    assert beta.result is None


@pytest.mark.asyncio
async def test_compare_rejects_unknown_approach_and_dataset(tmp_path):
    db, registry, settings = await setup_service(tmp_path)
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        with pytest.raises(ApproachNotFoundError):
            await service.compare_stage(
                "demo", "intro", "gamma", "beta", "first", 1
            )
        with pytest.raises(ApproachNotFoundError):
            await service.compare_stage(
                "demo", "intro", "alpha", "gamma", "first", 1
            )
        with pytest.raises(ScenarioNotFoundError):
            await service.compare_stage(
                "demo", "intro", "alpha", "beta", "nope", 1
            )


@pytest.mark.asyncio
async def test_compare_rejects_same_approach_twice(tmp_path):
    db, registry, settings = await setup_service(tmp_path)
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        with pytest.raises(PlaygroundInputError):
            await service.compare_stage(
                "demo", "intro", "alpha", "alpha", "first", 1
            )


@pytest.mark.asyncio
async def test_compare_runs_out_of_range(tmp_path):
    db, registry, settings = await setup_service(tmp_path)
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        for runs in (0, 11):
            with pytest.raises(PlaygroundInputError):
                await service.compare_stage(
                    "demo", "intro", "alpha", "beta", "first", runs
                )


@pytest.mark.asyncio
async def test_compare_records_attempts_and_touches_nothing_else(tmp_path):
    db, registry, settings = await setup_service(tmp_path)
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        await service.reveal_hint("demo", "intro", 1)
        outcome = await service.compare_stage(
            "demo", "intro", "alpha", "beta", "first", 2
        )
        attempts = (
            await session.execute(
                select(PlaygroundAttempt).order_by(PlaygroundAttempt.id)
            )
        ).scalars().all()
        assert len(attempts) == 2
        for attempt, result in zip(attempts, outcome.approaches, strict=True):
            assert attempt.project_slug == "demo"
            assert attempt.stage_slug == "intro"
            assert attempt.kind == "compare"
            assert attempt.status == result.status
            assert attempt.passed == 0 and attempt.total == 0
            assert attempt.hint_level == 1
            assert attempt.trace_events == result.median_events
            assert attempt.duration_ms == int(result.median_ms)

        view = await service.stage_progress("demo", "intro")
        assert view.completed is False
        assert view.completed_at is None
        assert view.max_hint_level == 1
        assert await service.stage_last_code("demo", "intro") is None
        progress_rows = (
            await session.execute(select(PlaygroundStageProgress))
        ).scalars().all()
        assert all(
            row.last_code is None
            and row.last_pass_at is None
            and row.completed_at is None
            for row in progress_rows
        )
        for model in (
            Attempt,
            ProblemProgress,
            XpEvent,
            HintReveal,
            Mistake,
        ):
            assert await count_rows(session, model) == 0
