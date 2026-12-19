from pathlib import Path

import pytest
from sqlalchemy import select

from app.config import Settings
from app.content.schema import Hint, ParameterSpec
from app.content.schema import TestCase as ContentTestCase
from app.db.models import PlaygroundAttempt, PlaygroundStageProgress
from app.db.session import init_db, session_factory
from app.playground.loader import PlaygroundRegistry, load_playground
from app.playground.schema import (
    PlaygroundBundle,
    PlaygroundProject,
    PlaygroundProjectMeta,
    PlaygroundStage,
    PlaygroundStageMeta,
)
from app.services.playground import (
    GraphView,
    ListViewItem,
    PlaygroundInputError,
    PlaygroundService,
    ScenarioNotFoundError,
    TreeView,
    VisualizationView,
    graph_visualization,
    list_visualization,
    resolve_trace_args,
    tree_visualization,
)
from app.services.playground_traces import TraceEvent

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
async def test_list_visualization_builds_items_from_docs(setup):
    _, registry, _ = setup
    index_stage = registry.stage("search-engine", "build-index")
    view = list_visualization(index_stage, [{"d1": "red fox", "d2": "red car"}])
    assert view == VisualizationView(
        type="list",
        items=[
            ListViewItem(id="d1", label="red fox"),
            ListViewItem(id="d2", label="red car"),
        ],
    )
    assert [item.id for item in view.items] == ["d1", "d2"]
    assert [item.label for item in view.items] == ["red fox", "red car"]


@pytest.mark.asyncio
async def test_list_visualization_caps_and_rejects_malformed(setup):
    _, registry, _ = setup
    index_stage = registry.stage("search-engine", "build-index")
    too_many = {f"d{index}": "text" for index in range(65)}
    with pytest.raises(PlaygroundInputError):
        list_visualization(index_stage, [too_many])
    with pytest.raises(PlaygroundInputError):
        list_visualization(index_stage, ["not a mapping"])
    with pytest.raises(PlaygroundInputError):
        list_visualization(index_stage, [])
    with pytest.raises(PlaygroundInputError):
        list_visualization(index_stage, [{"d1": 123}])
    at_cap = {f"d{index}": "text" for index in range(64)}
    assert len(list_visualization(index_stage, [at_cap]).items) == 64
    long_label = list_visualization(index_stage, [{"d": "x" * 30}])
    assert long_label.items[0].label == "x" * 24
    bfs_stage = registry.stage("route-planner", "bfs")
    assert list_visualization(bfs_stage, [{"d1": "text"}]) is None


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


def _tree_event(state):
    return TraceEvent(
        step=1,
        type="node_added",
        ids=[],
        changes={},
        state=state,
        explanation="",
    )


def _demo_registry(
    visualization: str, reference_code: str
) -> PlaygroundRegistry:
    meta = PlaygroundStageMeta(
        slug="intro",
        title="Intro",
        order=1,
        objective="Demo objective",
        function_name="double",
        parameters=[ParameterSpec(name="n", type="int")],
        return_type="int",
        time_complexity="O(1)",
        space_complexity="O(1)",
        visualization=visualization,
    )
    stage = PlaygroundStage(
        project_slug="demo",
        meta=meta,
        statement="Double the input.",
        hints=[Hint(level=level, text=f"Hint {level}") for level in range(1, 5)],
        tests=[
            ContentTestCase(name="two", args=[2], expected=4, visible=True),
            ContentTestCase(name="three", args=[3], expected=6, visible=True),
            ContentTestCase(name="zero", args=[0], expected=0, visible=False),
            ContentTestCase(name="negative", args=[-1], expected=-2, visible=False),
        ],
        starter_code="raise NotImplementedError\n",
        reference_code=reference_code,
    )
    project = PlaygroundProject(
        meta=PlaygroundProjectMeta(
            slug="demo",
            title="Demo",
            domain="Demo",
            short_description="A demo.",
            difficulty="beginner",
            estimated_minutes=30,
            objectives=["Learn"],
            order=1,
            stages=["intro"],
        ),
        overview="# Demo\n",
        stages=[stage],
    )
    return PlaygroundRegistry(PlaygroundBundle(projects={"demo": project}))


def _demo_list_registry() -> PlaygroundRegistry:
    meta = PlaygroundStageMeta(
        slug="intro",
        title="Intro",
        order=1,
        objective="Demo objective",
        function_name="count_docs",
        parameters=[ParameterSpec(name="docs", type="dict[str, str]")],
        return_type="int",
        time_complexity="O(1)",
        space_complexity="O(1)",
        visualization="list",
    )
    stage = PlaygroundStage(
        project_slug="demo",
        meta=meta,
        statement="Count documents.",
        hints=[Hint(level=level, text=f"Hint {level}") for level in range(1, 5)],
        tests=[
            ContentTestCase(
                name="two",
                args=[{"d1": "red fox", "d2": "red car"}],
                expected=2,
                visible=True,
            ),
            ContentTestCase(
                name="one",
                args=[{"a": "hello"}],
                expected=1,
                visible=True,
            ),
            ContentTestCase(name="none", args=[{}], expected=0, visible=False),
            ContentTestCase(
                name="three",
                args=[{"a": "x", "b": "y", "c": "z"}],
                expected=3,
                visible=False,
            ),
        ],
        starter_code="raise NotImplementedError\n",
        reference_code="def count_docs(docs):\n    return len(docs)\n",
    )
    project = PlaygroundProject(
        meta=PlaygroundProjectMeta(
            slug="demo",
            title="Demo",
            domain="Demo",
            short_description="A demo.",
            difficulty="beginner",
            estimated_minutes=30,
            objectives=["Learn"],
            order=1,
            stages=["intro"],
        ),
        overview="# Demo\n",
        stages=[stage],
    )
    return PlaygroundRegistry(PlaygroundBundle(projects={"demo": project}))


def test_tree_visualization_from_events():
    events = [
        _tree_event(
            {
                "tree_nodes": [["t", "c"], ["t0", "a"]],
                "tree_edges": [["t", "t0", "a"]],
            }
        )
    ]
    view = tree_visualization(events)
    assert view is not None
    assert view.type == "tree" and view.tree is not None
    assert view.tree.nodes == [["t", "c"], ["t0", "a"]]
    assert view.tree.edges == [["t", "t0", "a"]]


def test_tree_visualization_prefers_last_snapshot():
    events = [
        _tree_event(
            {
                "tree_nodes": [["t", "root"]],
                "tree_edges": [],
            }
        ),
        _tree_event(
            {
                "tree_nodes": [["t", "root"], ["t0", "child"]],
                "tree_edges": [["t", "t0", "c"]],
            }
        ),
    ]
    view = tree_visualization(events)
    assert view == VisualizationView(
        type="tree",
        tree=TreeView(
            nodes=[["t", "root"], ["t0", "child"]],
            edges=[["t", "t0", "c"]],
        ),
    )


def test_tree_visualization_missing_state_returns_none():
    assert (
        tree_visualization(
            [_tree_event({}), _tree_event({"tree_nodes": [["t", "c"]]})]
        )
        is None
    )
    assert tree_visualization([]) is None


def test_tree_visualization_over_64_nodes_returns_none():
    nodes = [[f"n{index}", f"label{index}"] for index in range(65)]
    events = [_tree_event({"tree_nodes": nodes, "tree_edges": []})]
    assert tree_visualization(events) is None


@pytest.mark.asyncio
async def test_heap_stage_payload_is_none(setup):
    db, _, settings = setup
    registry = _demo_registry("heap", "def double(n):\n    return n * 2\n")
    stage = registry.stage("demo", "intro")
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        outcome = await service.trace_stage("demo", "intro", stage.reference_code)
        assert outcome.result.status == "ok"
        assert outcome.visualization is None


@pytest.mark.asyncio
async def test_stack_stage_payload_is_none(setup):
    db, _, settings = setup
    registry = _demo_registry("stack", "def double(n):\n    return n * 2\n")
    stage = registry.stage("demo", "intro")
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        outcome = await service.trace_stage("demo", "intro", stage.reference_code)
        assert outcome.result.status == "ok"
        assert outcome.visualization is None


@pytest.mark.asyncio
async def test_trace_stage_returns_list_payload(setup):
    db, _, settings = setup
    registry = _demo_list_registry()
    stage = registry.stage("demo", "intro")
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        outcome = await service.trace_stage("demo", "intro", stage.reference_code)
        assert outcome.result.status == "ok"
        assert outcome.visualization is not None
        assert outcome.visualization.type == "list"
        assert outcome.visualization.items
        assert [item.id for item in outcome.visualization.items] == ["d1", "d2"]
        assert outcome.visualization.items[0].label == "red fox"


@pytest.mark.asyncio
async def test_tree_stage_visualization_derived_after_trace(setup):
    db, _, settings = setup
    reference = (
        "from playground_support import emit_event\n"
        "\n"
        "def double(n):\n"
        "    emit_event(\n"
        "        'node_added',\n"
        "        state={\n"
        "            'tree_nodes': [['t', '*'], ['t0', 'c']],\n"
        "            'tree_edges': [['t', 't0', 'c']],\n"
        "        },\n"
        "    )\n"
        "    return n * 2\n"
    )
    registry = _demo_registry("tree", reference)
    stage = registry.stage("demo", "intro")
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        outcome = await service.trace_stage("demo", "intro", stage.reference_code)
        assert outcome.result.status == "ok"
        assert outcome.visualization == VisualizationView(
            type="tree",
            tree=TreeView(
                nodes=[["t", "*"], ["t0", "c"]],
                edges=[["t", "t0", "c"]],
            ),
        )


@pytest.mark.asyncio
async def test_backtracking_stage_derives_tree_payload(setup):
    db, _, settings = setup
    reference = (
        "from playground_support import emit_event\n"
        "\n"
        "def double(n):\n"
        "    emit_event(\n"
        "        'node_added',\n"
        "        state={\n"
        "            'tree_nodes': [['t', '*'], ['t0', 'c']],\n"
        "            'tree_edges': [['t', 't0', 'c']],\n"
        "        },\n"
        "    )\n"
        "    return n * 2\n"
    )
    registry = _demo_registry("backtracking", reference)
    stage = registry.stage("demo", "intro")
    async with session_factory(db)() as session:
        service = PlaygroundService(session, registry, settings)
        outcome = await service.trace_stage("demo", "intro", stage.reference_code)
        assert outcome.result.status == "ok"
        assert outcome.visualization is not None
        assert outcome.visualization.type == "tree"
        assert outcome.visualization == VisualizationView(
            type="tree",
            tree=TreeView(
                nodes=[["t", "*"], ["t0", "c"]],
                edges=[["t", "t0", "c"]],
            ),
        )
