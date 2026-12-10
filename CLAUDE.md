# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project state

The vertical-slice MVP of **DSA Academy** is complete on `main` (developed on `feat/vertical-slice`). It is a local, single-user, gamified DSA trainer — explicitly not a LeetCode clone, and primarily a personal self-study tool; a production release is undecided. The original product brief lives at `docs/product-spec.md`; the approved MVP design and plan are:

- `docs/superpowers/specs/2026-12-09-dsa-academy-design.md`
- `docs/superpowers/plans/2026-12-09-dsa-academy-mvp.md`

Read the relevant section of the design before changing behavior it defines. Recent feature work has its own design and plan under the same directories: restoring the last submitted code, the 2026-12-10 content expansion, and the pattern quiz.

As of 2026-12-10 the curriculum has five patterns and 32 problems, the app has a Quiz page, and the editor completes document-wide identifiers plus attributes for common built-in types.

## Product direction and priorities

Authoritative statement: `docs/product-spec.md` §1a (2026-12-10). Priorities, in order:

1. **Content expansion** — delivered 2026-12-10: five patterns, 32 problems.
2. **Pattern multiple-choice trainer** — delivered 2026-12-10 as the Quiz page; clickable options contrast wrong, brute-force, and interview-level approaches.
3. **Mentoring** — grow the tutor into an ongoing mentoring experience; explicit scope is still open.
4. **Interview simulation** — timed, no-hint practice with follow-ups, complexity discussion, and a written report.

Not current priorities: multi-user/auth, the adaptive difficulty engine, reverse-engineering mode, analytics, and a containerized runner. Interview simulation supersedes the matching non-goal in the 2026-12-09 design; that design's §20 remains the MVP gate, not the product limit. The local-only safety rules below stay in force for every new feature.

## Commands

```bash
make install          # uv sync + npm install
make dev-backend      # FastAPI on 127.0.0.1:8000
make dev-frontend     # Vite on localhost:5173
make build            # production frontend build
make test             # pytest + vitest
make validate-content # every reference solution through the production runner
make check            # ruff, mypy, pytest, oxlint, tsc, vitest
```

In this environment `uv run ...` can exit 120 silently; use the project virtualenv directly (`backend/.venv/bin/pytest`, `.venv/bin/ruff`, `.venv/bin/mypy`, `.venv/bin/uvicorn`) after `uv sync`. Frontend commands use npm. The Vite template uses **oxlint**, and TypeScript 7 rejects `baseUrl`; path aliases live in `tsconfig.app.json` with `paths` only.

Single examples:

```bash
cd backend && .venv/bin/pytest tests/test_runner.py::test_timeout_kills_and_keeps_partial_results -q
cd frontend && npm run test -- src/components/HintLadder.test.tsx
```

## Architecture

- **Backend**: `backend/app/`. `create_app()` in `main.py` runs a lifespan that initializes SQLite, loads and validates `content/`, and stores settings, the `ContentRegistry`, the engine, and the tutor provider on `app.state`. Routers live in `app/api/`; Pydantic response models in `app/schemas/`.
- **Content**: `content/patterns/*.yaml`, `content/problems/<pattern>/<slug>/`, and `content/quizzes/<pattern>.yaml`. Loader and validation are in `app/content/registry.py`; schema models are in `schema.py`. Content is the source of truth and is validated at startup.
- **Runner**: `app/services/runner.py` + `harness_source.py`. Each submission runs in a temp dir as `python -I` with POSIX limits and a wall timeout; the harness writes JSONL results per case so partial results survive a kill. `app/services/grading.py` maps content to cases and redacts hidden details.
- **Domain rules**: pure functions in `app/core/` (XP/levels, streaks, hint attribution, mastery). `app/services/progress.py` owns persistence, XP awards, mastery, mistakes, profile, dashboard, and pattern summaries.
- **LLM**: `app/services/tutor.py` builds a bounded mentor context and streams events; `tutor_providers.py` has the default `OpenAICompatibleProvider` (`deepseek-v4.1-flash` on OpenCode Go), the Anthropic provider, and a disabled provider; `tutor_prompts.py` holds the guardrails. Remote OpenAI-compatible endpoints require a key; keyless operation is allowed only for loopback, private, or `.local` URLs. The Anthropic default model string is exactly `claude-opus-5-5`.
- **Interview**: `app/services/interview.py` selects a random problem by difficulty, hides the pattern, streams the interviewer chat and report, and persists sessions. `app/api/interview.py` exposes `/api/interview/sessions`; tables are `interview_sessions` and `interview_messages`.
- **Frontend**: `frontend/src/`. Pages are Dashboard, Patterns, Problem, Quiz, and Interview; hooks in `hooks/queries.ts` use TanStack Query; the mentor and interview streams share `lib/sse.ts` and live in `hooks/useTutorStream.ts` and `hooks/useInterviewStream.ts`. CodeMirror and react-markdown are bundled. Python completion lives in `components/pythonCompletion.ts`; it merges the language package's scope and built-in sources with CodeMirror's document-word source and adds heuristic attribute completion after a dot.

## Domain rules to preserve

- Hints reveal strictly in order 1→5. Level 5 returns `reference.py` and makes the problem ineligible for independent mastery.
- XP is awarded only on the first passing `submit`. The multiplier uses the highest hint level revealed **since the previous passing submit** (all hints for the first pass). Later hints never change a past award.
- Mastery is best-solve-ever: a passing submit with attributed hint level 0 is mastered; later hints do not demote; an independent re-solve upgrades a hinted solve and awards no extra XP.
- Hidden test inputs, expected values, and actual values never leave the server — not in run responses, not in mentor or interview context.
- Streaks count any local day with an attempt. Manual mistake classifications upsert by `attempt_id`.
- Every problem has exactly four hints, at least two visible and four hidden cases, and a reference that passes every case through the real runner.
- Quiz content lives in `content/quizzes/<pattern>.yaml`. Each question has exactly one `wrong`, one `brute`, and one `interview` option, and is graded in the browser; quiz answers award no XP and write no database rows.
- Interview sessions omit the pattern, tags, complexity, hints, and reference until finished. In-session attempts are those with `created_at >= started_at`. The report verdict is parsed from its first `Verdict:` line. Interview submissions count as normal attempts. There is no server-side hint lockout; the UI never offers hints.

## Local-only safety

- Single user, bind `127.0.0.1`, no auth. Never expose the app to a network.
- The subprocess runner contains accidents, not malicious code: it shares the user, filesystem, and network. Use a container if untrusted submissions are ever introduced.
- Secrets come from the environment (or the Anthropic CLI profile) and must never be written to the database, logs, or repository.
- Do not add Docker as an MVP dependency; keep the `CodeRunner` interface for a future containerized runner.
- Problem content must be original or properly attributed; never claim official LeetCode status.

## Repository layout

```text
backend/app/       FastAPI app, content, core rules, services, schemas
backend/tests/     pytest suite (runner, content, domain, API, tutor)
content/           patterns, 32 problems, and the pattern quiz
frontend/src/      React SPA, components, hooks, API client
data/              local SQLite database (gitignored)
docs/              product spec, design, plan
```
