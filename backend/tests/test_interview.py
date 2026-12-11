import random
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

from app.content.registry import ContentRegistry, load_content
from app.db.models import Attempt, InterviewSession
from app.db.session import init_db, session_factory
from app.services.interview import (
    DIFFICULTIES,
    InterviewClosedError,
    InterviewService,
    parse_verdict,
)
from app.services.tutor_providers import DisabledProvider

ROOT = Path(__file__).resolve().parents[2]


class FakeProvider:
    async def stream(self, system, messages):
        if "interview report" in system.lower():
            yield "Verdict: Solid\n\n## What went well\nClear approach."
        else:
            yield "What is your approach?"


class FailingProvider:
    async def stream(self, system, messages):
        raise RuntimeError("provider down")
        yield ""


async def make_service(tmp_path, provider=None):
    db = tmp_path / "db.sqlite"
    await init_db(db)
    content = ContentRegistry(load_content(ROOT / "content"))
    session = session_factory(db)()
    service = InterviewService(
        session,
        content,
        provider or DisabledProvider(),
        rng=random.Random(0),
    )
    return service


async def test_create_session_uses_the_difficulty_pool_and_time_limit(tmp_path):
    service = await make_service(tmp_path)
    created = await service.create_session("staff")
    problem = service.content.problem(created.problem_slug)
    payload = service.problem_payload(problem)
    messages = await service.messages(created.id)
    assert problem.meta.difficulty in DIFFICULTIES["staff"][0]
    assert created.time_limit_s == DIFFICULTIES["staff"][1]
    assert "pattern" not in payload and "tags" not in payload
    assert "reference_code" not in payload and "time_complexity" not in payload
    assert messages[0].role == "assistant"
    await service.session.close()


async def test_create_session_avoids_the_previous_problem(tmp_path):
    service = await make_service(tmp_path)
    first = await service.create_session("senior")
    second = await service.create_session("senior")
    assert first.problem_slug != second.problem_slug
    await service.session.close()


async def test_in_session_attempts_exclude_earlier_rows(tmp_path):
    service = await make_service(tmp_path)
    started = datetime.now(UTC)
    interview = InterviewSession(
        problem_slug="pair-sum-indices",
        difficulty="senior",
        time_limit_s=2100,
        started_at=started,
        status="active",
    )
    service.session.add(interview)
    await service.session.flush()
    service.session.add_all(
        [
            Attempt(
                problem_slug="pair-sum-indices",
                mode="submit",
                code="old",
                passed=1,
                total=7,
                status="failed",
                duration_ms=1,
                created_at=started - timedelta(minutes=1),
            ),
            Attempt(
                problem_slug="pair-sum-indices",
                mode="submit",
                code="new",
                passed=7,
                total=7,
                status="passed",
                duration_ms=1,
                created_at=started + timedelta(minutes=1),
            ),
        ]
    )
    await service.session.commit()
    attempts = await service._in_session_attempts(interview)
    assert len(attempts) == 1 and attempts[0]["passed"] == 7
    await service.session.close()


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Verdict: Strong\n\n## What", "strong"),
        ("## Verdict: Needs work", "needs_work"),
        ("Verdict: Solid", "solid"),
        ("no verdict here", "needs_work"),
    ],
)
def test_parse_verdict(text, expected):
    assert parse_verdict(text) == expected


async def test_chat_persists_both_messages(tmp_path):
    service = await make_service(tmp_path, FakeProvider())
    created = await service.create_session("senior")
    chunks = [
        chunk
        async for chunk in service.stream_chat(
            created.id, "My approach is a hash map.", "code"
        )
    ]
    assert "".join(
        str(chunk["text"]) for chunk in chunks if chunk["type"] == "delta"
    ) == "What is your approach?"
    messages = await service.messages(created.id)
    assert [message.role for message in messages] == [
        "assistant",
        "user",
        "assistant",
    ]
    await service.session.close()


async def test_finish_without_provider_writes_a_fact_report(tmp_path):
    service = await make_service(tmp_path)
    created = await service.create_session("senior")
    chunks = [
        chunk async for chunk in service.stream_report(created.id, "code")
    ]
    report = "".join(
        str(chunk["text"]) for chunk in chunks if chunk["type"] == "delta"
    )
    stored = await service.get(created.id)
    assert "Verdict:" in report
    assert stored.status == "finished"
    assert stored.report == report
    assert stored.verdict in {"solid", "needs_work"}
    await service.session.close()


async def test_chat_after_finish_raises_closed(tmp_path):
    service = await make_service(tmp_path)
    created = await service.create_session("senior")
    [chunk async for chunk in service.stream_report(created.id, "code")]
    with pytest.raises(InterviewClosedError):
        [
            chunk
            async for chunk in service.stream_chat(created.id, "again", "code")
        ]
    await service.session.close()


async def test_finish_with_failing_provider_falls_back(tmp_path):
    service = await make_service(tmp_path, FailingProvider())
    created = await service.create_session("senior")
    chunks = [
        chunk async for chunk in service.stream_report(created.id, "code")
    ]
    assert any(chunk["type"] == "error" for chunk in chunks)
    report = "".join(
        str(chunk["text"]) for chunk in chunks if chunk["type"] == "delta"
    )
    stored = await service.get(created.id)
    assert "Verdict:" in report
    assert stored.status == "finished" and stored.report == report
    await service.session.close()


async def test_chat_requires_a_provider(tmp_path):
    service = await make_service(tmp_path)
    created = await service.create_session("senior")
    chunks = [
        chunk async for chunk in service.stream_chat(created.id, "hi", "code")
    ]
    assert chunks == [
        {"type": "error", "message": "interviewer is not configured"}
    ]
    messages = await service.messages(created.id)
    assert [message.role for message in messages] == ["assistant"]
    await service.session.close()


async def test_fallback_report_uses_a_passed_attempt(tmp_path):
    service = await make_service(tmp_path)
    created = await service.create_session("senior")
    service.session.add(
        Attempt(
            problem_slug=created.problem_slug,
            mode="submit",
            code="x",
            passed=7,
            total=7,
            status="passed",
            duration_ms=1,
            created_at=datetime.now(UTC),
        )
    )
    await service.session.commit()
    [chunk async for chunk in service.stream_report(created.id, "code")]
    stored = await service.get(created.id)
    assert stored.verdict == "solid"
    await service.session.close()
