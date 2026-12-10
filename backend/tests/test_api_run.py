from app.db.models import Mistake
from app.db.session import session_factory

CORRECT = """
def pair_sum_indices(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i
    return []
"""
WRONG = "def pair_sum_indices(nums, target):\n    return []\n"


async def test_visible_run_excludes_hidden_cases(client):
    body = (
        await client.post(
            "/api/problems/pair-sum-indices/run",
            json={"code": CORRECT, "mode": "run"},
        )
    ).json()
    assert body["status"] == "passed"
    assert {case["visible"] for case in body["cases"]} == {True}


async def test_submit_redacts_hidden_details(client):
    body = (
        await client.post(
            "/api/problems/pair-sum-indices/run",
            json={"code": WRONG, "mode": "submit"},
        )
    ).json()
    hidden = [case for case in body["cases"] if not case["visible"]]
    assert hidden and all(
        case["expected"] is None and case["actual"] is None for case in hidden
    )
    assert body["mistake_type"] == "implementation"


async def test_first_submit_awards_100_and_resolve_awards_zero(client):
    payload = {"code": CORRECT, "mode": "submit"}
    first = (
        await client.post("/api/problems/pair-sum-indices/run", json=payload)
    ).json()
    second = (
        await client.post("/api/problems/pair-sum-indices/run", json=payload)
    ).json()
    assert first["xp_awarded"] == 100
    assert second["xp_awarded"] == 0


async def test_timeout_is_reported_without_hanging(client):
    body = (
        await client.post(
            "/api/problems/pair-sum-indices/run",
            json={
                "code": (
                    "def pair_sum_indices(nums, target):\n"
                    "    while True:\n"
                    "        pass\n"
                ),
                "mode": "submit",
            },
        )
    ).json()
    assert body["status"] == "timeout"
    assert body["mistake_type"] == "efficiency"


async def test_manual_mistake_upserts(client, app):
    run = (
        await client.post(
            "/api/problems/pair-sum-indices/run",
            json={"code": WRONG, "mode": "submit"},
        )
    ).json()
    attempt_id = run["attempt_id"]
    for mistake_type in ("boundary", "complexity"):
        response = await client.post(
            "/api/problems/pair-sum-indices/mistakes",
            json={"attempt_id": attempt_id, "type": mistake_type, "note": "manual"},
        )
        assert response.status_code == 200
    async with session_factory(app.state.settings.db_path)() as session:
        rows = (
            await session.execute(
                Mistake.__table__.select().where(Mistake.attempt_id == attempt_id)
            )
        ).all()
    assert len(rows) == 1 and rows[0].type == "complexity"
