from datetime import UTC, datetime
from pathlib import Path

import pytest
from sqlalchemy import select

from app.content.registry import ContentRegistry, load_content
from app.db.models import Attempt
from app.db.session import init_db, session_factory
from app.services.tutor import TutorService, build_context
from app.services.tutor_providers import DisabledProvider

ROOT = Path(__file__).resolve().parents[2]


def test_prompt_hides_unrevealed_hints_and_reference():
    bundle = load_content(ROOT / "content")
    problem = bundle.problem("pair-sum-indices")
    pattern = bundle.patterns[problem.meta.pattern]
    context = build_context(problem, pattern, [], 0, "code", None, [], 6000)
    assert problem.reference_code not in context.system
    assert "Never provide a complete solution" in context.system
    assert "one meaningful question" in context.system.lower()


def test_level_five_context_includes_the_reference():
    bundle = load_content(ROOT / "content")
    problem = bundle.problem("pair-sum-indices")
    pattern = bundle.patterns[problem.meta.pattern]
    context = build_context(
        problem, pattern, list(problem.hints), 5, "code", None, [], 6000
    )
    assert problem.reference_code in context.system


def test_context_drops_hidden_test_details():
    bundle = load_content(ROOT / "content")
    problem = bundle.problem("pair-sum-indices")
    pattern = bundle.patterns[problem.meta.pattern]
    context = build_context(
        problem,
        pattern,
        [],
        0,
        "code",
        {
            "status": "failed",
            "hidden": {"input": "SECRET-INPUT", "expected": "SECRET-EXPECTED"},
        },
        [],
        6000,
    )
    assert "SECRET-INPUT" not in context.system
    assert "SECRET-EXPECTED" not in context.system


def test_prompt_includes_pattern_context():
    bundle = load_content(ROOT / "content")
    problem = bundle.problem("pair-sum-indices")
    pattern = bundle.patterns[problem.meta.pattern]
    context = build_context(problem, pattern, [], 0, "code", None, [], 6000)
    assert pattern.recognition_signals[0] in context.system
    assert pattern.common_mistakes[0] in context.system


class CapturingProvider:
    def __init__(self) -> None:
        self.system = ""

    async def stream(self, system, messages):
        self.system = system
        yield "ok"


async def test_debrief_uses_the_submitted_code(tmp_path):
    db = tmp_path / "db.sqlite"
    await init_db(db)
    content = ContentRegistry(load_content(ROOT / "content"))
    async with session_factory(db)() as session:
        session.add(
            Attempt(
                problem_slug="pair-sum-indices",
                mode="submit",
                code="SUBMITTED-CODE",
                passed=5,
                total=7,
                status="failed",
                duration_ms=1,
                created_at=datetime.now(UTC),
            )
        )
        await session.commit()
        attempt_id = (
            await session.execute(select(Attempt.id))
        ).scalar_one()
        provider = CapturingProvider()
        service = TutorService(session, content, provider)
        chunks = [
            chunk
            async for chunk in service.stream(
                "pair-sum-indices",
                "EDITOR-CODE",
                "Debrief my last submission.",
                mode="debrief",
                attempt_id=attempt_id,
            )
        ]
    text = "".join(
        str(chunk["text"]) for chunk in chunks if chunk["type"] == "delta"
    )
    assert text == "ok"
    assert "SUBMITTED-CODE" in provider.system
    assert "EDITOR-CODE" not in provider.system
    assert "debrief" in provider.system.lower()
    assert "Recent attempts" in provider.system
    assert "- submit failed 5/7" in provider.system


async def test_debrief_rejects_an_unknown_attempt(tmp_path):
    db = tmp_path / "db.sqlite"
    await init_db(db)
    content = ContentRegistry(load_content(ROOT / "content"))
    async with session_factory(db)() as session:
        service = TutorService(session, content, CapturingProvider())
        chunks = [
            chunk
            async for chunk in service.stream(
                "pair-sum-indices",
                "code",
                "Debrief.",
                mode="debrief",
                attempt_id=9999,
            )
        ]
    assert chunks == [
        {
            "type": "error",
            "message": "attempt 9999 not found for this problem",
        }
    ]


@pytest.mark.asyncio
async def test_disabled_provider_yields_error():
    provider = DisabledProvider()
    chunks = [chunk async for chunk in provider.stream("system", [])]
    assert chunks == []


@pytest.mark.asyncio
async def test_last_attempt_summary_exposes_only_safe_fields(tmp_path):
    db = tmp_path / "db.sqlite"
    await init_db(db)
    content = ContentRegistry(load_content(ROOT / "content"))
    async with session_factory(db)() as session:
        session.add(
            Attempt(
                problem_slug="pair-sum-indices",
                mode="submit",
                code="x",
                passed=0,
                total=7,
                status="failed",
                duration_ms=1,
                created_at=datetime.now(UTC),
            )
        )
        await session.commit()
        service = TutorService(session, content, DisabledProvider())
        summary = await service._last_attempt("pair-sum-indices")
    assert summary == {"status": "failed", "passed": 0, "total": 7}
