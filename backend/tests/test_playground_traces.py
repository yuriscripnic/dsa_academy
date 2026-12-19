import pytest

from app.services.playground_traces import (
    MAX_TRACE_EVENT_LIMIT,
    TraceRunner,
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
