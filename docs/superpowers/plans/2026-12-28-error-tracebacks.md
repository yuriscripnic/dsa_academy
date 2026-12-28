# Error Stack Traces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Return sanitized Python tracebacks for load-time and runtime failures across Problem, Interview, Playground, and trace flows, and display them in the UI.

**Architecture:** Each isolated harness formats the caught exception's traceback, filters frames to `solution.py`, strips the temp directory path, and caps length. Schemas carry an optional `traceback` field. Grading redacts it for hidden cases. The React UI renders it in `ResultsPanel` and `TracePanel`.

**Tech Stack:** Python 3.12/FastAPI/Pydantic/pytest; React/TypeScript/Vitest in the frontend.

**Spec:** `docs/superpowers/specs/2026-12-28-error-tracebacks-design.md`

## Global Constraints

- Hidden test inputs, expected values, actual values, hidden error messages, and hidden tracebacks never leave the server.
- Tracebacks filter to `solution.py` frames plus the final exception line, strip temp-dir paths, and are capped at 8000 chars with suffix `\n... (traceback truncated)`.
- Use the backend virtualenv directly (`backend/.venv/bin/pytest`, `.venv/bin/ruff`, `.venv/bin/mypy`); `uv run` can exit 120.
- Frontend commands use `npm`.
- No new dependencies.

## Review Focus

- Hidden case with an exception containing a secret value or input must return `traceback: null` and `error_message: null`.
- SyntaxError at load/compile time has no `solution.py` stack frame; traceback must still show the file/line and `SyntaxError`.
- Trace harness failures expose `traceback` through POST `/trace` response `error.traceback`.
- Deep recursion must not exceed the 8000-char cap or crash formatting.
- Existing frontend fixtures without `traceback` keep compiling and rendering.

---

### Task 1: Backend harness, runner, grading, schema, trace plumbing

**Files:**
- Modify: `backend/app/services/harness_source.py`
- Modify: `backend/app/services/runner.py`
- Modify: `backend/app/services/grading.py`
- Modify: `backend/app/schemas/run.py`
- Modify: `backend/app/services/playground_traces.py`
- Modify: `backend/app/api/playground.py`
- Test: `backend/tests/test_runner.py`, `backend/tests/test_api_run.py`, `backend/tests/test_playground_traces.py`, `backend/tests/test_api_playground.py`

**Interfaces:**
- `CaseResult.traceback: str | None = None` (after `actual`)
- `TraceResult.traceback: str | None = None` (after `memory_kb`)
- `CaseOut.traceback: str | None = None`
- `RunErrorOut.traceback: str | None = None`
- Harness JSON payloads use key `"traceback"`.

- [ ] **Step 1: Write failing backend tests**

In `test_runner.py`:
```python
@pytest.mark.asyncio
async def test_runtime_error_includes_sanitized_traceback():
    code = "def f(x):\n    return 10 / x\n"
    result = await SubprocessRunner().run(
        code, [CaseSpec("zero", [0], None, True)]
    )
    tb = result.cases[0].traceback
    assert tb is not None
    assert "ZeroDivisionError" in tb
    assert 'File "solution.py", line 2' in tb
    assert "harness.py" not in tb
    assert "/tmp/" not in tb


@pytest.mark.asyncio
async def test_syntax_error_fatal_includes_traceback():
    result = await SubprocessRunner().run(
        "def f(:\n    return 1\n", [CaseSpec("x", [], 1, True)]
    )
    assert result.status == "error"
    assert result.fatal is not None
    tb = result.fatal["traceback"]
    assert "SyntaxError" in tb
    assert "solution.py" in tb
    assert "harness.py" not in tb
    assert "/tmp/" not in tb
```

In `test_api_run.py`:
- Extend `test_hidden_error_message_is_redacted` to pass a traceback as the 9th
  `CaseResult` argument and assert `redacted.traceback is None`.
- Add a test posting submit with `def pair_sum_indices(nums, target):\n    raise ValueError("boom")\n`, asserting at least one visible case has `traceback` containing `solution.py` and every hidden case has `traceback is None`.

In `test_playground_traces.py`:
```python
@pytest.mark.asyncio
async def test_error_traceback_filtered_to_solution():
    result = await TraceRunner().trace(
        "def fail():\n    raise ValueError('boom')\n", "fail", []
    )
    assert result.traceback is not None
    assert "ValueError" in result.traceback
    assert "solution.py" in result.traceback
    assert "trace_harness" not in result.traceback
```

In `test_api_playground.py`, extend existing run redaction assertions so hidden
cases have `case.get("traceback") is None` and visible cases have a non-null
`traceback`; add an assertion on an existing failed trace test (or a new one)
that `body["error"]["traceback"]` contains `solution.py`.

- [ ] **Step 2: Run tests and confirm failure**

Run: `cd backend && .venv/bin/pytest tests/test_runner.py tests/test_api_run.py tests/test_playground_traces.py tests/test_api_playground.py -q`
Expected: new tests fail (missing `traceback`).

- [ ] **Step 3: Implement backend changes**

In both harnesses add a `format_traceback(exc)` helper:
```python
MAX_TRACEBACK_CHARS = 8000

def format_traceback(exc):
    try:
        te = traceback.TracebackException.from_exception(exc)
        def filter_chain(item):
            frames = [
                frame for frame in item.stack
                if os.path.basename(frame.filename) == "solution.py"
            ]
            item.stack = traceback.StackSummary.from_list(frames)
            if item.__cause__ is not None:
                filter_chain(item.__cause__)
            if item.__context__ is not None:
                filter_chain(item.__context__)
        filter_chain(te)
        text = "".join(te.format()).replace(HERE + os.sep, "").replace(HERE, "")
    except Exception:
        text = f"{type(exc).__name__}: {exc}"
    if len(text) > MAX_TRACEBACK_CHARS:
        text = text[:MAX_TRACEBACK_CHARS] + "\n... (traceback truncated)"
    return text
```
(Import `traceback` in the trace harness if missing.) Store `"traceback"` in
per-case and fatal payloads for the regular harness; in the error payload for the
trace harness.

In `runner.py`, `CaseResult` gains `traceback: str | None = None` at the end;
`_parse_results` sets `traceback` as `str | None`.

In `playground_traces.py`, `TraceResult` gains `traceback: str | None = None`
after `memory_kb`; `trace()` parses `result_payload.get("traceback")`.

In `grading.py`, `redact_for_client` adds
`traceback=result.traceback if result.visible else None`; `run_error` sets
`traceback` from `result.fatal.get("traceback")` coerced to `str | None`.

In `schemas/run.py`, add `traceback: str | None = None` to `CaseOut` and
`RunErrorOut`.

In `api/playground.py`, trace endpoint `RunErrorOut` includes
`traceback=result.traceback`.

- [ ] **Step 4: Run backend tests**

Run: `cd backend && .venv/bin/pytest tests/test_runner.py tests/test_api_run.py tests/test_playground_traces.py tests/test_api_playground.py -q`
Expected: all pass.

- [ ] **Step 5: Lint and type-check backend**

Run: `cd backend && .venv/bin/ruff check app tests && .venv/bin/mypy app`
Expected: no errors.

---

### Task 2: Frontend types, ResultsPanel, TracePanel

**Files:**
- Modify: `frontend/src/api/types.ts`
- Modify: `frontend/src/components/ResultsPanel.tsx`
- Modify: `frontend/src/components/playground/TracePanel.tsx`
- Test: `frontend/src/components/ResultsPanel.test.tsx`, `frontend/src/components/playground/PlaygroundWorkspace.test.tsx`

**Interfaces:**
- `CaseResult.traceback?: string | null`
- `RunError.traceback?: string | null`

- [ ] **Step 1: Write failing frontend tests**

In `ResultsPanel.test.tsx`:
- Extend the first test fixtures with `traceback` on both visible and hidden cases; assert the visible case shows its traceback and the hidden case does not render its traceback text.
- Extend the runner error test with `traceback: 'File "solution.py", line 2'`; assert `screen.getByTestId("error-traceback")` has that text.

In `PlaygroundWorkspace.test.tsx`:
- Add a test where the trace POST resolves `{ ...TRACE_RESPONSE, status: "error", result: null, events: [], error: { type: "ValueError", message: "boom", traceback: 'File "solution.py", line 2\\nValueError: boom' } }`; click Trace; assert the error and traceback text are shown.

- [ ] **Step 2: Run frontend tests and confirm failure**

Run: `cd frontend && npm run test -- src/components/ResultsPanel.test.tsx src/components/playground/PlaygroundWorkspace.test.tsx`
Expected: new assertions fail.

- [ ] **Step 3: Implement UI**

Add `traceback?: string | null` to `CaseResult` and `RunError` in `types.ts`.

In `ResultsPanel.tsx`, inside the error box after the message:
```tsx
{error.traceback ? (
  <pre
    data-testid="error-traceback"
    className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-muted"
  >
    {error.traceback}
  </pre>
) : null}
```
Inside the visible case detail after the error line:
```tsx
{testCase.traceback ? (
  <pre
    data-testid={`case-traceback-${testCase.name}`}
    className="max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-muted"
  >
    {testCase.traceback}
  </pre>
) : null}
```
In `TracePanel.tsx`, replace the error `<p>` with a block rendering the failed
trace line and, when `response.error?.traceback`, a
`<pre data-testid="trace-traceback" ...>` with the same styling.

- [ ] **Step 4: Run frontend tests, lint, typecheck**

Run: `cd frontend && npm run test -- src/components/ResultsPanel.test.tsx src/components/playground/PlaygroundWorkspace.test.tsx`
Then run the project's lint and typecheck scripts from `package.json` (e.g. `npm run lint`, `npm run build` or `npx tsc -b`). Expected: pass.

---

### Task 3: Documentation and full verification

- [ ] **Step 1: Update `CLAUDE.md` minimally** to state tracebacks are redacted for hidden cases alongside hidden error messages.
- [ ] **Step 2: Run full checks**

Run: `make check`
Expected: pass.

- [ ] **Step 3: Commit and push**

Commit with message `feat: show sanitized error tracebacks for load-time and runtime failures` and push the current branch.
