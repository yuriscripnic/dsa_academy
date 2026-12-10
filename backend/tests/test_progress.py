from datetime import UTC, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import pytest

from app.content.registry import ContentRegistry, load_content
from app.db.models import Attempt
from app.db.session import init_db, session_factory
from app.services.progress import ProgressService
from app.services.runner import CaseResult, RunResult

ROOT = Path(__file__).resolve().parents[2]


def passed():
    return RunResult(
        "passed", [CaseResult("c", True, True, 1, None, None, None, None)], 1, "", ""
    )


@pytest.fixture
async def ctx(tmp_path):
    db = tmp_path / "db.sqlite"
    await init_db(db)
    content = ContentRegistry(load_content(ROOT / "content"))
    async with session_factory(db)() as session:
        yield ProgressService(session, content, ZoneInfo("UTC")), content


@pytest.mark.asyncio
async def test_first_independent_pass_awards_100(ctx):
    service, content = ctx
    outcome = await service.record_submission(
        content.problem("pair-sum-indices"), "code", "submit", passed()
    )
    assert outcome.xp_awarded == 100
    assert outcome.mastery_state == "mastered"
    assert (await service.profile()).total_xp == 100


@pytest.mark.asyncio
async def test_hints_before_a_pass_reduce_the_award(ctx):
    service, content = ctx
    await service.reveal_hint("pair-sum-indices", 1)
    await service.reveal_hint("pair-sum-indices", 2)
    outcome = await service.record_submission(
        content.problem("pair-sum-indices"), "code", "submit", passed()
    )
    assert outcome.xp_awarded == 60
    assert outcome.mastery_state == "solved_with_hints"


@pytest.mark.asyncio
async def test_later_hint_does_not_change_a_past_award(ctx):
    service, content = ctx
    await service.record_submission(
        content.problem("pair-sum-indices"), "code", "submit", passed()
    )
    for level in (1, 2, 3):
        await service.reveal_hint("pair-sum-indices", level)
    assert (await service.profile()).total_xp == 100
    assert (await service.progress_for("pair-sum-indices")).mastery_state == "mastered"


@pytest.mark.asyncio
async def test_independent_resolve_upgrades_mastery_without_xp(ctx):
    service, content = ctx
    await service.reveal_hint("pair-sum-indices", 1)
    await service.reveal_hint("pair-sum-indices", 2)
    first = await service.record_submission(
        content.problem("pair-sum-indices"), "code", "submit", passed()
    )
    second = await service.record_submission(
        content.problem("pair-sum-indices"), "code2", "submit", passed()
    )
    assert (first.xp_awarded, first.mastery_state) == (60, "solved_with_hints")
    assert (second.xp_awarded, second.mastery_state) == (0, "mastered")
    assert (await service.profile()).total_xp == 60


@pytest.mark.asyncio
async def test_unseen_problem_is_reported_as_unseen(ctx):
    service, _ = ctx
    assert (
        await service.progress_for("pair-sum-indices")
    ).mastery_state == "unseen"


@pytest.mark.asyncio
async def test_dashboard_tolerates_removed_problem(ctx):
    service, _ = ctx
    service.session.add(
        Attempt(
            problem_slug="ghost",
            mode="run",
            code="",
            passed=0,
            total=0,
            status="failed",
            duration_ms=0,
            created_at=datetime.now(UTC),
        )
    )
    await service.session.commit()
    view = await service.dashboard()
    assert view.recent_attempts[0].problem_title == "ghost"
