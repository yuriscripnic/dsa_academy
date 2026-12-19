from pathlib import Path

import pytest
from sqlalchemy import select

from app.config import Settings
from app.db.models import PlaygroundAttempt, PlaygroundStageProgress
from app.db.session import init_db, session_factory
from app.playground.loader import PlaygroundRegistry, load_playground
from app.services.playground import (
    GraphView,
    PlaygroundInputError,
    PlaygroundService,
    ScenarioNotFoundError,
    VisualizationView,
    graph_visualization,
    resolve_trace_args,
)

ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture
async def setup(tmp_path):
    db = tmp_path / "db.sqlite"
    await init_db(db)
    registry = PlaygroundRegistry(load_playground(ROOT / "content" / "playground"))
    settings = Settings(_env_file=None)
    return db, registry, settings


@pytest.mark.asyncio
async def test_run_executes_visible_cases_only(setup):
    db, registry, settings = setup
    stage = registry.stage("route-planner", "bfs")
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        outcome = await service.run_stage(
            "route-planner", "bfs", stage.reference_code, "run"
        )
        assert outcome.result.status == "passed"
        assert len(outcome.result.cases) == 2
        assert outcome.progress.completed is False
        rows = (
            await session.execute(select(PlaygroundAttempt))
        ).scalars().all()
        assert len(rows) == 1
        assert rows[0].kind == "run"
        assert rows[0].trace_events == 0


@pytest.mark.asyncio
async def test_submit_runs_all_cases_and_completes(setup):
    db, registry, settings = setup
    stage = registry.stage("route-planner", "bfs")
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        outcome = await service.run_stage(
            "route-planner", "bfs", stage.reference_code, "submit"
        )
        assert len(outcome.result.cases) == 8
        assert outcome.result.status == "passed"
        assert outcome.progress.completed is True
        row = (
            await session.execute(
                select(PlaygroundStageProgress).where(
                    PlaygroundStageProgress.project_slug == "route-planner",
                    PlaygroundStageProgress.stage_slug == "bfs",
                )
            )
        ).scalar_one()
        assert row.last_code == stage.reference_code


@pytest.mark.asyncio
async def test_resolve_trace_args_defaults_scenario_custom(setup):
    _, registry, _ = setup
    stage = registry.stage("route-planner", "bfs")

    default_args = resolve_trace_args(stage, None, None)
    assert default_args == next(case.args for case in stage.tests if case.visible)

    city_center = next(
        scenario for scenario in stage.scenarios if scenario.id == "city-center"
    )
    assert resolve_trace_args(stage, "city-center", None) == city_center.args
    ring_road = next(
        scenario for scenario in stage.scenarios if scenario.id == "ring-road"
    )
    assert resolve_trace_args(stage, "ring-road", None) == ring_road.args

    with pytest.raises(ScenarioNotFoundError):
        resolve_trace_args(stage, "missing-scenario", None)

    with pytest.raises(PlaygroundInputError):
        resolve_trace_args(stage, "city-center", city_center.args)

    custom = [{"A": ["B"]}, "A"]
    assert resolve_trace_args(stage, None, custom) == custom

    with pytest.raises(PlaygroundInputError):
        resolve_trace_args(stage, None, ["A"])

    with pytest.raises(PlaygroundInputError):
        resolve_trace_args(stage, None, [{"A": ["B"]}, "x" * 20000])


@pytest.mark.asyncio
async def test_graph_visualization_derives_sorted_graph(setup):
    _, registry, _ = setup
    bfs_stage = registry.stage("route-planner", "bfs")
    graph_stage = registry.stage("route-planner", "graph-representation")

    view = graph_visualization(
        bfs_stage, [{"B": ["A"], "A": ["B", "C"]}, "A"]
    )
    assert view == VisualizationView(
        type="graph",
        graph=GraphView(
            nodes=["A", "B", "C"],
            edges=[["A", "B"], ["A", "C"]],
        ),
    )

    edge_view = graph_visualization(
        bfs_stage, [[["B", "A"], ["C", "A"], ["A", "B"]], "A"]
    )
    assert edge_view == VisualizationView(
        type="graph",
        graph=GraphView(
            nodes=["A", "B", "C"],
            edges=[["A", "B"], ["A", "C"]],
        ),
    )

    many_nodes = {f"N{index}": [] for index in range(65)}
    with pytest.raises(PlaygroundInputError):
        graph_visualization(bfs_stage, [many_nodes, "N0"])

    assert graph_visualization(graph_stage, [[["A", "B"]]]) is None


@pytest.mark.asyncio
async def test_graph_visualization_accepts_weighted_adjacency(setup):
    _, registry, _ = setup
    bfs_stage = registry.stage("route-planner", "bfs")
    view = graph_visualization(
        bfs_stage, [{"A": {"B": 5}, "B": {"A": 5, "C": 2}}, "A"]
    )
    assert (view.type, view.graph.nodes, view.graph.edges) == (
        "graph",
        ["A", "B", "C"],
        [["A", "B"], ["B", "C"]],
    )
    assert view.graph.weights == {"A": {"B": 5}, "B": {"A": 5, "C": 2}}


@pytest.mark.asyncio
async def test_graph_visualization_min_weight_on_conflict(setup):
    _, registry, _ = setup
    bfs_stage = registry.stage("route-planner", "bfs")
    view = graph_visualization(bfs_stage, [{"A": {"B": 7}, "B": {"A": 3}}, "A"])
    assert view.graph.weights == {"A": {"B": 3}, "B": {"A": 3}}


@pytest.mark.asyncio
async def test_graph_visualization_accepts_weighted_edge_triples(setup):
    _, registry, _ = setup
    bfs_stage = registry.stage("route-planner", "bfs")
    view = graph_visualization(bfs_stage, [[["A", "B", 4]], "A"])
    assert view.graph.edges == [["A", "B"]]
    assert view.graph.weights == {"A": {"B": 4}, "B": {"A": 4}}


@pytest.mark.asyncio
async def test_graph_visualization_unweighted_weights_empty(setup):
    _, registry, _ = setup
    bfs_stage = registry.stage("route-planner", "bfs")
    view = graph_visualization(bfs_stage, [{"A": ["B"], "B": ["A"]}, "A"])
    assert view.graph.weights == {}


@pytest.mark.asyncio
async def test_graph_visualization_rejects_malformed_weighted_input(setup):
    _, registry, _ = setup
    bfs_stage = registry.stage("route-planner", "bfs")
    with pytest.raises(PlaygroundInputError):
        graph_visualization(bfs_stage, [{"A": "B"}, "A"])  # neighbor not list/dict
    with pytest.raises(PlaygroundInputError):
        graph_visualization(bfs_stage, [{"A": {"B": "heavy"}}, "A"])  # non-int weight


@pytest.mark.asyncio
async def test_trace_stage_records_events_visualization_and_attempt(setup):
    db, registry, settings = setup
    stage = registry.stage("route-planner", "bfs")
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        outcome = await service.trace_stage(
            "route-planner",
            "bfs",
            stage.reference_code,
            scenario_id="city-center",
        )
        assert outcome.result.status == "ok"
        assert outcome.result.events
        assert outcome.visualization == VisualizationView(
            type="graph",
            graph=GraphView(
                nodes=["A", "B", "C", "D"],
                edges=[
                    ["A", "B"],
                    ["A", "C"],
                    ["B", "D"],
                    ["C", "D"],
                ],
            ),
        )
        assert outcome.progress.completed is False
        assert outcome.progress.completed_at is None

        attempts = (
            await session.execute(select(PlaygroundAttempt))
        ).scalars().all()
        assert len(attempts) == 1
        assert attempts[0].kind == "trace"
        assert attempts[0].trace_events == len(outcome.result.events)

        row = (
            await session.execute(
                select(PlaygroundStageProgress).where(
                    PlaygroundStageProgress.project_slug == "route-planner",
                    PlaygroundStageProgress.stage_slug == "bfs",
                )
            )
        ).scalar_one()
        assert row.last_code == stage.reference_code
        assert row.last_attempt_at is not None


@pytest.mark.asyncio
async def test_trace_event_limit_is_applied(setup):
    db, registry, settings = setup
    stage = registry.stage("route-planner", "bfs")

    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        outcome = await service.trace_stage(
            "route-planner",
            "bfs",
            stage.reference_code,
            scenario_id="city-center",
            event_limit=2,
        )
        assert len(outcome.result.events) == 2
        assert outcome.result.truncated is True
        assert outcome.event_limit == 2

        for invalid in (0, 2001):
            with pytest.raises(PlaygroundInputError):
                await service.trace_stage(
                    "route-planner",
                    "bfs",
                    stage.reference_code,
                    scenario_id="city-center",
                    event_limit=invalid,
                )

        custom_settings = Settings(_env_file=None, playground_trace_limit=7)
        custom_service = PlaygroundService(session, registry, custom_settings)
        default_limit = await custom_service.trace_stage(
            "route-planner",
            "bfs",
            stage.reference_code,
            scenario_id="city-center",
        )
        assert default_limit.event_limit == custom_settings.playground_trace_limit
        assert len(default_limit.result.events) == 7


@pytest.mark.asyncio
async def test_starter_code_traces_with_no_events(setup):
    db, registry, settings = setup
    starter = "def bfs(graph, start):\n    return []\n"
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        outcome = await service.trace_stage(
            "route-planner",
            "bfs",
            starter,
            scenario_id="city-center",
        )
        assert outcome.result.status == "ok"
        assert outcome.result.events == []
        assert outcome.result.truncated is False
