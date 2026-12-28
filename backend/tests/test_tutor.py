from datetime import UTC, datetime
from pathlib import Path

import pytest
from sqlalchemy import select

from app.content.registry import ContentRegistry, load_content
from app.db.models import Attempt
from app.db.session import init_db, session_factory
from app.services.tutor import TutorService, build_context
from app.services.tutor_prompts import render_system_prompt
from app.services.tutor_providers import DisabledProvider

ROOT = Path(__file__).resolve().parents[2]


def test_prompt_hides_unrevealed_hints_and_reference():
    bundle = load_content(ROOT / "content")
    problem = bundle.problem("pair-sum-indices")
    pattern = bundle.patterns[problem.meta.pattern]
    context = build_context(problem, pattern, [], 0, "code", None, [], 6000)
    assert problem.reference_code not in context.system
    assert "Never provide a complete solution" in context.system
    assert "Explain concepts fully in plain, easy-to-understand language" in context.system
    assert "Do not limit reply length" in context.system
    assert "Ask at most one question at a time" in context.system


def test_prompt_uses_explanatory_plain_language_guardrails():
    bundle = load_content(ROOT / "content")
    problem = bundle.problem("pair-sum-indices")
    pattern = bundle.patterns[problem.meta.pattern]
    context = build_context(problem, pattern, [], 0, "code", None, [], 6000)
    assert "Never provide a complete solution" in context.system
    assert "Explain concepts fully in plain, easy-to-understand language" in context.system
    assert "Do not limit reply length" in context.system
    assert "Ask at most one question at a time" in context.system
    assert "general technique at any hint level" in context.system
    assert (
        "offer to reveal the next hint level through the hint ladder"
        in context.system
    )


def test_prompt_includes_relevant_techniques_and_other_index():
    bundle = load_content(ROOT / "content")
    problem = bundle.problem("majority-element")
    pattern = bundle.patterns[problem.meta.pattern]
    system = render_system_prompt(
        problem=problem,
        pattern=pattern,
        revealed_hints=[],
        max_hint_level=0,
        code="STUDENT-CODE",
        last_attempt=None,
        techniques=list(bundle.techniques.values()),
    )
    assert "# Code techniques you can teach" in system
    assert "### Boyer-Moore majority vote" in system
    assert bundle.techniques["boyer-moore-majority"].example_code.strip() in system
    assert "## Other techniques you can mention" in system
    assert "- Dijkstra with a lazy heap —" in system
    assert bundle.techniques["dijkstra-lazy-heap"].example_code.strip() not in system
    assert system.index("# Code techniques you can teach") < system.index(
        "# Student's current code"
    )
    assert problem.reference_code not in system


def test_techniques_fit_context_budget_for_every_problem():
    bundle = load_content(ROOT / "content")
    techniques = list(bundle.techniques.values())
    for problem in bundle.problems.values():
        system = render_system_prompt(
            problem=problem,
            pattern=bundle.patterns[problem.meta.pattern],
            revealed_hints=list(problem.hints),
            max_hint_level=5,
            code="x" * 4000,
            last_attempt={"status": "failed", "passed": 0, "total": 7},
            recent_attempts=[
                {"mode": "submit", "status": "failed", "passed": 0, "total": 7}
            ]
            * 5,
            techniques=techniques,
        )[: 6000 * 4]
        assert "# Code techniques you can teach" in system, problem.meta.slug
        assert problem.reference_code in system, problem.meta.slug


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


async def test_stream_includes_technique_context(tmp_path):
    db = tmp_path / "db.sqlite"
    await init_db(db)
    content = ContentRegistry(load_content(ROOT / "content"))
    async with session_factory(db)() as session:
        provider = CapturingProvider()
        service = TutorService(session, content, provider)
        chunks = [
            chunk
            async for chunk in service.stream(
                "majority-element",
                "def majority_element(nums):\n    return nums[0]",
                "What is the O(1) space trick here?",
            )
        ]
    assert any(chunk["type"] == "delta" for chunk in chunks)
    assert "### Boyer-Moore majority vote" in provider.system
    assert "# Code techniques you can teach" in provider.system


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
