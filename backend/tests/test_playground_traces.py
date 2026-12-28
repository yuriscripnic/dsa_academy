import asyncio

import pytest

from app.services.playground_traces import (
    MAX_TRACE_EVENT_LIMIT,
    TraceEvent,
    TraceRunner,
    visited_count,
)

TRACE_CODE = '''
from playground_support import emit_event

def walk(n):
    seen = []
    for i in range(n):
        seen.append(i)
        emit_event("node_visited", ids=[i], changes={"added": i},
                   state={"visited": list(seen), "current": i}, explanation=f"Visit {i}")
    return seen
'''


@pytest.mark.asyncio
async def test_records_ordered_events_and_result():
    result = await TraceRunner().trace(TRACE_CODE, "walk", [3])
    assert result.status == "ok"
    assert result.result == [0, 1, 2]
    assert [event.step for event in result.events] == [1, 2, 3]
    first = result.events[0]
    assert first.type == "node_visited"
    assert first.ids == ["0"]
    assert first.state == {"visited": [0], "current": 0}
    assert first.explanation == "Visit 0"
    assert result.truncated is False


@pytest.mark.asyncio
async def test_truncates_at_event_limit():
    result = await TraceRunner().trace(TRACE_CODE, "walk", [3], event_limit=2)
    assert len(result.events) == 2
    assert result.truncated is True
    assert result.result == [0, 1, 2]


@pytest.mark.asyncio
async def test_coerces_non_json_values():
    code = '''
from playground_support import emit_event

def weird():
    emit_event("odd", changes={"s": {1, 2}}, state={"obj": object()})
    return None
'''
    result = await TraceRunner().trace(code, "weird", [])
    assert result.status == "ok"
    event = result.events[0]
    assert isinstance(event.changes["s"], list)
    assert isinstance(event.state["obj"], str)


@pytest.mark.asyncio
async def test_error_traceback_filtered_to_solution():
    result = await TraceRunner().trace(
        "def fail():\n    raise ValueError('boom')\n", "fail", []
    )
    assert result.traceback is not None
    assert "ValueError" in result.traceback
    assert "solution.py" in result.traceback
    assert "trace_harness" not in result.traceback


@pytest.mark.asyncio
async def test_error_keeps_recorded_events():
    code = '''
from playground_support import emit_event

def fail():
    emit_event("started")
    raise ValueError("boom")
'''
    result = await TraceRunner().trace(code, "fail", [])
    assert result.status == "error"
    assert result.error_type == "ValueError"
    assert result.error_message == "boom"
    assert len(result.events) == 1


@pytest.mark.asyncio
async def test_timeout_keeps_partial_events():
    code = '''
from playground_support import emit_event

def spin():
    emit_event("started")
    while True:
        pass
'''
    result = await TraceRunner().trace(code, "spin", [], timeout_s=0.5)
    assert result.status == "timeout"
    assert len(result.events) == 1


@pytest.mark.asyncio
async def test_rejects_invalid_event_limit_and_oversized_code():
    runner = TraceRunner()
    with pytest.raises(ValueError):
        await runner.trace("def f():\n    return 1\n", "f", [], event_limit=0)
    with pytest.raises(ValueError):
        await runner.trace(
            "def f():\n    return 1\n", "f", [], event_limit=MAX_TRACE_EVENT_LIMIT + 1
        )
    with pytest.raises(ValueError):
        await runner.trace("x" * (64 * 1024 + 1), "f", [])


@pytest.mark.asyncio
async def test_solution_without_emit_event_returns_empty_trace():
    result = await TraceRunner().trace("def double(n):\n    return n * 2\n", "double", [4])
    assert result.status == "ok"
    assert result.result == 8
    assert result.events == []
    assert result.truncated is False


@pytest.mark.asyncio
async def test_fs_size_limit_degrades_to_truncated():
    code = '''
from playground_support import emit_event

def noisy(n):
    blob = "x" * 900
    for i in range(n):
        emit_event(
            "step",
            ids=[i],
            changes={"blob": blob},
            state={"visited": [i] * 50},
            explanation="e" * 500,
        )
    return n
'''
    result = await TraceRunner().trace(code, "noisy", [1500], event_limit=2000)
    assert result.status == "ok"
    assert result.truncated is True
    assert result.result == 1500
    assert 0 < len(result.events) < 2000


@pytest.mark.asyncio
async def test_shares_concurrency_cap_with_subprocess_runner(monkeypatch):
    from app.services import playground_traces, runner
    from app.services.runner import CaseSpec, IsolatedOutcome, SubprocessRunner

    active = 0
    peak = 0

    async def fake_run_isolated(files, entry, output_files=(), *, timeout_s=8.0):
        nonlocal active, peak
        active += 1
        peak = max(peak, active)
        try:
            await asyncio.sleep(0.1)
            return IsolatedOutcome(
                returncode=0, timed_out=False, stdout="", stderr="", files={}
            )
        finally:
            active -= 1

    monkeypatch.setattr(runner, "run_isolated", fake_run_isolated)
    monkeypatch.setattr(playground_traces, "run_isolated", fake_run_isolated)
    await asyncio.gather(
        TraceRunner().trace("def f():\n    pass\n", "f", []),
        TraceRunner().trace("def f():\n    pass\n", "f", []),
        SubprocessRunner().run("def f():\n    pass\n", [CaseSpec("x", [], None, True)]),
        SubprocessRunner().run("def f():\n    pass\n", [CaseSpec("x", [], None, True)]),
    )
    assert peak == 2



def test_trace_result_reports_memory_kb():
    result = asyncio.run(TraceRunner().trace(TRACE_CODE, "walk", [3]))
    assert isinstance(result.memory_kb, int) and result.memory_kb > 0


def test_visited_count_prefers_visited_then_matches_then_ids():
    def event(state, ids=()):
        return TraceEvent(1, "e", list(ids), {}, state, "")

    assert visited_count([event({"visited": ["a"]}), event({"visited": ["a", "b", "c"]})]) == 3
    assert visited_count([event({"matches": ["a", "b"]})]) == 2
    assert visited_count([event({}, ids=["a", "b"]), event({}, ids=["b", "c"])]) == 3
    assert visited_count([]) == 0
    assert visited_count([event({"visited": "nope"}), event({}, ids=["x"])]) == 1
