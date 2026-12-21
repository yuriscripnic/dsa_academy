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
- Algorithm Playground (Milestones 1–9): a project catalog with six projects
  and 24 stages — **Route Planner** (`graph-representation`, `bfs`, `dfs`,
  `weighted-graph`, `dijkstra`, `shortest-path`, `a-star`), **Search Engine**
  (`linear-search`, `build-index`, `autocomplete`, `top-k`), **Task
  Scheduler** (`task-queue`, `cycle-detection`, `schedule`), **Telemetry Lab**
  (`balanced-stream`, `next-greater-signal`, `window-maximum`, `moving-sum`),
  **Budget Planner** (`grid-routes`, `pack-budget`, `ladder-cost`), and
  **Puzzle Solver** (`subset-claims`, `permute-schedules`, `queen-guards`).
  Each stage has its own editor, visible and hidden tests, and a four-level
  hint ladder plus reference. Stages with a visualization support predefined
  scenarios, custom JSON inputs, and deterministic trace playback on graph,
  tree, heap, list, stack, queue, DP-table, or backtracking views. Six stages
  compare content-authored approaches on the same dataset, reporting theory
  separately from measured duration, events, visited work, and memory. Every
  stage offers an optional streaming stage coach whose history persists and
  reloads, and the catalog shows a persisted progress summary. Playground
  progress and stage-coach messages persist separately and never affect
  problem XP, mastery, streaks, or attempts.
- Everything except the mentor, conversational interviewer, and Playground
  stage coach works offline; the interview report falls back to run facts and
  the stage coach shows an unavailable state from configuration when no
  provider is configured.

## Direction and priorities

This is primarily a **personal self-study tool**; a production release is not
decided. Current priorities, in order:

1. **Content expansion** — delivered 2026-12-10: six patterns and 38 problems.
2. **Pattern multiple-choice trainer** — delivered 2026-12-10 as the Quiz page.
3. **Algorithm Playground** — Milestones 1–9 delivered 2026-12-19: catalog,
   six projects (24 stages), deterministic traces, eight visualization types
   (graph/tree/heap/list/stack/queue/dp_table/backtracking), six comparison
   stages with measured work and memory metrics, persisted stage-coach
   history, and a catalog progress summary.
4. **Mentoring** — grow the optional tutor into an ongoing mentoring
   experience.
5. **Interview simulation** — timed, no-hint practice with follow-ups,
   complexity discussion, and a written report.

Not current priorities: multi-user/auth, adaptive difficulty, reverse-
engineering mode, analytics, and a containerized runner. The detailed
statement lives in the product specification; the Playground design is
[`docs/superpowers/specs/2026-12-19-algorithm-playground-design.md`](docs/superpowers/specs/2026-12-19-algorithm-playground-design.md)
with the advanced addendum
[`docs/superpowers/specs/2026-12-19-algorithm-playground-advanced-design.md`](docs/superpowers/specs/2026-12-19-algorithm-playground-advanced-design.md)
and the plans at
[`docs/superpowers/plans/2026-12-19-algorithm-playground-m1-m2.md`](docs/superpowers/plans/2026-12-19-algorithm-playground-m1-m2.md),
[`docs/superpowers/plans/2026-12-19-algorithm-playground-m3-m6.md`](docs/superpowers/plans/2026-12-19-algorithm-playground-m3-m6.md),
and
[`docs/superpowers/plans/2026-12-19-algorithm-playground-advanced.md`](docs/superpowers/plans/2026-12-19-algorithm-playground-advanced.md).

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
make dev-backend    # API bound to 0.0.0.0:8000 (local + trusted LAN)
make dev-frontend   # UI bound to 0.0.0.0:5173 (local + trusted LAN)
```

Open <http://localhost:5173> or `http://<lan-ip>:5173` from another device on
the same trusted network. API documentation is at <http://127.0.0.1:8000/docs>.

### Packaged local mode

```bash
make build
make dev-backend
```

Open <http://127.0.0.1:8000>; the backend serves the built SPA.

## LLM configuration

The mentor, interviewer, and Playground stage coach use an OpenAI-compatible
endpoint. The default is OpenCode Go with `deepseek-v4.1-flash`:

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
transcript. The Playground stage coach sends the project and stage context
(objective, statement, constraints, entry point and complexities), revealed
hints, your code, recent stage attempts, the current scenario, and recent stage
chat messages. Hidden test details, hidden expected values, and the reference
solution are never sent (the Playground reference is included only after hint
level 5 has been revealed). Nothing goes to the provider unless you open the
mentor, chat with a Playground stage coach, or finish an interview.

Without a provider, the mentor reports itself as disabled, the Playground stage
coach shows an unavailable state from `/api/config` (chat still returns 503
and persists nothing), and the interview report uses run facts only. Saved
stage-coach history is still available from
`GET /api/playground/projects/{project}/stages/{stage}/messages` while the
provider is disabled, even though the panel shows the unavailable state.

## Security and privacy

- The app is for **one user** on a trusted local network; there is no auth.
  Dev servers bind `0.0.0.0` so devices on the same LAN can reach the UI.
  Do not expose it to the public internet.
- Submissions run in a separate `python -I` subprocess with CPU, memory, file,
  and wall-clock limits. This contains accidents (infinite loops, crashes,
  runaway output), **not** malicious code: the subprocess runs as your user with
  your filesystem and network access. A container is the right choice if you
  ever execute untrusted submissions.
- Hidden test inputs, expected values, and actual values are never returned to
  the client or included in mentor, interview, or Playground stage-coach
  context. The same redaction applies to Playground runs, traces, and
  comparisons.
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
- Six projects and 24 stages:
  - **Route Planner** (Graphs and Pathfinding): **Graph Representation**
    (`graph-representation`), **Breadth-First Search** (`bfs`),
    **Depth-First Search** (`dfs`), **Weighted Graph** (`weighted-graph`),
    **Dijkstra** (`dijkstra`), **Shortest Path** (`shortest-path`), and
    **A* Search** (`a-star`).
  - **Search Engine** (Search and Retrieval): **Linear Search**
    (`linear-search`), **Inverted Index** (`build-index`), **Autocomplete**
    (`autocomplete`), and **Top-K** (`top-k`).
  - **Task Scheduler** (Scheduling and Optimization): **Task Queue**
    (`task-queue`), **Cycle Detection** (`cycle-detection`), and **Schedule**
    (`schedule`).
  - **Telemetry Lab** (Data Processing and Streaming): **Balanced Stream**
    (`balanced-stream`), **Next Greater Signal** (`next-greater-signal`),
    **Window Maximum** (`window-maximum`), and **Moving Sum** (`moving-sum`).
  - **Budget Planner** (Dynamic Programming): **Grid Routes** (`grid-routes`),
    **Pack Budget** (`pack-budget`), and **Ladder Cost** (`ladder-cost`).
  - **Puzzle Solver** (Search and Retrieval): **Subset Claims**
    (`subset-claims`), **Permute Schedules** (`permute-schedules`), and
    **Queen Guards** (`queen-guards`).
- In a stage workspace, **Run visible tests** executes visible cases, **Submit**
  runs all cases and completes the stage only when every case passes; hidden
  case inputs, expected values, actual values, and error messages never leave
  the server. Hints reveal strictly 1→5, where 5 is the reference solution.
- Stages with a visualization have a Trace panel: pick a predefined scenario
  or enter a custom JSON array of arguments, run Trace, and step/play through
  the recorded events with speed control and a timeline. Supported
  visualization types are `graph` (edge weights plus distance labels,
  priority-queue strip, and path highlighting), `tree` (trie-style nodes and
  edges), `heap` (array as a binary tree plus slots), `list` (array items
  with pointer/index), `stack` (column rendered top-first), `queue` (row
  rendered front-left), `dp_table` (table with current and dependency cells),
  and `backtracking` (decision tree with the active path, pruned nodes, and
  solutions found). `heap`, `stack`, `queue`, and `dp_table` render from each
  event's `state` with no static payload; `backtracking` reuses the `tree`
  payload derivation. The canvas dispatches on the stage's declared type and
  falls back to "No visualization for this step" for unknown or missing
  payloads.
- Stages with authored comparisons (`dijkstra`, `a-star`, `linear-search`,
  `autocomplete`, `top-k`, and `schedule`) show a **Compare** panel: choose
  two distinct approaches, a stage scenario as the identical dataset, and the
  number of measured runs, then compare. Each approach's theory column
  (authored time/space complexity) is shown separately from the measured
  columns: median end-to-end subprocess duration, median trace event count,
  median visited count, and median memory in KB. Each approach gets one
  unmeasured warm-up run plus `runs` measured runs (1–10, default 5). Visited
  count is derived per run from trace state (maximum `state.visited` length,
  else maximum `state.matches` length, else distinct event `ids`); memory is
  the trace subprocess's peak RSS (`ru_maxrss`, whole harness, Linux KiB),
  recorded internally as `TraceResult.memory_kb` in `trace_result.json` and
  surfaced to clients as the comparison's `median_memory_kb` (it is not a
  trace API field). Both are observations, not measurements of the algorithm's
  allocation or universal claims. Approaches in a pair return identical
  results on every scenario by design; the delivered `dijkstra` vs `bfs-hops`
  pair is the pinned exception (weighted distances vs BFS hop counts). The
  panel always shows the fixed note: "Measured times are end-to-end subprocess
  times on this dataset; treat them as observations, not proof. Theoretical
  complexity is separate. No approach is universally faster." Approach source
  code is never returned to the client.

- Every stage has a **Stage coach** panel (optional streaming chat using the
  configured tutor provider; when config disables the tutor, the panel shows an
  unavailable state from `/api/config`, while persisted history remains
  available from `GET /api/playground/projects/{project}/stages/{stage}/messages`).
  Its context includes project/stage metadata,
  revealed hints only, your code, recent attempts, the current scenario, and
  recent stage messages — never hidden tests or hidden expected values, and
  the reference solution only after hint level 5 was revealed. Guardrails: no
  complete or pasteable implementation below hint level 5, never reveal beyond
  the highest revealed hint, one question at a time, and the coach is not
  authoritative about correctness. Messages persist per project and stage,
  reload when you reopen the stage, and are cleared with the panel's Clear
  button.
- Playground progress (completed stages, independent completions, hint levels,
  last code, run/trace/compare attempts) lives in its own `playground_*`
  tables; stage-coach messages live in `playground_tutor_messages`. The catalog
  shows a progress summary (stages, experiments, comparisons, hints,
  references viewed, attempts, and per-project rows) read from those
  `playground_*` tables only. Playground activity awards no XP and never
  changes problem mastery, streaks, or attempts.

Shipped comparison pairs:

| Stage | Approaches | Results |
|---|---|---|
| `route-planner/dijkstra` | `dijkstra` vs `bfs-hops` | different by design (weighted distances vs hop counts) |
| `route-planner/a-star` | `astar` vs `dijkstra-goal` | identical path; different expansion counts |
| `search-engine/linear-search` | `linear-scan` vs `inverted-index` | identical |
| `search-engine/autocomplete` | `trie` vs `sorted-scan` | identical |
| `search-engine/top-k` | `heap-select` vs `full-sort` | identical |
| `task-scheduler/schedule` | `heap-kahn` vs `sorted-kahn` | identical |

### Playground API

All routes are under `/api/playground`. Unknown project, stage, scenario, or
approach → 404; invalid input → 422.

| Method | Path | Purpose |
|---|---|---|
| GET | `/progress` | Playground progress summary aggregated from `playground_*` tables |
| GET | `/projects` | Project catalog with progress |
| GET | `/projects/{project}` | Project overview and stage list |
| GET | `/projects/{project}/stages/{stage}` | Stage detail, examples, hints, scenarios, comparisons |
| POST | `/projects/{project}/stages/{stage}/hints/{level}` | Reveal hint 1–5 (5 = reference) |
| POST | `/projects/{project}/stages/{stage}/run` | Run visible (`mode: "run"`) or all (`mode: "submit"`) cases |
| POST | `/projects/{project}/stages/{stage}/trace` | Run a scenario or custom JSON args with trace events |
| POST | `/projects/{project}/stages/{stage}/compare` | Compare two approaches on one scenario |
| POST | `/projects/{project}/stages/{stage}/chat` | Stage coach SSE stream (`delta`/`done`/`error`) |
| GET | `/projects/{project}/stages/{stage}/messages` | Persisted stage-coach history, oldest first (served even when the provider is disabled) |
| DELETE | `/projects/{project}/stages/{stage}/messages` | Clear stage-coach history (204) |

Hidden test details are redacted from run, trace, compare, history, and coach
responses. Playground code and traces run through the same isolated subprocess
model with the same limits (code 64 KiB, custom args 16,384 characters of
compact JSON, graph inputs ≤64 nodes, trace events 1–2000 with default 500).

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
  scenarios.yaml        # required when visualization: graph (and when comparisons exist)
  comparison.yaml       # optional: >=2 approach metadata entries
  compare/<id>.py       # approach implementation for each comparison id
  starter.py            # initial editor content and commented emit_event calls
  reference.py          # must pass every case through the real runner
```

`visualization` is `null`, `graph`, `tree`, `heap`, `list`, `stack`, `queue`,
`dp_table`, or `backtracking`. Scenarios are required for `graph` stages and
for stages with comparisons. A comparison pair needs at least two unique
approaches (`id`, `title`, `time_complexity`, `space_complexity`) whose
implementation files define the stage function and return identical results on
every scenario (the delivered `dijkstra` vs `bfs-hops` pair is the pinned
exception); the loader rejects missing or orphan approach files, unknown
visualization types, duplicate comparison ids, and comparisons without
scenarios.

Run `make validate-content` after editing; it validates all problems and every
Playground stage reference and comparison approach through the production
runner and ends with
`validated 38 reference solutions and 24 playground stages`.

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

The visualization canvas dispatches on the stage's declared `visualization`
type and reads optional keys from each event's `state`; renderers tolerate
absent or malformed values and coerce them rather than crashing:

- `graph`: `visited: [id]`, `frontier: [id]`, `current: id | null`,
  `edge: [u, v] | null`, plus `dist: {id: number}`, `pq: [[dist, id], ...]` in
  heap-array order, `parent: {id: prev | null}`, and `path: [id, ...]`.
  Status priority is current → frontier → visited.
- `tree`: `tree_nodes: [[id, label], ...]`,
  `tree_edges: [[parent, child, label], ...]`, `matches: [id]`, `current: id | null`.
- `heap`: `heap: [[value, id], ...]` in array order, `popped: id | null`.
- `list`: `current: id | null`, `matches: [id]`, `index: number | null`.
- `stack`: `stack: [item, ...]` (top = last entry), `current: item | null`,
  `popped: item | null`.
- `queue`: `queue: [item, ...]` (front = first entry), `current: item | null`,
  `dequeued: item | null`.
- `dp_table`: `table: [[cell, ...], ...]` (rows of numbers or strings; 1-D
  stages emit a single row), `current: [row, col] | null`,
  `deps: [[row, col], ...]` (cells read by this step).
- `backtracking`: `tree_nodes` and `tree_edges` as `tree`, plus
  `path: [id, ...]` (current decision path), `pruned: [id, ...]` (dead ends),
  and `solutions: [label, ...]` (solutions found so far).

The canonical contract also lives in
`frontend/src/components/playground/traceState.ts`. The normal test harness
provides a no-op `emit_event`, so the same reference code runs under tests and
tracing. Tracing records at most 500 events by default
(`DSA_PLAYGROUND_TRACE_LIMIT`, max 2000); custom JSON args are capped at 16,384
characters of compact JSON, and graph/tree inputs and list items at 64. Each
trace run internally records the harness subprocess's peak RSS (`ru_maxrss`) as
`TraceResult.memory_kb` in `trace_result.json` when the platform exposes it;
this is not exposed as a trace API field and reaches clients only as a
comparison's `median_memory_kb`.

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
