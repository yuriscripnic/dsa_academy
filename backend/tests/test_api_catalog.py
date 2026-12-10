from app.db.models import ProblemProgress
from app.db.session import session_factory


async def test_catalog_lists_patterns_and_problems(client):
    patterns = (await client.get("/api/patterns")).json()
    assert {pattern["slug"] for pattern in patterns} == {
        "arrays-hash-maps",
        "two-pointers",
    }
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
    await client.get("/api/problems/pair-sum-indices")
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
