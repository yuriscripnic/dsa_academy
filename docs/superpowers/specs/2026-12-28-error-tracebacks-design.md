# Error Stack Traces for Load-Time and Runtime Failures — Design

Date: 2026-12-28
Source request: show the error stack trace in compilation and run time.

## Intent

Students currently see only `ErrorType: message` for failing submissions, with no
line numbers or call stack. Show the Python traceback for both load-time errors
(syntax errors and exceptions raised while importing the solution, called
"compilation" in the request) and per-case runtime errors, across Problem,
Interview, Playground run/submit, and Playground trace.

## Goals

- Capture and return tracebacks for module-load fatal errors and per-case exceptions.
- Sanitize each traceback to the student's `solution.py` frames plus the final
  exception line, strip the temporary directory path, and cap length.
- Return tracebacks only for visible cases. Hidden cases keep today's redaction.
- Display tracebacks in `ResultsPanel` (fatal error box and failing visible cases)
  and in `TracePanel` for failed traces.

## Non-goals

- No new compilation step or language support.
- No local-variable capture or custom source snippets beyond Python's standard
  traceback formatting.
- No tracebacks in mentor/tutor prompts, comparison results, or status metadata.
- No changes to grading, XP, mastery, streaks, or dashboard behavior.

## Constraints

- Hidden test inputs, expected values, actual values, hidden error messages, and
  now hidden tracebacks never leave the server. Existing hidden `error_type`
  behavior is unchanged.
- Submissions stay in the isolated `python -I` runner with existing limits.
- No new dependencies.

## Approaches

1. **Parse subprocess stderr and return it.** Rejected: contains harness frames,
   temporary paths, output from multiple cases, and can be cut by the 16 KiB
   output cap.
2. **Capture and sanitize inside each harness (chosen).** The harness already
   catches load-time and per-case exceptions. Formatting the traceback there keeps
   attribution per case, removes harness internals, and bounds the payload.
3. **Reconstruct line numbers on the client.** Rejected: no traceback data crosses
   the boundary today, and parsing Python errors in the browser is fragile.

## Design

### Harness capture

Both `HARNESS_SOURCE` in `app/services/harness_source.py` and
`TRACE_HARNESS_SOURCE` in `app/services/playground_traces.py` gain a helper that:

- uses `traceback.TracebackException.from_exception(exc)`, recursively filters
  each exception chain's stack to frames whose basename is `solution.py`, and
  formats with `TracebackException.format()`;
- removes the temporary directory prefix (`HERE`) so paths read `solution.py`;
- caps the text at 8000 characters, appending `\n... (traceback truncated)`.

The regular harness writes `"traceback"` into each failing visible/hidden case
payload (redaction happens server-side) and into the fatal payload. The trace
harness writes `"traceback"` into its error result payload.

### Backend plumbing

- `CaseResult.traceback: str | None = None` (appended after `actual`), parsed from
  JSONL in `SubprocessRunner._parse_results`.
- `TraceResult.traceback: str | None = None` (appended after `memory_kb`), parsed
  in `TraceRunner.trace`.
- `CaseOut.traceback: str | None = None` and
  `RunErrorOut.traceback: str | None = None` in `app/schemas/run.py`.
- `redact_for_client` includes `traceback` only when `result.visible`;
  `run_error` copies `traceback` from the fatal payload.
- Playground trace endpoint copies `result.traceback` into its `RunErrorOut`.

### Frontend

- `CaseResult` and `RunError` types gain optional `traceback?: string | null`.
- `ResultsPanel` renders `error.traceback` inside the error box and
  `case.traceback` inside the visible case details as a scrollable, wrapped,
  monospace `<pre>`. Hidden cases never render it.
- `TracePanel` renders `response.error.traceback` under the `Trace failed` line.

## What is left to the builder

Exact helper names, test cases, and step order are in
`docs/superpowers/plans/2026-12-28-error-tracebacks.md`.
