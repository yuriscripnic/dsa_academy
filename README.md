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
- Algorithm Playground (Milestones 1–2): a project catalog and the Route
  Planner project with three stages — graph representation, breadth-first
  search, and depth-first search. Each stage has its own editor, visible and
  hidden tests, and a four-level hint ladder plus reference. Stages with a
  graph visualization (BFS and DFS) also provide predefined scenarios, custom
  JSON inputs, and deterministic trace playback on an SVG graph. Playground
  progress is persisted separately and never affects problem XP, mastery,
  streaks, or attempts.
- Everything except the mentor and conversational interviewer works offline;
  the interview report falls back to run facts.

## Direction and priorities

This is primarily a **personal self-study tool**; a production release is not
decided. Current priorities, in order:

1. **Content expansion** — delivered 2026-12-10: six patterns and 38 problems.
2. **Pattern multiple-choice trainer** — delivered 2026-12-10 as the Quiz page.
3. **Algorithm Playground** — Milestones 1–2 delivered 2026-12-19:
   catalog, Route Planner stages, deterministic traces, and graph
   visualization. Later milestones (weighted graphs/Dijkstra and comparisons,
   Playground tutor chat, more projects, more visualizations) are planned.
4. **Mentoring** — grow the optional tutor into an ongoing mentoring
   experience.
5. **Interview simulation** — timed, no-hint practice with follow-ups,
   complexity discussion, and a written report.

Not current priorities: multi-user/auth, adaptive difficulty, reverse-
engineering mode, analytics, and a containerized runner. The detailed
statement lives in the product specification; the Playground design is
[`docs/superpowers/specs/2026-12-19-algorithm-playground-design.md`](docs/superpowers/specs/2026-12-19-algorithm-playground-design.md)
with the Milestones 1–2 plan at
[`docs/superpowers/plans/2026-12-19-algorithm-playground-m1-m2.md`](docs/superpowers/plans/2026-12-19-algorithm-playground-m1-m2.md).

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
  the client or included in mentor or interview context. The same redaction
  applies to Playground runs and traces.
- Playground code and traces run through the same isolated subprocess model
  with the same limits.
- API keys come from the environment and are never stored in the database.

## Commands

```bash
make install          # uv sync + npm install
make dev-backend      # FastAPI with reload
make dev-frontend     # Vite dev server
make build            # production frontend build
make test             # backend + frontend tests
make validate-content # run every problem reference and playground stage through the real runner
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
through the production runner (problems and Playground stages alike).

Test arguments and expected values must be JSON-serializable. For in-place
problems, use `check_args_after` with `compare: prefix_using_result` and compare
the first `return_value` elements of the mutated argument.

## Algorithm Playground

The Playground is a project-based laboratory for building a small system stage
by stage and observing execution.

- Routes: `/playground` (project catalog grouped by domain), `/playground/:project`
  (overview, objectives, prerequisites, stages, and Resume), and
  `/playground/:project/stages/:stage` (experiment workspace).
- The first project is **Route Planner** with stages **Graph Representation**
  (`build_adjacency`), **Breadth-First Search** (`bfs`), and **Depth-First
  Search** (`dfs`).
- In a stage workspace, **Run visible tests** executes visible cases, **Submit**
  runs all cases and completes the stage only when every case passes; hidden
  case inputs, expected values, actual values, and error messages never leave
  the server. Hints reveal strictly 1→5, where 5 is the reference solution.
- Stages with `visualization: graph` (BFS and DFS) have a Trace panel: pick a
  predefined scenario or enter a custom JSON array of arguments, run Trace, and
  step/play through the recorded events on an SVG graph with speed control and
  a timeline.
- Playground progress (completed stages, independent completions, hint levels,
  last code, and run/trace attempts) lives in its own `playground_*` tables. It
  awards no XP and never changes problem mastery, streaks, or attempts.

### Authoring Playground projects

Projects live under `content/playground/<project>/`:

```text
project.yaml            # slug, metadata, objectives, ordered stages
overview.md             # Markdown project overview
stages/<stage>/
  stage.yaml            # function signature, constraints, visualization
  statement.md          # original description and examples
  hints.yaml            # levels 1-4
  tests.yaml            # >=2 visible and >=2 hidden cases
  scenarios.yaml        # required when visualization: graph
  starter.py            # initial editor content and commented emit_event calls
  reference.py          # must pass every case through the real runner
```

Run `make validate-content` after editing; it validates problems and every
Playground stage reference through the production runner.

To visualize a stage, import the helper provided by the runner:

```python
from playground_support import emit_event

emit_event(
    "node_visited",
    ids=[node],
    changes={"visited": list(visited)},
    state={"visited": list(visited), "frontier": frontier, "current": node, "edge": None},
    explanation=f"Visit {node}.",
)
```

The graph renderer reads the optional `state` keys `visited`, `frontier`,
`current`, and `edge` (status priority current → frontier → visited). The
normal test harness provides a no-op `emit_event`, so the same reference code
runs under tests and tracing. Tracing records at most 500 events by default
(`DSA_PLAYGROUND_TRACE_LIMIT`, max 2000); custom JSON args are capped at 16,384
characters of compact JSON and 64 graph nodes.

## Project layout

```text
backend/app/       FastAPI app, content registry, playground loader, runner, tutor, services
backend/tests/     pytest suite
content/           patterns, problems, quizzes, and playground projects
frontend/src/      React SPA, components, hooks, API client
data/              local SQLite database (gitignored)
docs/              product spec, designs, plans
```

State is stored in `data/dsa-academy.db` by default; override with
`DSA_DB_PATH`. Delete the file to reset progress.
