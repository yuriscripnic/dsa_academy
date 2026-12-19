from pathlib import Path
from typing import Any

import pytest
import yaml

from app.playground.loader import (
    PlaygroundContentError,
    PlaygroundRegistry,
    load_playground,
)
from app.services.playground_traces import TraceRunner

DEFAULT_PROJECT: dict[str, Any] = {
    "slug": "demo",
    "title": "Demo Project",
    "domain": "Graphs",
    "short_description": "A demo.",
    "difficulty": "beginner",
    "estimated_minutes": 30,
    "objectives": ["Learn graphs"],
    "related_patterns": ["BFS"],
    "algorithms": ["BFS"],
    "prerequisites": [],
    "order": 1,
    "stages": ["intro"],
}

DEFAULT_STAGE: dict[str, Any] = {
    "slug": "intro",
    "title": "Intro",
    "order": 1,
    "objective": "Demo objective",
    "constraints": ["Be exact"],
    "exploration_questions": ["What is a graph?"],
    "completion_criteria": ["All tests pass"],
    "function_name": "double",
    "parameters": [{"name": "n", "type": "int"}],
    "return_type": "int",
    "time_complexity": "O(1)",
    "space_complexity": "O(1)",
    "visualization": None,
}

DEFAULT_HINTS: list[dict[str, Any]] = [
    {"level": 1, "text": "Start with the input."},
    {"level": 2, "text": "Think about arithmetic."},
    {"level": 3, "text": "Multiply by two."},
    {"level": 4, "text": "return n * 2"},
]

DEFAULT_TESTS: list[dict[str, Any]] = [
    {"name": "two", "args": [2], "expected": 4, "visible": True},
    {"name": "three", "args": [3], "expected": 6, "visible": True},
    {"name": "zero", "args": [0], "expected": 0, "visible": False},
    {"name": "negative", "args": [-1], "expected": -2, "visible": False},
]


DEFAULT_APPROACHES: list[dict[str, Any]] = [
    {
        "id": "alpha",
        "title": "Alpha",
        "time_complexity": "O(n)",
        "space_complexity": "O(1)",
    },
    {
        "id": "beta",
        "title": "Beta",
        "time_complexity": "O(n log n)",
        "space_complexity": "O(n)",
    },
]

DEFAULT_SCENARIOS: list[dict[str, Any]] = [
    {
        "id": "two",
        "title": "Double two",
        "description": "Doubles two.",
        "args": [2],
    },
]


def write_fixture(
    root: Path,
    *,
    project: dict[str, Any] | None = None,
    stage: dict[str, Any] | None = None,
    hints: list[dict[str, Any]] | None = None,
    tests: list[dict[str, Any]] | None = None,
    scenarios: list[dict[str, Any]] | None = None,
    scenarios_text: str | None = None,
    comparison: bool = False,
    overview: str = "# Demo\n",
    statement: str = "## Double\n",
    starter: str = "raise NotImplementedError\n",
    reference: str = "def double(n):\n    return n * 2\n",
) -> Path:
    project_dir = root / "demo"
    stage_dir = project_dir / "stages" / "intro"
    stage_dir.mkdir(parents=True, exist_ok=True)

    project_data = {**DEFAULT_PROJECT, **(project or {})}
    stage_data = {**DEFAULT_STAGE, **(stage or {})}

    (project_dir / "project.yaml").write_text(
        yaml.safe_dump(project_data, sort_keys=False), encoding="utf-8"
    )
    (project_dir / "overview.md").write_text(overview, encoding="utf-8")
    (stage_dir / "stage.yaml").write_text(
        yaml.safe_dump(stage_data, sort_keys=False), encoding="utf-8"
    )
    (stage_dir / "statement.md").write_text(statement, encoding="utf-8")
    (stage_dir / "hints.yaml").write_text(
        yaml.safe_dump({"hints": hints if hints is not None else DEFAULT_HINTS}),
        encoding="utf-8",
    )
    (stage_dir / "tests.yaml").write_text(
        yaml.safe_dump({"cases": tests if tests is not None else DEFAULT_TESTS}),
        encoding="utf-8",
    )
    (stage_dir / "starter.py").write_text(starter, encoding="utf-8")
    (stage_dir / "reference.py").write_text(reference, encoding="utf-8")
    if scenarios_text is not None:
        (stage_dir / "scenarios.yaml").write_text(scenarios_text, encoding="utf-8")
    elif scenarios is not None:
        (stage_dir / "scenarios.yaml").write_text(
            yaml.safe_dump({"scenarios": scenarios}), encoding="utf-8"
        )
    if comparison:
        (stage_dir / "comparison.yaml").write_text(
            yaml.safe_dump({"approaches": DEFAULT_APPROACHES}, sort_keys=False),
            encoding="utf-8",
        )
        compare_dir = stage_dir / "compare"
        compare_dir.mkdir(exist_ok=True)
        approach_source = "def double(n):\n    return n * 2"
        (compare_dir / "alpha.py").write_text(approach_source, encoding="utf-8")
        (compare_dir / "beta.py").write_text(approach_source, encoding="utf-8")
    return root


def test_loads_minimal_project(tmp_path):
    write_fixture(tmp_path)
    bundle = load_playground(tmp_path)
    assert set(bundle.projects) == {"demo"}
    project = bundle.projects["demo"]
    assert project.meta.slug == "demo"
    assert project.meta.title == "Demo Project"
    assert len(project.stages) == 1
    stage = project.stages[0]
    assert [hint.level for hint in stage.hints] == [1, 2, 3, 4]
    registry = PlaygroundRegistry(bundle)
    assert registry.stage("demo", "intro") is stage
    assert registry.project("demo") is project
    assert registry.projects() == [project]


def test_rejects_missing_playground_directory(tmp_path):
    with pytest.raises(PlaygroundContentError, match="playground directory"):
        load_playground(tmp_path / "missing")


def test_rejects_unknown_stage_in_project(tmp_path):
    write_fixture(tmp_path, project={"stages": ["missing"]})
    with pytest.raises(PlaygroundContentError, match="missing"):
        load_playground(tmp_path)


def test_rejects_hint_levels_not_1_to_4(tmp_path):
    hints = [hint for hint in DEFAULT_HINTS if hint["level"] != 4]
    write_fixture(tmp_path, hints=hints)
    with pytest.raises(PlaygroundContentError, match="hint levels"):
        load_playground(tmp_path)


def test_rejects_insufficient_visible_or_hidden_cases(tmp_path):
    tests = [dict(case) for case in DEFAULT_TESTS]
    tests[0]["visible"] = False
    write_fixture(tmp_path, tests=tests)
    with pytest.raises(PlaygroundContentError, match="visible"):
        load_playground(tmp_path)


def test_rejects_arity_mismatch(tmp_path):
    tests = [dict(case) for case in DEFAULT_TESTS]
    tests[0]["args"] = []
    write_fixture(tmp_path, tests=tests)
    with pytest.raises(PlaygroundContentError, match="arity"):
        load_playground(tmp_path)


def test_rejects_non_json_scenario_args(tmp_path):
    write_fixture(
        tmp_path,
        scenarios_text=(
            "scenarios:\n"
            "  - id: dated\n"
            "    title: Dated\n"
            "    description: A dated scenario.\n"
            "    args: [2026-12-01]\n"
        ),
    )
    with pytest.raises(PlaygroundContentError, match="JSON"):
        load_playground(tmp_path)


def test_requires_scenarios_for_graph_visualization(tmp_path):
    write_fixture(tmp_path, stage={"visualization": "graph"})
    with pytest.raises(PlaygroundContentError, match="scenarios"):
        load_playground(tmp_path)


def test_rejects_duplicate_scenario_ids(tmp_path):
    scenarios = [
        {
            "id": "same",
            "title": "First",
            "description": "First scenario.",
            "args": [1],
        },
        {
            "id": "same",
            "title": "Second",
            "description": "Second scenario.",
            "args": [2],
        },
    ]
    write_fixture(tmp_path, stage={"visualization": "graph"}, scenarios=scenarios)
    with pytest.raises(PlaygroundContentError, match="duplicate scenario"):
        load_playground(tmp_path)


def test_rejects_unknown_visualization(tmp_path):
    write_fixture(tmp_path, stage={"visualization": "spreadsheet"})
    with pytest.raises(PlaygroundContentError, match="visualization"):
        load_playground(tmp_path)


def test_accepts_tree_and_heap_visualizations(tmp_path):
    write_fixture(tmp_path / "tree", stage={"visualization": "tree"})
    tree_bundle = load_playground(tmp_path / "tree")
    assert tree_bundle.projects["demo"].stages[0].meta.visualization == "tree"

    write_fixture(tmp_path / "heap", stage={"visualization": "heap"})
    heap_bundle = load_playground(tmp_path / "heap")
    assert heap_bundle.projects["demo"].stages[0].meta.visualization == "heap"


def test_accepts_list_visualization(tmp_path):
    write_fixture(tmp_path, stage={"visualization": "list"})
    bundle = load_playground(tmp_path)
    assert bundle.projects["demo"].stages[0].meta.visualization == "list"


def test_accepts_stack_queue_dp_table_backtracking(tmp_path):
    for visualization in ("stack", "queue", "dp_table", "backtracking"):
        root = tmp_path / visualization
        write_fixture(root, stage={"visualization": visualization})
        bundle = load_playground(root)
        assert bundle.projects["demo"].stages[0].meta.visualization == visualization


ROOT = Path(__file__).resolve().parents[2]


def test_loads_route_planner_content():
    bundle = load_playground(ROOT / "content" / "playground")
    assert set(bundle.projects) == {
        "route-planner",
        "search-engine",
        "task-scheduler",
        "telemetry-lab",
        "budget-planner",
        "puzzle-solver",
    }
    project = bundle.projects["route-planner"]
    assert [stage.meta.slug for stage in project.stages] == [
        "graph-representation",
        "bfs",
        "dfs",
        "weighted-graph",
        "dijkstra",
        "shortest-path",
        "a-star",
    ]
    assert [stage.meta.order for stage in project.stages] == [1, 2, 3, 4, 5, 6, 7]


def test_loads_search_engine_content():
    bundle = load_playground(ROOT / "content" / "playground")
    project = bundle.projects["search-engine"]
    assert project.meta.order == 2
    assert project.meta.domain == "Search and Retrieval"
    assert [stage.meta.slug for stage in project.stages] == [
        "linear-search",
        "build-index",
        "autocomplete",
        "top-k",
    ]
    assert [stage.meta.order for stage in project.stages] == [1, 2, 3, 4]
    assert [stage.meta.visualization for stage in project.stages] == [
        None,
        "list",
        "tree",
        "heap",
    ]


def test_build_index_has_scenarios():
    bundle = load_playground(ROOT / "content" / "playground")
    stages = {
        stage.meta.slug: stage for stage in bundle.projects["search-engine"].stages
    }
    stage = stages["build-index"]
    assert stage.meta.visualization == "list"
    assert [scenario.id for scenario in stage.scenarios] == [
        "tiny-corpus",
        "punctuation-corpus",
    ]
    assert [scenario.args for scenario in stage.scenarios] == [
        [{"d1": "red fox", "d2": "red car"}],
        [{"a": "red, RED! route 66"}],
    ]


def test_loads_task_scheduler_content():
    bundle = load_playground(ROOT / "content" / "playground")
    project = bundle.projects["task-scheduler"]
    assert project.meta.order == 3
    assert project.meta.domain == "Scheduling and Optimization"
    assert [stage.meta.slug for stage in project.stages] == [
        "task-queue",
        "cycle-detection",
        "schedule",
    ]
    assert [stage.meta.order for stage in project.stages] == [1, 2, 3]
    assert [stage.meta.visualization for stage in project.stages] == [
        "heap",
        "graph",
        "graph",
    ]


def test_task_scheduler_stages_have_scenarios_for_graph():
    bundle = load_playground(ROOT / "content" / "playground")
    stages = {stage.meta.slug: stage for stage in bundle.projects["task-scheduler"].stages}
    assert [scenario.id for scenario in stages["cycle-detection"].scenarios] == [
        "clean-dag",
        "blocked-cycle",
    ]
    assert [scenario.id for scenario in stages["schedule"].scenarios] == [
        "release-train",
        "blocked-cycle",
    ]


def test_loads_telemetry_lab_content():
    bundle = load_playground(ROOT / "content" / "playground")
    project = bundle.projects["telemetry-lab"]
    assert project.meta.order == 4
    assert project.meta.domain == "Data Processing and Streaming"
    assert project.meta.difficulty == "intermediate"
    assert project.meta.estimated_minutes == 75
    assert project.meta.related_patterns == [
        "Stacks",
        "Monotonic stack",
        "Sliding window",
    ]
    assert project.meta.algorithms == [
        "Balanced delimiters",
        "Monotonic stack",
        "Monotonic deque",
        "Queue window",
    ]
    assert project.meta.prerequisites == [
        "Python lists",
        "Big-O basics",
    ]
    assert [stage.meta.slug for stage in project.stages] == [
        "balanced-stream",
        "next-greater-signal",
        "window-maximum",
        "moving-sum",
    ]
    assert [stage.meta.order for stage in project.stages] == [1, 2, 3, 4]
    assert [stage.meta.visualization for stage in project.stages] == [
        "stack",
        "stack",
        "queue",
        "queue",
    ]


def test_telemetry_lab_has_pinned_scenarios():
    bundle = load_playground(ROOT / "content" / "playground")
    stages = {
        stage.meta.slug: stage for stage in bundle.projects["telemetry-lab"].stages
    }
    assert [scenario.id for scenario in stages["balanced-stream"].scenarios] == [
        "clean-nesting",
        "mismatch",
    ]
    assert [scenario.id for scenario in stages["next-greater-signal"].scenarios] == [
        "rise",
        "mixed",
    ]
    assert [scenario.id for scenario in stages["window-maximum"].scenarios] == [
        "basic-window",
        "descending",
    ]
    assert [scenario.id for scenario in stages["moving-sum"].scenarios] == [
        "two-windows",
        "negatives",
    ]


def test_loads_budget_planner_content():
    bundle = load_playground(ROOT / "content" / "playground")
    project = bundle.projects["budget-planner"]
    assert project.meta.order == 5
    assert project.meta.title == "Budget Planner"
    assert project.meta.domain == "Dynamic Programming"
    assert project.meta.difficulty == "intermediate"
    assert project.meta.estimated_minutes == 75
    assert project.meta.related_patterns == [
        "Dynamic programming",
        "Grid DP",
        "Knapsack",
    ]
    assert project.meta.algorithms == [
        "Grid path counting",
        "0/1 knapsack",
        "Cost climb",
    ]
    assert project.meta.prerequisites == [
        "Python lists",
        "Big-O basics",
    ]
    assert [stage.meta.slug for stage in project.stages] == [
        "grid-routes",
        "pack-budget",
        "ladder-cost",
    ]
    assert [stage.meta.order for stage in project.stages] == [1, 2, 3]
    assert [stage.meta.visualization for stage in project.stages] == [
        "dp_table",
        "dp_table",
        "dp_table",
    ]


def test_budget_planner_has_pinned_scenarios():
    bundle = load_playground(ROOT / "content" / "playground")
    stages = {
        stage.meta.slug: stage for stage in bundle.projects["budget-planner"].stages
    }
    assert [scenario.id for scenario in stages["grid-routes"].scenarios] == [
        "open-two-by-two",
        "blocked-center-3x3",
    ]
    assert [scenario.args for scenario in stages["grid-routes"].scenarios] == [
        [[[0, 0], [0, 0]]],
        [[[0, 0, 0], [0, 1, 0], [0, 0, 0]]],
    ]
    assert [scenario.id for scenario in stages["pack-budget"].scenarios] == [
        "two-items",
        "choose-better",
    ]
    assert [scenario.args for scenario in stages["pack-budget"].scenarios] == [
        [[[2, 3], [3, 4]], 5],
        [[[4, 10], [3, 8]], 4],
    ]
    assert [scenario.id for scenario in stages["ladder-cost"].scenarios] == [
        "three-steps",
        "zigzag",
    ]
    assert [scenario.args for scenario in stages["ladder-cost"].scenarios] == [
        [[10, 15, 20]],
        [[1, 100, 1, 1, 1, 100, 1]],
    ]


@pytest.mark.asyncio
async def test_budget_planner_references_emit_dp_table_step_states():
    bundle = load_playground(ROOT / "content" / "playground")
    project = bundle.projects["budget-planner"]
    runner = TraceRunner()
    for stage in project.stages:
        for scenario in stage.scenarios:
            traced = await runner.trace(
                stage.reference_code, stage.meta.function_name, scenario.args
            )
            assert traced.status == "ok", (stage.meta.slug, scenario.id)
            assert traced.events, (stage.meta.slug, scenario.id)
            for event in traced.events:
                assert event.type == "step"
                assert set(event.state) == {"table", "current", "deps"}
                table = event.state["table"]
                current = event.state["current"]
                assert isinstance(table, list) and table
                assert isinstance(current, list) and len(current) == 2
                if stage.meta.slug == "ladder-cost":
                    assert len(table) == 1
                    assert current[0] == 0
                else:
                    row, col = current
                    assert 0 <= row < len(table)
                    assert 0 <= col < len(table[row])
                assert isinstance(event.state["deps"], list)


def test_loads_puzzle_solver_content():
    bundle = load_playground(ROOT / "content" / "playground")
    project = bundle.projects["puzzle-solver"]
    assert project.meta.order == 6
    assert project.meta.title == "Puzzle Solver"
    assert project.meta.domain == "Search and Retrieval"
    assert project.meta.difficulty == "intermediate"
    assert project.meta.estimated_minutes == 70
    assert project.meta.related_patterns == [
        "Backtracking",
        "Depth-first search",
    ]
    assert project.meta.algorithms == [
        "Subset generation",
        "Permutations",
        "N-queens",
    ]
    assert project.meta.prerequisites == [
        "Python lists",
        "Recursion basics",
    ]
    assert [stage.meta.slug for stage in project.stages] == [
        "subset-claims",
        "permute-schedules",
        "queen-guards",
    ]
    assert [stage.meta.order for stage in project.stages] == [1, 2, 3]
    assert [stage.meta.visualization for stage in project.stages] == [
        "backtracking",
        "backtracking",
        "backtracking",
    ]


def test_puzzle_solver_has_pinned_scenarios():
    bundle = load_playground(ROOT / "content" / "playground")
    stages = {
        stage.meta.slug: stage for stage in bundle.projects["puzzle-solver"].stages
    }
    assert [scenario.id for scenario in stages["subset-claims"].scenarios] == [
        "two-items",
        "three-items",
    ]
    assert [scenario.args for scenario in stages["subset-claims"].scenarios] == [
        [["a", "b"]],
        [["a", "b", "c"]],
    ]
    assert [scenario.id for scenario in stages["permute-schedules"].scenarios] == [
        "two-items",
        "three-items",
    ]
    assert [scenario.args for scenario in stages["permute-schedules"].scenarios] == [
        [["a", "b"]],
        [["a", "b", "c"]],
    ]
    assert [scenario.id for scenario in stages["queen-guards"].scenarios] == [
        "size-four",
        "size-five",
    ]
    assert [scenario.args for scenario in stages["queen-guards"].scenarios] == [
        [4],
        [5],
    ]


@pytest.mark.asyncio
async def test_puzzle_solver_references_emit_backtracking_states():
    bundle = load_playground(ROOT / "content" / "playground")
    project = bundle.projects["puzzle-solver"]
    expected_results: dict[str, dict[str, Any]] = {
        "subset-claims": {
            "two-items": [[], ["b"], ["a"], ["a", "b"]],
            "three-items": [
                [],
                ["c"],
                ["b"],
                ["b", "c"],
                ["a"],
                ["a", "c"],
                ["a", "b"],
                ["a", "b", "c"],
            ],
        },
        "permute-schedules": {
            "two-items": [["a", "b"], ["b", "a"]],
            "three-items": [
                ["a", "b", "c"],
                ["a", "c", "b"],
                ["b", "a", "c"],
                ["b", "c", "a"],
                ["c", "a", "b"],
                ["c", "b", "a"],
            ],
        },
        "queen-guards": {
            "size-four": 2,
            "size-five": 10,
        },
    }
    runner = TraceRunner()
    for stage in project.stages:
        results = expected_results[stage.meta.slug]
        assert [scenario.id for scenario in stage.scenarios] == list(results)
        for scenario in stage.scenarios:
            traced = await runner.trace(
                stage.reference_code, stage.meta.function_name, scenario.args
            )
            assert traced.status == "ok", (stage.meta.slug, scenario.id)
            assert traced.result == results[scenario.id]
            assert traced.events, (stage.meta.slug, scenario.id)
            assert {event.type for event in traced.events} == {
                "decide",
                "backtrack",
                "solution",
                "complete",
            }
            for event in traced.events:
                assert set(event.state) == {
                    "tree_nodes",
                    "tree_edges",
                    "path",
                    "pruned",
                    "solutions",
                }
                nodes = event.state["tree_nodes"]
                assert isinstance(nodes, list) and nodes
                node_ids = set()
                for entry in nodes:
                    assert isinstance(entry, list) and len(entry) == 2
                    node_ids.add(entry[0])
                for edge in event.state["tree_edges"]:
                    assert isinstance(edge, list) and len(edge) == 3
                    assert edge[0] in node_ids and edge[1] in node_ids
                assert set(event.state["path"]) <= node_ids
                assert set(event.state["pruned"]) <= node_ids
                assert isinstance(event.state["solutions"], list)
            complete = traced.events[-1]
            assert complete.type == "complete"
            assert complete.state["path"] == []
            assert len(complete.state["tree_nodes"]) <= 64
            if stage.meta.slug == "queen-guards":
                assert complete.state["pruned"]
            else:
                assert complete.state["pruned"] == []


def test_loads_schedule_comparison():
    bundle = load_playground(ROOT / "content" / "playground")
    stages = {
        stage.meta.slug: stage for stage in bundle.projects["task-scheduler"].stages
    }
    assert [
        approach.id for approach in stages["schedule"].meta.comparison
    ] == ["heap-kahn", "sorted-kahn"]


def test_loads_route_planner_dijkstra_comparison():
    bundle = load_playground(ROOT / "content" / "playground")
    dijkstra_stage = bundle.projects["route-planner"].stages[4]
    assert dijkstra_stage.meta.slug == "dijkstra"
    assert [approach.id for approach in dijkstra_stage.meta.comparison] == [
        "dijkstra",
        "bfs-hops",
    ]


def test_loads_a_star_comparison():
    bundle = load_playground(ROOT / "content" / "playground")
    a_star_stage = bundle.projects["route-planner"].stages[6]
    assert a_star_stage.meta.slug == "a-star"
    assert [approach.id for approach in a_star_stage.meta.comparison] == [
        "astar",
        "dijkstra-goal",
    ]


def test_rejects_non_identifier_function_name(tmp_path):
    write_fixture(tmp_path, stage={"function_name": "def"})
    with pytest.raises(PlaygroundContentError, match="identifier"):
        load_playground(tmp_path)


def test_search_engine_comparison_pairs():
    bundle = load_playground(ROOT / "content" / "playground")
    stages = {
        stage.meta.slug: stage for stage in bundle.projects["search-engine"].stages
    }
    assert {
        slug: [approach.id for approach in stages[slug].meta.comparison]
        for slug in ("linear-search", "autocomplete", "top-k")
    } == {
        "linear-search": ["linear-scan", "inverted-index"],
        "autocomplete": ["trie", "sorted-scan"],
        "top-k": ["heap-select", "full-sort"],
    }
    assert [scenario.id for scenario in stages["linear-search"].scenarios] == [
        "small-corpus",
        "punctuation-corpus",
    ]
    assert [scenario.args for scenario in stages["linear-search"].scenarios] == [
        [{"d1": "red fox", "d2": "the red carpet", "d3": "blue sky"}, "red"],
        [{"a": "red, RED! route 66", "b": "graph theory"}, "red"],
    ]
    assert [scenario.id for scenario in stages["autocomplete"].scenarios] == [
        "word-list"
    ]
    assert [scenario.id for scenario in stages["top-k"].scenarios] == [
        "score-board",
        "ties-board",
    ]
    assert [scenario.args for scenario in stages["top-k"].scenarios] == [
        [{"a": 3, "b": 1, "c": 2}, 2],
        [{"b": 2, "a": 2, "c": 1}, 2],
    ]


def test_loads_stage_comparison(tmp_path):
    write_fixture(tmp_path, comparison=True, scenarios=DEFAULT_SCENARIOS)
    approaches = load_playground(tmp_path).projects["demo"].stages[0].meta.comparison
    assert [approach.id for approach in approaches] == ["alpha", "beta"]
    assert approaches[0].code == "def double(n):\n    return n * 2"


def test_rejects_single_comparison_approach(tmp_path):
    write_fixture(tmp_path, comparison=True, scenarios=DEFAULT_SCENARIOS)
    stage_dir = tmp_path / "demo" / "stages" / "intro"
    (stage_dir / "comparison.yaml").write_text(
        yaml.safe_dump({"approaches": DEFAULT_APPROACHES[:1]}), encoding="utf-8"
    )
    (stage_dir / "compare" / "beta.py").unlink()
    with pytest.raises(PlaygroundContentError, match="approach"):
        load_playground(tmp_path)


def test_rejects_duplicate_comparison_ids(tmp_path):
    write_fixture(tmp_path, comparison=True, scenarios=DEFAULT_SCENARIOS)
    stage_dir = tmp_path / "demo" / "stages" / "intro"
    duplicate = {**DEFAULT_APPROACHES[1], "id": "alpha"}
    (stage_dir / "comparison.yaml").write_text(
        yaml.safe_dump({"approaches": [DEFAULT_APPROACHES[0], duplicate]}),
        encoding="utf-8",
    )
    (stage_dir / "compare" / "beta.py").unlink()
    with pytest.raises(PlaygroundContentError, match="approach"):
        load_playground(tmp_path)


def test_rejects_missing_approach_file(tmp_path):
    write_fixture(tmp_path, comparison=True, scenarios=DEFAULT_SCENARIOS)
    (tmp_path / "demo" / "stages" / "intro" / "compare" / "alpha.py").unlink()
    with pytest.raises(PlaygroundContentError, match="approach"):
        load_playground(tmp_path)


def test_rejects_orphan_compare_file(tmp_path):
    write_fixture(tmp_path, comparison=True, scenarios=DEFAULT_SCENARIOS)
    compare_dir = tmp_path / "demo" / "stages" / "intro" / "compare"
    (compare_dir / "gamma.py").write_text(
        "def double(n):\n    return n * 2\n", encoding="utf-8"
    )
    with pytest.raises(PlaygroundContentError, match="compare"):
        load_playground(tmp_path)


def test_rejects_comparison_without_scenarios(tmp_path):
    write_fixture(tmp_path, comparison=True)
    with pytest.raises(PlaygroundContentError, match="scenario"):
        load_playground(tmp_path)


def test_rejects_approach_missing_function(tmp_path):
    write_fixture(tmp_path, comparison=True, scenarios=DEFAULT_SCENARIOS)
    compare_dir = tmp_path / "demo" / "stages" / "intro" / "compare"
    (compare_dir / "alpha.py").write_text(
        "def other(n):\n    return n * 2\n", encoding="utf-8"
    )
    with pytest.raises(PlaygroundContentError, match="function"):
        load_playground(tmp_path)
