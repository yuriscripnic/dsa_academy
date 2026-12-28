"""Isolated trace runner for algorithm playground solutions."""

from __future__ import annotations

import json
import signal
import time
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any, Literal

from app.services.runner import MAX_CODE_BYTES, run_isolated, runner_slot

DEFAULT_TRACE_EVENT_LIMIT = 500
MAX_TRACE_EVENT_LIMIT = 2000

TraceStatus = Literal["ok", "error", "timeout"]


@dataclass
class TraceEvent:
    step: int
    type: str
    ids: list[str]
    changes: dict[str, Any]
    state: dict[str, Any]
    explanation: str


@dataclass
class TraceResult:
    status: TraceStatus
    events: list[TraceEvent]
    truncated: bool
    result: Any
    error_type: str | None
    error_message: str | None
    duration_ms: int
    memory_kb: int | None = None
    traceback: str | None = None


def visited_count(events: Sequence[TraceEvent]) -> int:
    """Derive a deterministic visited count from trace events (design §4.3).

    Priority: maximum length of list-valued ``state["visited"]``; else maximum
    length of list-valued ``state["matches"]``; else the number of distinct
    string ids across all events. No events yields 0. Malformed state is
    tolerated.
    """
    has_visited = False
    max_visited = 0
    has_matches = False
    max_matches = 0
    distinct_ids: set[str] = set()
    for event in events:
        state = event.state if isinstance(event.state, dict) else {}
        visited = state.get("visited")
        if isinstance(visited, list):
            has_visited = True
            max_visited = max(max_visited, len(visited))
        matches = state.get("matches")
        if isinstance(matches, list):
            has_matches = True
            max_matches = max(max_matches, len(matches))
        if isinstance(event.ids, (list, tuple)):
            for item in event.ids:
                if isinstance(item, str):
                    distinct_ids.add(item)
    if has_visited:
        return max_visited
    if has_matches:
        return max_matches
    return len(distinct_ids)


def json_safe(value: Any) -> Any:
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    if isinstance(value, dict):
        output: dict[str, Any] = {}
        for key, item in value.items():
            if len(output) >= 200:
                break
            output[str(key)] = json_safe(item)
        return output
    if isinstance(value, (list, tuple, set)):
        return [json_safe(item) for item in list(value)[:200]]
    return repr(value)[:200]


TRACE_HARNESS_SOURCE = r'''
import importlib.util
import json
import os
import signal
import sys
import time
import traceback
import types

try:
    import resource as _resource
except ImportError:
    _resource = None

HERE = os.path.dirname(os.path.abspath(__file__))
EVENTS_PATH = os.path.join(HERE, "trace_events.jsonl")
RESULT_PATH = os.path.join(HERE, "trace_result.json")
MAX_TRACEBACK_CHARS = 8000


def format_traceback(exc):
    try:
        te = traceback.TracebackException.from_exception(exc)

        def filter_chain(item):
            frames = [
                frame
                for frame in item.stack
                if os.path.basename(frame.filename) == "solution.py"
            ]
            item.stack = traceback.StackSummary.from_list(frames)
            if item.__cause__ is not None:
                filter_chain(item.__cause__)
            if item.__context__ is not None:
                filter_chain(item.__context__)

        filter_chain(te)
        text = (
            "".join(te.format())
            .replace(HERE + os.sep, "")
            .replace(HERE, "")
        )
    except Exception:
        text = f"{type(exc).__name__}: {exc}"
    if len(text) > MAX_TRACEBACK_CHARS:
        text = text[:MAX_TRACEBACK_CHARS] + "\n... (traceback truncated)"
    return text

try:
    signal.signal(signal.SIGXFSZ, signal.SIG_IGN)
except (AttributeError, ValueError, OSError):
    pass

with open(os.path.join(HERE, "trace_input.json"), encoding="utf-8") as handle:
    SPEC = json.load(handle)

_limit = int(SPEC.get("event_limit", 500))
_events = []
_truncated = False
_write_failed = False


def json_safe(value):
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    if isinstance(value, dict):
        output = {}
        for key, item in value.items():
            if len(output) >= 200:
                break
            output[str(key)] = json_safe(item)
        return output
    if isinstance(value, (list, tuple, set)):
        return [json_safe(item) for item in list(value)[:200]]
    return repr(value)[:200]


def _write_event(event):
    global _write_failed
    if _write_failed:
        return False
    line = json.dumps(event, default=str) + "\n"
    try:
        with open(EVENTS_PATH, "a", encoding="utf-8") as handle:
            handle.write(line)
            handle.flush()
    except OSError:
        _write_failed = True
        return False
    return True


def emit_event(event_type, *, ids=None, changes=None, state=None, explanation=""):
    global _truncated
    if _truncated:
        return
    if len(_events) >= _limit:
        _truncated = True
        return
    event = {
        "step": len(_events) + 1,
        "type": str(event_type)[:100],
        "ids": [str(item) for item in (ids or [])][:50],
        "changes": json_safe(changes or {}),
        "state": json_safe(state or {}),
        "explanation": str(explanation)[:500],
    }
    if not _write_event(event):
        _truncated = True
        return
    _events.append(event)


def _load_solution():
    support = types.ModuleType("playground_support")
    support.emit_event = emit_event
    sys.modules["playground_support"] = support
    path = os.path.join(HERE, "solution.py")
    spec = importlib.util.spec_from_file_location("student_solution", path)
    if spec is None or spec.loader is None:
        raise RuntimeError("cannot load solution.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules["student_solution"] = module
    spec.loader.exec_module(module)
    return module


def _write_result(payload):
    with open(RESULT_PATH, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, default=str)
        handle.flush()


def main():
    started = time.perf_counter()
    status = "ok"
    result = None
    error_type = None
    error_message = None
    error_traceback = None
    try:
        module = _load_solution()
        function = getattr(module, SPEC["function_name"])
        result = json_safe(function(*SPEC.get("args", [])))
    except BaseException as exc:
        status = "error"
        result = None
        error_type = type(exc).__name__
        error_message = str(exc)[:2000]
        error_traceback = format_traceback(exc)
    payload = {
        "status": status,
        "result": result,
        "truncated": bool(_truncated),
        "duration_ms": int((time.perf_counter() - started) * 1000),
    }
    if _resource is not None:
        try:
            payload["memory_kb"] = int(
                _resource.getrusage(_resource.RUSAGE_SELF).ru_maxrss
            )
        except (AttributeError, OSError, ValueError):
            pass
    if status == "error":
        payload["error_type"] = error_type
        payload["error_message"] = error_message
        payload["traceback"] = error_traceback
    _write_result(payload)


if __name__ == "__main__":
    main()
'''


def _parse_events(text: str) -> list[TraceEvent]:
    events: list[TraceEvent] = []
    for line in text.splitlines():
        if not line.strip():
            continue
        try:
            payload = json.loads(line)
        except json.JSONDecodeError:
            continue
        if not isinstance(payload, dict):
            continue
        step = payload.get("step", len(events) + 1)
        if not isinstance(step, int) or isinstance(step, bool):
            step = len(events) + 1
        raw_ids = payload.get("ids", [])
        ids = (
            [str(item) for item in raw_ids]
            if isinstance(raw_ids, (list, tuple))
            else []
        )
        changes = payload.get("changes", {})
        state = payload.get("state", {})
        events.append(
            TraceEvent(
                step=step,
                type=str(payload.get("type", "event")),
                ids=ids,
                changes=changes if isinstance(changes, dict) else {},
                state=state if isinstance(state, dict) else {},
                explanation=str(payload.get("explanation", "")),
            )
        )
    return events


def _parse_result(text: str | None) -> dict[str, Any] | None:
    if text is None:
        return None
    try:
        payload = json.loads(text)
    except json.JSONDecodeError:
        return None
    return payload if isinstance(payload, dict) else None


class TraceRunner:
    async def trace(
        self,
        code: str,
        function_name: str,
        args: Sequence[Any],
        *,
        event_limit: int = DEFAULT_TRACE_EVENT_LIMIT,
        timeout_s: float = 8.0,
    ) -> TraceResult:
        if event_limit < 1 or event_limit > MAX_TRACE_EVENT_LIMIT:
            raise ValueError(
                f"event_limit must be between 1 and {MAX_TRACE_EVENT_LIMIT}"
            )
        if len(code.encode("utf-8")) > MAX_CODE_BYTES:
            raise ValueError("solution code exceeds 64 KiB")
        started = time.perf_counter()
        files = {
            "solution.py": code,
            "trace_input.json": json.dumps(
                {
                    "function_name": function_name,
                    "args": list(args),
                    "event_limit": event_limit,
                }
            ),
            "trace_harness.py": TRACE_HARNESS_SOURCE,
        }
        async with runner_slot():
            outcome = await run_isolated(
                files,
                "trace_harness.py",
                ["trace_events.jsonl", "trace_result.json"],
                timeout_s=timeout_s,
            )
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        events = _parse_events(outcome.files.get("trace_events.jsonl", ""))
        result_payload = _parse_result(outcome.files.get("trace_result.json"))
        timed_out = outcome.timed_out or outcome.returncode in (
            -signal.SIGKILL,
            -signal.SIGXCPU,
        )
        if timed_out:
            status: TraceStatus = "timeout"
        elif result_payload is not None:
            status = "ok" if result_payload.get("status") == "ok" else "error"
        else:
            status = "error"
        if result_payload is not None:
            truncated = bool(result_payload.get("truncated", False))
        else:
            truncated = len(events) >= event_limit
        duration_ms = elapsed_ms
        result: Any = None
        error_type: str | None = None
        error_message: str | None = None
        traceback_text: str | None = None
        memory_kb: int | None = None
        if result_payload is not None:
            raw_memory = result_payload.get("memory_kb")
            if isinstance(raw_memory, int) and not isinstance(raw_memory, bool):
                memory_kb = raw_memory
            raw_duration = result_payload.get("duration_ms")
            if isinstance(raw_duration, int) and not isinstance(raw_duration, bool):
                duration_ms = raw_duration
            if status == "ok":
                result = result_payload.get("result")
            else:
                raw_type = result_payload.get("error_type")
                raw_message = result_payload.get("error_message")
                error_type = str(raw_type) if raw_type is not None else None
                error_message = str(raw_message) if raw_message is not None else None
                raw_traceback = result_payload.get("traceback")
                traceback_text = (
                    str(raw_traceback) if raw_traceback is not None else None
                )
        elif not timed_out:
            error_type = "Error"
            error_message = "The trace harness exited without producing a result."
        return TraceResult(
            status=status,
            events=events,
            truncated=truncated,
            result=result,
            error_type=error_type,
            error_message=error_message,
            duration_ms=duration_ms,
            memory_kb=memory_kb,
            traceback=traceback_text,
        )
