from pathlib import Path

import pytest

from app.content.registry import load_content
from app.services.tutor import build_context
from app.services.tutor_providers import DisabledProvider

ROOT = Path(__file__).resolve().parents[2]


def test_prompt_hides_unrevealed_hints_and_reference():
    problem = load_content(ROOT / "content").problem("pair-sum-indices")
    context = build_context(problem, [], 0, "code", None, [], 6000)
    assert problem.reference_code not in context.system
    assert "Never provide a complete solution" in context.system
    assert "one meaningful question" in context.system.lower()


def test_level_five_context_includes_the_reference():
    problem = load_content(ROOT / "content").problem("pair-sum-indices")
    context = build_context(problem, list(problem.hints), 5, "code", None, [], 6000)
    assert problem.reference_code in context.system


def test_context_drops_hidden_test_details():
    problem = load_content(ROOT / "content").problem("pair-sum-indices")
    context = build_context(
        problem,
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


@pytest.mark.asyncio
async def test_disabled_provider_yields_error():
    provider = DisabledProvider()
    chunks = [chunk async for chunk in provider.stream("system", [])]
    assert chunks == []
