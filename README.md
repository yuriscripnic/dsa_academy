# DSA Academy

A local, single-user training platform for Senior/Staff algorithmic interviews.
It is explicitly **not** a LeetCode clone: the core loop is guided discovery,
progressive hints, active recall, and a Socratic tutor layered over a
deterministic, authored curriculum.

- Product specification: [`docs/product-spec.md`](docs/product-spec.md)
- Design: [`docs/superpowers/specs/2026-12-09-dsa-academy-design.md`](docs/superpowers/specs/2026-12-09-dsa-academy-design.md)
- Implementation plan: [`docs/superpowers/plans/2026-12-09-dsa-academy-mvp.md`](docs/superpowers/plans/2026-12-09-dsa-academy-mvp.md)

## What is included

- Six pattern branches: Arrays & Hash Maps, Two Pointers, Sliding Window,
  Binary Search, Stack & Monotonic Stack, and Dynamic Programming.
- 38 original problems with statements, constraints, four progressive hints,
  visible and hidden tests, validated reference solutions, and starter code.
- A pattern quiz whose clickable options contrast wrong, brute-force, and
  interview-level approaches, with an explanation after each answer.
- Python workspace with CodeMirror, document-wide identifier completion,
  attribute completion for common built-in types, visible-test runs, full
  submissions, per-case results, runtime measurement, and mistake
  classification.
- XP, levels, current/longest streak, per-pattern mastery, and a dashboard.
- Optional streaming Socratic mentor with hint-level guardrails, pattern
  context, quick prompts, and a post-submission debrief.
- Interview practice: a timed, pattern-hidden problem with a conversational
  interviewer, hint lockout, and a written report.
- Reopening a problem restores the code from your last run or submission.
- Everything except the mentor and conversational interviewer works offline;
  the interview report falls back to run facts.

## Direction and priorities

This is primarily a **personal self-study tool**; a production release is not
decided. Current priorities, in order:

1. **Content expansion** — delivered 2026-12-10: six patterns and 38 problems.
2. **Pattern multiple-choice trainer** — delivered 2026-12-10 as the Quiz page.
3. **Mentoring** — grow the optional tutor into an ongoing mentoring
   experience.
4. **Interview simulation** — timed, no-hint practice with follow-ups,
   complexity discussion, and a written report.

Not current priorities: multi-user/auth, adaptive difficulty, reverse-
engineering mode, analytics, and a containerized runner. The detailed
statement lives in the product specification.

## Prerequisites

- Python 3.12+
- [uv](https://docs.astral.sh/uv/)
- Node.js 20+ and npm

## Quickstart

```bash
make install
```

Run the two development servers in separate terminals:

```bash
make dev-backend    # API at http://127.0.0.1:8000
make dev-frontend   # UI at http://localhost:5173
```

Open <http://localhost:5173>. API documentation is at
<http://127.0.0.1:8000/docs>.

### Packaged local mode

```bash
make build
make dev-backend
```

Open <http://127.0.0.1:8000>; the backend serves the built SPA.

## LLM configuration

The mentor and interviewer use an OpenAI-compatible endpoint. The default is
OpenCode Go with `deepseek-v4.1-flash`:

```bash
export OPENCODE_API_KEY=...            # or DSA_OPENAI_API_KEY
export DSA_TUTOR_PROVIDER=openai       # the default
export DSA_OPENAI_BASE_URL=https://opencode.ai/inference/go/openai/v1
export DSA_OPENAI_MODEL=deepseek-v4.1-flash
```

Any OpenAI-compatible endpoint works. Remote URLs require an API key; local
URLs (`localhost`, `127.0.0.1`, private IPs, `.local`) work without one.
Set `DSA_TUTOR_PROVIDER=none` to disable all LLM features. Anthropic remains
available with `DSA_TUTOR_PROVIDER=anthropic` and `ANTHROPIC_API_KEY`;
`DSA_TUTOR_MODEL` overrides the Anthropic model.

When a provider is enabled, mentor chat sends the problem statement, pattern
notes, revealed hints, your code, attempt summaries, and recent chat messages.
The interviewer sends the problem, your code, attempt summaries, and the
transcript. Hidden test details and the reference solution are never sent.
Nothing goes to the provider unless you open the mentor or finish an
interview.

Without a provider, the mentor reports itself as disabled and the interview
report uses run facts only.

## Security and privacy

- The app is for **one local user**. Bind it to `127.0.0.1`; there is no auth.
  Do not expose it to a network or the internet.
- Submissions run in a separate `python -I` subprocess with CPU, memory, file,
  and wall-clock limits. This contains accidents (infinite loops, crashes,
  runaway output), **not** malicious code: the subprocess runs as your user with
  your filesystem and network access. A container is the right choice if you
  ever execute untrusted submissions.
- Hidden test inputs, expected values, and actual values are never returned to
  the client or included in mentor or interview context.
- API keys come from the environment and are never stored in the database.

## Commands

```bash
make install          # uv sync + npm install
make dev-backend      # FastAPI with reload
make dev-frontend     # Vite dev server
make build            # production frontend build
make test             # backend + frontend tests
make validate-content # run every reference solution through the real runner
make check            # ruff, mypy, pytest, oxlint, tsc, vitest
```

Backend commands run from `backend/` using `uv sync`; the Makefile calls the
project virtualenv directly. A single test looks like:

```bash
cd backend && .venv/bin/pytest tests/test_runner.py::test_timeout_kills_and_keeps_partial_results -q
cd frontend && npm run test -- src/components/HintLadder.test.tsx
```

## Content authoring

Problems live under `content/problems/<pattern>/<slug>/` and are the source of
truth. Each problem directory contains:

```text
meta.yaml       # signature, pattern, difficulty, complexity, tags
statement.md    # original description, constraints, ordering guarantees
hints.yaml      # levels 1-4: directional, pattern, algorithm, pseudocode
tests.yaml      # >=2 visible and >=4 hidden cases; optional check_args_after
reference.py    # validated reference solution (level 5 reveal)
starter.py      # initial editor content
```

Pattern metadata lives in `content/patterns/*.yaml`. Content is validated at
startup; run `make validate-content` after editing to execute every reference
through the production runner.

Test arguments and expected values must be JSON-serializable. For in-place
problems, use `check_args_after` with `compare: prefix_using_result` and compare
the first `return_value` elements of the mutated argument.

## Project layout

```text
backend/app/       FastAPI app, content registry, runner, tutor, services
backend/tests/     pytest suite
content/           authored patterns and problems
frontend/src/      React SPA, components, hooks, API client
data/              local SQLite database (gitignored)
docs/              product spec, design, plan
```

State is stored in `data/dsa-academy.db` by default; override with
`DSA_DB_PATH`. Delete the file to reset progress.
