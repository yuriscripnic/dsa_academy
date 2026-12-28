import shutil
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.config import Settings
from app.db.models import PlaygroundTutorMessage
from app.db.session import session_factory
from app.main import create_app
from app.playground.loader import PlaygroundContentError
from app.services.tutor_providers import DisabledProvider

ROOT = Path(__file__).resolve().parents[2]
PROJECT = "/api/playground/projects/route-planner"


async def _stage(client, stage="bfs"):
    return (await client.get(f"{PROJECT}/stages/{stage}")).json()


async def _reference_code(client, stage="bfs"):
    for level in range(1, 6):
        await client.post(f"{PROJECT}/stages/{stage}/hints/{level}")
    return (await _stage(client, stage))["reference_code"]


async def test_catalog_and_project_detail(client):
    projects = (await client.get("/api/playground/projects")).json()
    assert len(projects) == 6
    assert [project["slug"] for project in projects] == [
        "route-planner",
        "search-engine",
        "task-scheduler",
        "telemetry-lab",
        "budget-planner",
        "puzzle-solver",
    ]
    summary = projects[0]
    assert summary["slug"] == "route-planner"
    assert summary["stages_total"] == 7
    assert summary["stages_completed"] == 0
    assert summary["started"] is False
    assert summary["resume_stage_slug"] == "graph-representation"

    search = projects[1]
    assert search["slug"] == "search-engine"
    assert search["title"] == "Search Engine"
    assert search["domain"] == "Search and Retrieval"
    assert search["stages_total"] == 4
    assert search["stages_completed"] == 0
    assert search["started"] is False
    assert search["completed"] is False
    assert search["resume_stage_slug"] == "linear-search"
    assert search["related_patterns"] == ["Hash maps", "Tries", "Heaps"]
    assert search["algorithms"] == [
        "Linear scan",
        "Inverted index",
        "Trie",
        "Top-K selection",
    ]

    scheduler = projects[2]
    assert scheduler["slug"] == "task-scheduler"
    assert scheduler["title"] == "Task Scheduler"
    assert scheduler["domain"] == "Scheduling and Optimization"
    assert scheduler["difficulty"] == "intermediate"
    assert scheduler["estimated_minutes"] == 70
    assert scheduler["stages_total"] == 3
    assert scheduler["stages_completed"] == 0
    assert scheduler["started"] is False
    assert scheduler["completed"] is False
    assert scheduler["resume_stage_slug"] == "task-queue"
    assert scheduler["related_patterns"] == [
        "Heaps",
        "Topological sort",
        "Graph traversal",
    ]
    assert scheduler["algorithms"] == [
        "Priority queue",
        "Cycle detection",
        "Kahn's algorithm",
    ]

    telemetry = projects[3]
    assert telemetry["slug"] == "telemetry-lab"
    assert telemetry["title"] == "Telemetry Lab"
    assert telemetry["domain"] == "Data Processing and Streaming"
    assert telemetry["difficulty"] == "intermediate"
    assert telemetry["estimated_minutes"] == 75
    assert telemetry["stages_total"] == 4
    assert telemetry["stages_completed"] == 0
    assert telemetry["started"] is False
    assert telemetry["completed"] is False
    assert telemetry["resume_stage_slug"] == "balanced-stream"
    assert telemetry["related_patterns"] == [
        "Stacks",
        "Monotonic stack",
        "Sliding window",
    ]
    assert telemetry["algorithms"] == [
        "Balanced delimiters",
        "Monotonic stack",
        "Monotonic deque",
        "Queue window",
    ]

    budget = projects[4]
    assert budget["slug"] == "budget-planner"
    assert budget["title"] == "Budget Planner"
    assert budget["domain"] == "Dynamic Programming"
    assert budget["difficulty"] == "intermediate"
    assert budget["estimated_minutes"] == 75
    assert budget["stages_total"] == 3
    assert budget["stages_completed"] == 0
    assert budget["started"] is False
    assert budget["completed"] is False
    assert budget["resume_stage_slug"] == "grid-routes"
    assert budget["related_patterns"] == [
        "Dynamic programming",
        "Grid DP",
        "Knapsack",
    ]
    assert budget["algorithms"] == [
        "Grid path counting",
        "0/1 knapsack",
        "Cost climb",
    ]

    puzzle = projects[5]
    assert puzzle["slug"] == "puzzle-solver"
    assert puzzle["title"] == "Puzzle Solver"
    assert puzzle["domain"] == "Search and Retrieval"
    assert puzzle["difficulty"] == "intermediate"
    assert puzzle["estimated_minutes"] == 70
    assert puzzle["stages_total"] == 3
    assert puzzle["stages_completed"] == 0
    assert puzzle["started"] is False
    assert puzzle["completed"] is False
    assert puzzle["resume_stage_slug"] == "subset-claims"
    assert puzzle["related_patterns"] == [
        "Backtracking",
        "Depth-first search",
    ]
    assert puzzle["algorithms"] == [
        "Subset generation",
        "Permutations",
        "N-queens",
    ]

    detail = (await client.get(PROJECT)).json()
    assert detail["overview"].strip()
    assert detail["objectives"]
    assert [stage["slug"] for stage in detail["stages"]] == [
        "graph-representation",
        "bfs",
        "dfs",
        "weighted-graph",
        "dijkstra",
        "shortest-path",
        "a-star",
    ]

    search_detail = (await client.get("/api/playground/projects/search-engine")).json()
    assert search_detail["overview"].strip()
    assert search_detail["objectives"]
    assert search_detail["prerequisites"] == [
        "Python dictionaries and lists",
        "String basics",
    ]
    assert [stage["slug"] for stage in search_detail["stages"]] == [
        "linear-search",
        "build-index",
        "autocomplete",
        "top-k",
    ]

    scheduler_detail = (
        await client.get("/api/playground/projects/task-scheduler")
    ).json()
    assert scheduler_detail["overview"].strip()
    assert scheduler_detail["objectives"]
    assert scheduler_detail["prerequisites"] == [
        "Python dictionaries and lists",
        "Big-O basics",
    ]
    assert [stage["slug"] for stage in scheduler_detail["stages"]] == [
        "task-queue",
        "cycle-detection",
        "schedule",
    ]

    telemetry_detail = (
        await client.get("/api/playground/projects/telemetry-lab")
    ).json()
    assert telemetry_detail["overview"].strip()
    assert telemetry_detail["objectives"]
    assert telemetry_detail["prerequisites"] == [
        "Python lists",
        "Big-O basics",
    ]
    assert [stage["slug"] for stage in telemetry_detail["stages"]] == [
        "balanced-stream",
        "next-greater-signal",
        "window-maximum",
        "moving-sum",
    ]

    budget_detail = (
        await client.get("/api/playground/projects/budget-planner")
    ).json()
    assert budget_detail["overview"].strip()
    assert budget_detail["objectives"]
    assert budget_detail["prerequisites"] == [
        "Python lists",
        "Big-O basics",
    ]
    assert [stage["slug"] for stage in budget_detail["stages"]] == [
        "grid-routes",
        "pack-budget",
        "ladder-cost",
    ]

    puzzle_detail = (
        await client.get("/api/playground/projects/puzzle-solver")
    ).json()
    assert puzzle_detail["overview"].strip()
    assert puzzle_detail["objectives"]
    assert puzzle_detail["prerequisites"] == [
        "Python lists",
        "Recursion basics",
    ]
    assert [stage["slug"] for stage in puzzle_detail["stages"]] == [
        "subset-claims",
        "permute-schedules",
        "queen-guards",
    ]


async def test_stage_detail_hides_reference_and_unrevealed_hints(client):
    body = await _stage(client, "bfs")
    assert body["starter_code"].strip()
    assert body["reference_revealed"] is False
    assert body["reference_code"] is None
    assert body["hints"] == []
    assert body["visualization"] == "graph"
    assert len(body["examples"]) == 2
    scenarios = body["scenarios"]
    assert len(scenarios) == 3
    assert any(scenario["id"] == "city-center" for scenario in scenarios)
    assert body["prev_stage_slug"] == "graph-representation"
    assert body["next_stage_slug"] == "dfs"
    assert body["last_code"] is None
    assert body["progress"]["max_hint_level"] == 0
    assert body["comparison"] == []


async def test_hint_ladder_and_reference_reveal(client):
    hints_url = f"{PROJECT}/stages/bfs/hints"
    assert (await client.post(f"{hints_url}/2")).status_code == 409

    first = (await client.post(f"{hints_url}/1")).json()
    assert first["level"] == 1
    assert first["text"]
    again = (await client.post(f"{hints_url}/1")).json()
    assert again["text"] == first["text"]

    for level in (2, 3, 4):
        assert (await client.post(f"{hints_url}/{level}")).status_code == 200
    fourth = (await client.post(f"{hints_url}/4")).json()
    assert fourth == (await client.post(f"{hints_url}/4")).json()

    reference = (await client.post(f"{hints_url}/5")).json()
    assert reference["level"] == 5
    stage = await _stage(client, "bfs")
    assert len(stage["hints"]) == 4
    assert stage["reference_revealed"] is True
    assert stage["reference_code"] is not None
    assert reference["text"] == stage["reference_code"]

    assert (await client.post(f"{hints_url}/6")).status_code == 422
    assert (await client.post(f"{hints_url}/0")).status_code == 422


async def test_run_visible_only_and_submit_redacts_hidden(client):
    stage = await _stage(client, "bfs")
    run = (
        await client.post(
            f"{PROJECT}/stages/bfs/run",
            json={"code": stage["starter_code"], "mode": "run"},
        )
    ).json()
    assert len(run["cases"]) == 2
    assert all(case["visible"] for case in run["cases"])
    assert run["status"] == "error"

    submit = (
        await client.post(
            f"{PROJECT}/stages/bfs/run",
            json={"code": stage["starter_code"], "mode": "submit"},
        )
    ).json()
    assert len(submit["cases"]) == 8
    hidden = [case for case in submit["cases"] if not case["visible"]]
    visible = [case for case in submit["cases"] if case["visible"]]
    assert hidden and len(visible) == 2
    for case in hidden:
        assert case["expected"] is None
        assert case["actual"] is None
        assert case["error_message"] is None
        assert case["traceback"] is None
    for case in visible:
        assert case["expected"] is not None
        assert case["error_message"] is not None
        assert case["traceback"] is not None
        assert "solution.py" in case["traceback"]

    passed = (
        await client.post(
            f"{PROJECT}/stages/bfs/run",
            json={"code": await _reference_code(client), "mode": "submit"},
        )
    ).json()
    assert passed["status"] == "passed"
    assert passed["progress"]["completed"] is True

    profile = (await client.get("/api/profile")).json()
    assert profile["total_xp"] == 0
    dashboard = (await client.get("/api/dashboard")).json()
    assert dashboard["recent_attempts"] == []
    projects = (await client.get("/api/playground/projects")).json()
    assert projects[0]["stages_completed"] == 1
    assert projects[0]["started"] is True


async def test_trace_with_scenario_returns_events_and_graph(client):
    code = await _reference_code(client)
    body = (
        await client.post(
            f"{PROJECT}/stages/bfs/trace",
            json={"code": code, "scenario_id": "city-center"},
        )
    ).json()
    assert body["status"] == "ok"
    assert body["events"]
    assert body["events"][0]["step"] == 1
    assert body["visualization"]["type"] == "graph"
    nodes = body["visualization"]["graph"]["nodes"]
    assert "A" in nodes and "B" in nodes
    assert body["visualization"]["graph"]["edges"]
    assert body["progress"]["completed"] is False


async def test_trace_error_includes_traceback(client):
    body = (
        await client.post(
            f"{PROJECT}/stages/bfs/trace",
            json={
                "code": "def bfs(graph, start):\n    raise ValueError('boom')\n",
                "scenario_id": "city-center",
            },
        )
    ).json()
    assert body["status"] == "error"
    assert body["error"]["type"] == "ValueError"
    assert body["error"]["traceback"] is not None
    assert "solution.py" in body["error"]["traceback"]
    assert "trace_harness" not in body["error"]["traceback"]


async def test_trace_defaults_custom_and_validation(client):
    code = await _reference_code(client)
    trace_url = f"{PROJECT}/stages/bfs/trace"

    default = (await client.post(trace_url, json={"code": code})).json()
    assert default["status"] == "ok"
    assert default["events"]

    custom = (
        await client.post(
            trace_url,
            json={
                "code": code,
                "args": [{"A": ["B"], "B": ["A"]}, "A"],
            },
        )
    ).json()
    assert custom["status"] == "ok"

    both = await client.post(
        trace_url,
        json={
            "code": code,
            "scenario_id": "city-center",
            "args": [{"A": ["B"], "B": ["A"]}, "A"],
        },
    )
    assert both.status_code == 422

    unknown = await client.post(
        trace_url, json={"code": code, "scenario_id": "missing"}
    )
    assert unknown.status_code == 404

    wrong_arity = await client.post(
        trace_url, json={"code": code, "args": ["A"]}
    )
    assert wrong_arity.status_code == 422

    bad_type = await client.post(trace_url, json={"code": code, "args": "x"})
    assert bad_type.status_code == 422

    limited = (
        await client.post(trace_url, json={"code": code, "event_limit": 2})
    ).json()
    assert len(limited["events"]) == 2
    assert limited["truncated"] is True

    assert (
        await client.post(trace_url, json={"code": code, "event_limit": 0})
    ).status_code == 422

    oversized = await client.post(trace_url, json={"code": "x" * 65537})
    assert oversized.status_code == 413


async def test_run_rejects_oversized_code(client):
    response = await client.post(
        f"{PROJECT}/stages/bfs/run",
        json={"code": "x" * 65537, "mode": "run"},
    )
    assert response.status_code == 413


async def test_hint_reveal_unknown_stage_returns_404(client):
    response = await client.post(f"{PROJECT}/stages/nope/hints/1")
    assert response.status_code == 404


async def test_compare_endpoint_validation(client):
    body = {
        "approach_a": "dijkstra",
        "approach_b": "bfs-hops",
        "dataset_id": "city-center",
    }
    unknown_stage = await client.post(
        f"{PROJECT}/stages/nope/compare", json=body
    )
    assert unknown_stage.status_code == 404
    unknown_approach = await client.post(
        f"{PROJECT}/stages/bfs/compare", json=body
    )
    assert unknown_approach.status_code == 404
    zero_runs = await client.post(
        f"{PROJECT}/stages/bfs/compare", json={**body, "runs": 0}
    )
    assert zero_runs.status_code == 422
    same_approach = await client.post(
        f"{PROJECT}/stages/bfs/compare",
        json={**body, "approach_b": "dijkstra"},
    )
    assert same_approach.status_code == 422


async def test_compare_endpoint_on_dijkstra_stage(client):
    response = await client.post(
        f"{PROJECT}/stages/dijkstra/compare",
        json={
            "approach_a": "dijkstra",
            "approach_b": "bfs-hops",
            "dataset_id": "weighted-city",
            "runs": 3,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["dataset_id"] == "weighted-city"
    first, second = body["approaches"]
    assert first["id"] == "dijkstra"
    assert second["id"] == "bfs-hops"
    assert first["status"] == "ok" and second["status"] == "ok"
    assert first["median_events"] > 0 and second["median_events"] > 0
    assert first["result"] == {"A": 0, "B": 1, "C": 3}
    assert second["result"] == {"A": 0, "B": 1, "C": 1}


async def test_unknown_project_or_stage_returns_404(client):
    assert (await client.get("/api/playground/projects/nope")).status_code == 404
    assert (await client.get(f"{PROJECT}/stages/nope")).status_code == 404
    run_body = {"code": "def bfs(graph, start):\n    return []\n", "mode": "run"}
    assert (
        await client.post(
            "/api/playground/projects/nope/stages/bfs/run", json=run_body
        )
    ).status_code == 404
    assert (
        await client.post(f"{PROJECT}/stages/nope/run", json=run_body)
    ).status_code == 404
    trace_body = {"code": "def bfs(graph, start):\n    return []\n"}
    assert (
        await client.post(f"{PROJECT}/stages/nope/trace", json=trace_body)
    ).status_code == 404
    assert (
        await client.post(
            "/api/playground/projects/nope/stages/bfs/trace", json=trace_body
        )
    ).status_code == 404


class FakeProvider:
    async def stream(self, system, messages):
        yield "Try tracking "
        yield "the visited set."


async def _tutor_message_count(app) -> int:
    async with session_factory(app.state.settings.db_path)() as session:
        return int(
            (
                await session.execute(
                    select(func.count()).select_from(PlaygroundTutorMessage)
                )
            ).scalar_one()
        )


async def test_chat_streams_and_persists(app, client):
    app.state.tutor_provider = FakeProvider()
    response = await client.post(
        f"{PROJECT}/stages/bfs/chat",
        json={
            "message": "Why is my order wrong?",
            "code": "def bfs(graph, start):\n    return []\n",
            "scenario_id": "city-center",
        },
    )
    assert response.status_code == 200
    assert '"type": "delta"' in response.text
    assert "visited set" in response.text
    assert '"type": "done"' in response.text
    assert await _tutor_message_count(app) == 2


async def test_chat_unknown_stage_404(app, client):
    app.state.tutor_provider = FakeProvider()
    response = await client.post(
        f"{PROJECT}/stages/nope/chat",
        json={"message": "why?", "code": "x"},
    )
    assert response.status_code == 404
    assert await _tutor_message_count(app) == 0


async def test_chat_unknown_scenario_404(app, client):
    app.state.tutor_provider = FakeProvider()
    response = await client.post(
        f"{PROJECT}/stages/bfs/chat",
        json={"message": "why?", "code": "x", "scenario_id": "nope"},
    )
    assert response.status_code == 404
    assert await _tutor_message_count(app) == 0


async def test_chat_disabled_provider_503_persists_nothing(app, client):
    app.state.tutor_provider = DisabledProvider()
    response = await client.post(
        f"{PROJECT}/stages/bfs/chat",
        json={"message": "why?", "code": "x"},
    )
    assert response.status_code == 503
    assert await _tutor_message_count(app) == 0


async def test_clear_messages_204(app, client):
    app.state.tutor_provider = FakeProvider()
    response = await client.post(
        f"{PROJECT}/stages/bfs/chat",
        json={"message": "why?", "code": "x"},
    )
    assert response.status_code == 200
    assert await _tutor_message_count(app) == 2
    cleared = await client.delete(f"{PROJECT}/stages/bfs/messages")
    assert cleared.status_code == 204
    assert await _tutor_message_count(app) == 0


async def test_tutor_history_returns_rows_oldest_first(app, client):
    app.state.tutor_provider = FakeProvider()
    first = await client.post(
        f"{PROJECT}/stages/bfs/chat",
        json={"message": "first question", "code": "x"},
    )
    assert first.status_code == 200
    second = await client.post(
        f"{PROJECT}/stages/bfs/chat",
        json={"message": "second question", "code": "x"},
    )
    assert second.status_code == 200

    response = await client.get(f"{PROJECT}/stages/bfs/messages")
    assert response.status_code == 200
    messages = response.json()["messages"]
    assert [(row["role"], row["content"]) for row in messages] == [
        ("user", "first question"),
        ("assistant", "Try tracking the visited set."),
        ("user", "second question"),
        ("assistant", "Try tracking the visited set."),
    ]
    assert [row["id"] for row in messages] == sorted(
        row["id"] for row in messages
    )
    assert all(row["created_at"] for row in messages)


async def test_tutor_history_empty_and_unknown(client):
    fresh = await client.get(f"{PROJECT}/stages/bfs/messages")
    assert fresh.status_code == 200
    assert fresh.json() == {"messages": []}

    unknown_stage = await client.get(f"{PROJECT}/stages/nope/messages")
    assert unknown_stage.status_code == 404

    unknown_project = await client.get(
        "/api/playground/projects/nope/stages/bfs/messages"
    )
    assert unknown_project.status_code == 404


async def test_tutor_history_disabled_provider_and_stage_scope(app, client):
    app.state.tutor_provider = FakeProvider()
    for stage, message in (("bfs", "bfs question"), ("dfs", "dfs question")):
        response = await client.post(
            f"{PROJECT}/stages/{stage}/chat",
            json={"message": message, "code": "x"},
        )
        assert response.status_code == 200
    before = await _tutor_message_count(app)
    assert before == 4

    app.state.tutor_provider = DisabledProvider()
    response = await client.get(f"{PROJECT}/stages/bfs/messages")
    assert response.status_code == 200
    messages = response.json()["messages"]
    assert [(row["role"], row["content"]) for row in messages] == [
        ("user", "bfs question"),
        ("assistant", "Try tracking the visited set."),
    ]
    assert all("dfs" not in row["content"] for row in messages)

    blocked = await client.post(
        f"{PROJECT}/stages/bfs/chat",
        json={"message": "blocked", "code": "x"},
    )
    assert blocked.status_code == 503
    assert await _tutor_message_count(app) == before


async def test_progress_endpoint(client):
    empty = (await client.get("/api/playground/progress")).json()
    for key in (
        "projects_started",
        "projects_completed",
        "stages_completed",
        "independent_completions",
        "experiments_executed",
        "comparisons_performed",
        "hints_used",
        "reference_views",
        "total_attempts",
    ):
        assert empty[key] == 0
    assert empty["stages_total"] == 24
    assert [project["slug"] for project in empty["projects"]] == [
        "route-planner",
        "search-engine",
        "task-scheduler",
        "telemetry-lab",
        "budget-planner",
        "puzzle-solver",
    ]
    assert all(project["started"] is False for project in empty["projects"])
    assert empty["projects"][0]["stages_total"] == 7
    assert empty["projects"][0]["stages_completed"] == 0
    assert empty["projects"][0]["completed"] is False
    assert empty["projects"][0]["title"] == "Route Planner"

    assert (
        await client.post(f"{PROJECT}/stages/bfs/hints/1")
    ).status_code == 200
    after = (await client.get("/api/playground/progress")).json()
    assert after["hints_used"] == 1
    assert after["projects_started"] == 1
    assert after["projects"][0]["started"] is True


def test_startup_fails_on_missing_playground_content(tmp_path):
    content = tmp_path / "content"
    shutil.copytree(ROOT / "content", content)
    (content / "playground/route-planner/project.yaml").unlink()
    app = create_app(
        Settings(
            db_path=tmp_path / "db.sqlite",
            content_dir=content,
            frontend_dist=None,
            tutor_provider="none",
            timezone="UTC",
        )
    )
    with pytest.raises(PlaygroundContentError), TestClient(app):
        pass
