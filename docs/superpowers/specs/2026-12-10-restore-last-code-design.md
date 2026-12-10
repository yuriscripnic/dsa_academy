# Restore Last Submitted Code — Design

**Date:** 2026-12-10
**Status:** Proposed
**Scope:** Small change

## Intent

Submitted and run code is stored in `attempts.code`, but the app never shows it
again: `frontend/src/pages/Problem.tsx:36-49` always loads `starter_code`, and
no endpoint returns past attempts' code. A user who returns to a problem sees
the starter template and cannot find the code they wrote. Reopening a problem
should restore the code from the user's last attempt.

## Goals

- Opening a problem initializes the editor with the code from the most recent
  attempt (run or submit) for that problem, when one exists.
- The workspace states where the code came from: mode, result, and local time.
- A "Use starter code" action returns the editor to the starter template
  without deleting history.
- Read-only behavior: loading a problem still has no side effects.

## Non-goals

- Autosaving drafts while typing.
- A submission-history screen or version comparison.
- Restoring code from a different problem or across devices.
- Changing XP, hints, mastery, or tutor context.

## Constraints

- Single user, local only; no auth.
- Hidden tests and their inputs/values stay server-side; the user's own code is
  not hidden and may be returned.
- Code is capped at 64 KiB by the run endpoint.
- The problem detail GET must remain side-effect free (design call 18).
- No database migration: `attempts.code` and `created_at` already exist.

## Approaches Considered

- **A — Restore on open (chosen).** Include the latest attempt in the problem
  detail response and initialize the editor from it. Smallest change, matches
  the user's expectation of "show me my code".
- **B — Explicit restore button.** Same data, but require a click. Safer
  against overwriting the starter, but adds a step for the common case.
- **C — Submission history.** List every attempt and load code on demand.
  Useful for comparison but materially larger; out of scope.

## Design

### Backend

- Add `LastAttemptOut` to `backend/app/schemas/catalog.py`:
  `id`, `mode`, `status`, `passed`, `total`, `created_at`, `code`.
- Add `last_attempt: LastAttemptOut | None = None` to `ProblemDetailOut`.
- Add a read-only `ProgressService.latest_attempt(slug)` that selects the most
  recent `Attempt` for the slug ordered by `created_at DESC, id DESC`.
- Map it in `backend/app/api/catalog.py:get_problem`. When no attempt exists,
  `last_attempt` is `null`.

### Frontend

- Extend `ProblemDetail` in `frontend/src/api/types.ts` with
  `last_attempt: LastAttempt | null`.
- In `Problem.tsx`, initialize the editor with `last_attempt.code` when it is
  non-empty; otherwise `starter_code`.
- When restored, show a small notice above the editor, e.g.
  `Restored your last submission · passed 7/7 · 03:32`, with a
  **Use starter code** button. Label it "last run" when `mode === "run"`.
- The existing `initialized` guard continues to prevent a background refetch
  (after a hint reveal or run) from overwriting the editor.
- The notice is dismissed when the user runs/submits or resets to starter code.

### Edge Cases

- No attempts — starter code, no notice.
- Empty or whitespace-only stored code — starter code, no notice.
- New attempt while the page is open — the editor is not clobbered.
- Problem removed from content — detail still 404s as today.

## Tests

- Backend (`backend/tests/test_api_catalog.py`):
  - detail returns `last_attempt: null` before any attempt;
  - after a run, detail returns the stored code, mode, status, and score;
  - a later submit supersedes an earlier run as "latest";
  - reading the detail still creates no progress rows.
- Frontend (`frontend/src/pages/Problem.test.tsx`, with `CodeEditor` mocked):
  - initializes from `last_attempt.code` and shows the notice;
  - falls back to starter code when there is no attempt;
  - "Use starter code" restores the starter template.

## Verification

`make check`, `make build`, then manually reopen Can Construct Ransom Note and
confirm the submitted code and notice appear.

## Calls Made

- Restore the latest attempt of any mode, not submits only (the last code the
  user worked on).
- Empty stored code falls back to the starter template.
- No autosave and no history screen in this change.
