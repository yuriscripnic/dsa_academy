from app.db.models import ProblemProgress
from app.db.session import session_factory


async def test_catalog_lists_patterns_and_problems(client):
    patterns = (await client.get("/api/patterns")).json()
    assert {pattern["slug"] for pattern in patterns} == {
        "arrays-hash-maps",
        "two-pointers",
        "sliding-window",
        "binary-search",
        "stack-monotonic",
        "dynamic-programming",
    }
    notes = {pattern["slug"]: pattern["notes"] for pattern in patterns}
    assert notes["sliding-window"] == [
        "The answer is a contiguous subarray or substring.",
        "Grow the right edge, then shrink the left until the window is valid.",
        "Validity must be monotone under shrinking for this to work.",
    ]
    problems = (await client.get("/api/problems")).json()
    assert {"pair-sum-indices", "sorted-pair-sum"} <= {
        problem["slug"] for problem in problems
    }


async def test_detail_hides_unrevealed_hints_and_reference(client):
    body = (await client.get("/api/problems/pair-sum-indices")).json()
    assert body["hints"] == [] and body["reference_revealed"] is False
    assert body["reference_code"] is None
    assert body["mastery_state"] == "unseen"
    assert (
        await client.post("/api/problems/pair-sum-indices/hints/1")
    ).status_code == 200
    body = (await client.get("/api/problems/pair-sum-indices")).json()
    assert [hint["level"] for hint in body["hints"]] == [1]


async def test_hint_order_is_enforced(client):
    assert (
        await client.post("/api/problems/pair-sum-indices/hints/2")
    ).status_code == 409


async def test_read_does_not_create_progress(client, app):
    body = (await client.get("/api/problems/pair-sum-indices")).json()
    assert body["last_attempt"] is None
    async with session_factory(app.state.settings.db_path)() as session:
        assert await session.get(ProblemProgress, "pair-sum-indices") is None


async def test_level_five_returns_reference(client):
    for level in range(1, 5):
        assert (
            await client.post(f"/api/problems/pair-sum-indices/hints/{level}")
        ).status_code == 200
    body = (
        await client.post("/api/problems/pair-sum-indices/hints/5")
    ).json()
    assert "def " in body["text"]
    detail = (await client.get("/api/problems/pair-sum-indices")).json()
    assert detail["reference_revealed"] is True
    assert detail["reference_code"] is not None
    assert "def " in detail["reference_code"]


async def test_detail_reports_no_last_attempt_initially(client):
    body = (await client.get("/api/problems/pair-sum-indices")).json()
    assert body["last_attempt"] is None


async def test_detail_returns_last_attempt_code(client):
    code = "def pair_sum_indices(nums, target):\n    return []\n"
    response = await client.post(
        "/api/problems/pair-sum-indices/run",
        json={"code": code, "mode": "run"},
    )
    assert response.status_code == 200
    summary = response.json()["summary"]

    body = (await client.get("/api/problems/pair-sum-indices")).json()
    last = body["last_attempt"]
    assert last is not None
    assert last["code"] == code
    assert last["mode"] == "run"
    assert last["status"] == "failed"
    assert last["passed"] == summary["passed"]
    assert last["total"] == summary["total"]


async def test_detail_returns_the_latest_attempt(client):
    first = "def pair_sum_indices(nums, target):\n    return []\n"
    second = "def pair_sum_indices(nums, target):\n    return [0, 1]\n"
    await client.post(
        "/api/problems/pair-sum-indices/run",
        json={"code": first, "mode": "run"},
    )
    await client.post(
        "/api/problems/pair-sum-indices/run",
        json={"code": second, "mode": "submit"},
    )

    body = (await client.get("/api/problems/pair-sum-indices")).json()
    assert body["last_attempt"]["code"] == second
    assert body["last_attempt"]["mode"] == "submit"
