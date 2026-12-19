# Algorithm Playground — Design

**Date:** 2026-12-19
**Status:** Proposed for approval
**Owner:** the student (single user)
**Guidance:** `CLAUDE-algorithm-playground.md`
**Scope of the first implementation plan:** Milestones 1 and 2 — the Playground
foundation and the first Route Planner stages (graph representation, BFS, DFS)
with deterministic tracing and basic graph visualization. Milestones 3–6 are
specified here at the design level and will get their own plans.

## 1. Intent and why

Algorithm Playground is the next priority in DSA Academy. The existing app is a
problem-workspace trainer: 38 problems, a quiz, a persistent Socratic mentor,
and interview simulation. It tests whether an implementation passes hidden
cases; it does not let the student *see* an algorithm work, reshape its input,
or compare two approaches on the same graph.

Playground adds a project-based laboratory. The student builds a real small
system — starting with a **Route Planner** — stage by stage. Each stage is a
focused implementation (graph representation, BFS, DFS, later Dijkstra and A*)
inside a working project context. The student edits Python code, runs
deterministic tests, traces execution step by step, changes graph scenarios,
and gets progressive hints from the existing tutor provider. Deterministic
execution and recorded traces determine behavior; the LLM only assists.

The first delivery (Milestones 1–2) gives the student a usable Playground:
browse the project catalog, open Route Planner, read the overview, navigate its
stages, implement graph representation, BFS, and DFS, pass visible and hidden
tests, observe a deterministically traced graph visualization with step
controls, experiment with predefined scenarios and custom JSON inputs, resume
progress after restarting the app — and none of it alters existing problem XP,
mastery, streaks, or attempts.

## 2. Goals, non-goals, anti-goals

### Goals

- A dedicated Playground area inside the existing SPA: catalog, project
  overview, stage navigation, and an experiment workspace with editor,
  results, hints, and visualization.
- Content-driven projects and stages under `content/playground/`, validated at
  startup and by `make validate-content`, addable without app code changes.
- Reuse the existing subprocess runner, grading/redaction, `ContentRegistry`
  patterns, CodeMirror editor and Python completion, `HintLadder`, `RunControls`,
  `ResultsPanel`, TanStack Query, and the eventual tutor provider.
- Deterministic tracing: student code calls an explicit `emit_event` helper;
  a dedicated isolated harness records JSON trace events with step numbers and
  limits. No LLM produces visualization states.
- A reusable graph visualization: SVG rendering driven by trace state
  (`visited`, `frontier`, `current`, `edge`) with playback controls.
- Separate Playground progress persisted in new SQLite tables: projects
  started, stages completed, independent completions, hints used, reference
  views, trace/run attempts.

### Non-goals (first plan)

- Milestone 3: weighted edges, Dijkstra, priority-queue visualization, path
  reconstruction, algorithm comparison runs.
- Milestone 4: Playground tutor chat integration (prompt, endpoint,
  persistence).
- Milestone 5: Search Engine and Task Scheduler projects.
- Milestone 6: additional visualization types (arrays/pointers, trees, heaps,
  DP tables, backtracking trees) and benchmarking UI.
- A graph layout library, a new charting/visualization dependency, or a new
  LLM provider.
- XP, levels, mastery, streaks, mistake classification, or dashboard changes
  for Playground activity.

### Anti-goals

- Decorative animation that does not explain an algorithm step.
- Automatically writing the algorithm for the student or revealing a complete
  implementation before the hint ladder reaches level 5.
- Sending hidden test inputs, expected values, or actual values to the client
  or to any LLM.
- A second runner, a second editor, a second tutor provider, or a parallel
  application.
- Modifying existing Problem/Interview/Quiz behavior or tables to fit
  Playground.

## 3. Constraints

- Local, single user, bound to `127.0.0.1`, no auth.
- Student code runs only through the existing isolated subprocess model
  (`python -I`, POSIX CPU/memory/file limits, wall timeout, temp dir). This
  contains accidents, not malicious code and is not a security sandbox.
- Code size cap stays 64 KiB; execution timeout stays `settings.runner_timeout_s`.
- Backend: Python 3.12+, FastAPI, async SQLAlchemy, SQLite (`create_all` — no
  Alembic; new tables only). Frontend: React + TypeScript, Vite, Tailwind,
  TanStack Query, CodeMirror 6, custom SVG. No new dependencies.
- `make check` (ruff, mypy, pytest, oxlint, tsc, vitest) is the gate; existing
  tests must pass unchanged in behavior.
- Content is original; no official LeetCode claims.

## 4. Approaches considered

### 4.1 Content loading

- **A. Extend `ContentBundle` / `load_content`.** One loader, one registry.
  Cost: every problem fixture and content validation test now needs playground
  data, and the problem schema grows unrelated validation rules.
- **B. Separate `app/playground/` loader and registry (chosen).** Reuses the
  existing Pydantic building blocks (`Hint`, `ParameterSpec`, `TestCase`,
  `Difficulty`) and follows the same directory-per-item YAML conventions.
  Playground content is validated independently and stored on
  `app.state.playground`. A missing or broken Playground fails startup with a
  clear `PlaygroundContentError`.

### 4.2 Trace capture

- **A. Reference-only traces.** Run a hidden reference that emits events.
  Simple, but the student never observes *their* implementation, which is the
  central learning loop.
- **B. Automatic AST/bytecode instrumentation.** No student effort, but fragile
  with arbitrary Python, recursion, and comprehensions, and hard to explain.
- **C. Explicit instrumentation via `playground_support.emit_event`
  (chosen).** The stage starter template and reference import
  `from playground_support import emit_event`. The trace harness pre-registers a
  collecting `playground_support` module before loading `solution.py`; the
  normal test harness pre-registers a no-op module so normal runs and
  `make validate-content` work with the same reference files. Events are
  deterministic, extensible, and the student sees exactly what is recorded.

### 4.3 Persistence

- **A. Reuse `attempts`, `problem_progress`, and `hint_reveals`.** No new tables,
  but Playground work would silently affect mastery, XP, streaks, and mistake
  classification — violating the domain rules.
- **B. Separate `playground_*` tables (chosen).** Progress, attempts, and hint
  reveals are isolated. Existing tables and services are untouched.

### 4.4 UI flow

- **A. One long Playground page with tabs.** Fewer routes, but the catalog,
  project overview, and editor/visualization compete for one screen.
- **B. Three routes (chosen):** `/playground` (catalog), `/playground/:project`
  (project overview + stages), `/playground/:project/stages/:stage`
  (experiment workspace). Matches the Interview page pattern, gives the
  workspace room for a side-by-side editor and visualization, and makes resume
  links direct.

### 4.5 Visualization rendering

- **A. A graph layout/visualization library.** Nicer layouts, but adds a
  dependency and an escape hatch from the reusable trace model.
- **B. Custom SVG driven by trace events (chosen).** Deterministic circular
  layout for small graphs, status colors from the current event's `state`,
  playback controls, fully testable in jsdom. The renderer dispatches on
  `visualization.type` so later types can be added without changing the trace
  pipeline.

### 4.6 Completion semantics

- **A. Completing a stage on any run with passing visible tests.** Fast, but
  hidden cases and redaction become decorative.
- **B. Mirror problem semantics (chosen).** `run` executes visible tests only;
  `submit` executes all tests and completes the stage only when every case
  passes. Hidden cases never reveal inputs, expected values, actual values, or
  error messages. Tracing is an observation experiment and never completes a
  stage.

## 5. Architecture

### 5.1 Backend

```text
content/playground/<project>/
        project.yaml, overview.md, stages/<stage>/...
             │  load_playground() at startup
             ▼
app/playground/{schema,loader}.py  ──►  app.state.playground (PlaygroundRegistry)
                                             │
       app/api/playground.py ◄── app/services/playground.py ──► app/db (3 new tables)
             │                          │
             │                          ├─► app/services/runner.py (SubprocessRunner)
             │                          └─► app/services/playground_traces.py (TraceRunner)
             ▼
   app/schemas/playground.py        app/services/grading.py (case specs, redaction, run error)
```

New modules:

- `backend/app/playground/schema.py` — Pydantic content models.
- `backend/app/playground/loader.py` — `PlaygroundContentError`,
  `load_playground(root: Path) -> PlaygroundBundle`, `PlaygroundRegistry`
  (`projects()`, `project(slug)`, `stage(project_slug, stage_slug)`).
- `backend/app/services/playground.py` — catalog, progress, hints, run/trace
  orchestration, scenario/input validation, visualization payload derivation.
- `backend/app/services/playground_traces.py` — `TraceEvent`, `TraceResult`,
  `TraceRunner`, the trace harness source, JSON-safe coercion, trace limits.
- `backend/app/api/playground.py` — routes under `/api/playground`.
- `backend/app/schemas/playground.py` — request/response models.
- `backend/app/db/models.py` — `PlaygroundStageProgress`, `PlaygroundAttempt`,
  `PlaygroundHintReveal`.
- `backend/app/config.py` — `playground_trace_limit: int = 500` (1–2000).

Changes to existing backend modules (all additive):

- `runner.py`: extract `run_isolated(files, entry, output_files, timeout_s)` —
  the shared temp-dir/POSIX-limit/env/timeout/kill logic. `SubprocessRunner`
  and `TraceRunner` both use it; subprocess limits stay in one place.
- `harness_source.py`: register a no-op `playground_support` module in
  `sys.modules` before loading `solution.py`, so stages that import `emit_event`
  run through the normal test harness and `make validate-content`.
- `grading.py`: `case_specs_for(function_name, tests, visible_only)`,
  `stage_case_specs(stage, visible_only)`, and `run_error(result)` moved from
  the problems router. `redact_for_client` is reused as-is.
- `content/validate.py`: also validate every Playground stage reference through
  the production runner.
- `deps.py` / `main.py`: build and expose the `PlaygroundRegistry`; include the
  Playground router.

### 5.2 Frontend

- `frontend/src/pages/Playground.tsx` — route switch: catalog, project view,
  workspace.
- `frontend/src/components/playground/`:
  - `PlaygroundCatalog.tsx` — project cards grouped by domain with progress.
  - `PlaygroundProjectView.tsx` — overview, objectives, prerequisites, stage
    list, resume action.
  - `PlaygroundWorkspace.tsx` — stage header/prev-next, brief, hints, editor,
    run/submit/reset, results, and the trace panel when supported.
  - `StageBrief.tsx` — objective, statement, constraints, exploration
    questions, completion criteria.
  - `TracePanel.tsx` — scenario picker, custom JSON input, Trace action, status,
    graph + playback.
  - `GraphVisualizer.tsx` — reusable SVG graph renderer for a trace event.
  - `TracePlayer.tsx` — play/pause, prev/next, reset, speed, timeline, step
    explanation, truncation notice.
- `frontend/src/hooks/playground.ts` — TanStack Query hooks.
- `frontend/src/api/types.ts` — Playground and trace types.
- `frontend/src/components/ResultsPanel.tsx` — make the mistake picker
  optional (`onClassify` optional) so Playground can reuse the results card
  without recording problem mistakes.
- `App.tsx` routes and an `AppShell` "Playground" nav link.

## 6. Content model

```text
content/playground/
  route-planner/
    project.yaml
    overview.md
    stages/
      graph-representation/
        stage.yaml, statement.md, hints.yaml, tests.yaml, starter.py, reference.py
      bfs/
        stage.yaml, statement.md, hints.yaml, tests.yaml, scenarios.yaml,
        starter.py, reference.py
      dfs/
        stage.yaml, statement.md, hints.yaml, tests.yaml, scenarios.yaml,
        starter.py, reference.py
```

### 6.1 `project.yaml`

```yaml
slug: route-planner
title: Route Planner
domain: Graphs and Pathfinding
short_description: Build the graph engine behind a route-planning application.
difficulty: intermediate
estimated_minutes: 90
objectives: [...]
related_patterns: [Graph traversal, BFS, DFS]
algorithms: [Adjacency list, Breadth-first search, Depth-first search]
prerequisites: [Python dictionaries and lists, Big-O basics]
order: 1
stages: [graph-representation, bfs, dfs]
```

Rules: `slug` equals the directory name; `stages` is non-empty, equals the
stage directories in order; each stage's `order` equals its 1-based position;
`overview.md` is non-empty Markdown.

### 6.2 `stage.yaml`

```yaml
slug: bfs
title: Breadth-First Search
order: 2
objective: Visit every reachable location in increasing distance from the start.
constraints:
  - Treat graph as an adjacency dictionary mapping a node to its neighbors.
  - Explore neighbors in the order listed in the adjacency list.
  - Return [] when start is missing from the graph.
exploration_questions: [...]
completion_criteria:
  - All visible and hidden tests pass on Submit.
  - Returned order visits each reachable node exactly once.
function_name: bfs
parameters:
  - {name: graph, type: "dict[str, list[str]]"}
  - {name: start, type: str}
return_type: list[str]
time_complexity: O(V + E)
space_complexity: O(V)
visualization: graph
```

`visualization` is `null` (no visualization) or `graph` in M1–M2. The loader
rejects unknown values.

### 6.3 Other files

- `statement.md` — original problem description, expected behavior, and
  examples matching the visible tests.
- `hints.yaml` — exactly levels 1–4 (`hints: [{level, text}, ...]`). Level 5 is
  the reference file, revealed only through the explicit reference action.
- `tests.yaml` — the existing `TestCase` shape (`name`, `args`, `expected`,
  `visible`, optional `check_args_after`). A Playground stage requires at least
  **2 visible** and **2 hidden** cases (stage granularity is smaller than a
  problem; hidden redaction is still exercised).
- `scenarios.yaml` — optional; required when `visualization: graph`:

  ```yaml
  scenarios:
    - id: city-center
      title: City center
      description: A small connected street network.
      args: [{A: [B, C], B: [A, D], C: [A, D], D: [B, C]}, A]
  ```

  Scenario IDs are unique per stage; `args` must be a JSON array matching the
  stage's parameter arity.
- `starter.py` / `reference.py` — self-contained Python; both may import
  `from playground_support import emit_event`. `reference.py` must pass every
  test through the production runner.

### 6.4 Validation (`load_playground`)

Startup validation raises `PlaygroundContentError` for: missing directory;
unreadable/invalid YAML; missing required files; slug/directory mismatch;
unknown or non-identifier `function_name`; `order` not matching stage position;
stage directory not listed or listed stage missing; hint levels not exactly
1,2,3,4; fewer than 2 visible or fewer than 2 hidden cases; test or scenario
arity mismatch; non-JSON-serializable args/expected/check values or scenario
args; duplicate scenario IDs; missing scenarios for graph visualization;
unknown visualization type; empty starter/reference/statement/overview.

## 7. Initial Route Planner scope (Milestone 2)

Three stages, all under project `route-planner`:

| Stage | Function | Behavior | Visualization |
|---|---|---|---|
| `graph-representation` | `build_adjacency(connections: list[list[str]]) -> dict[str, list[str]]` | Undirected roads. Every endpoint appears as a key with a **sorted, distinct** neighbor list. Self-loops do not create edges; duplicate roads once. Empty input → `{}`. | none |
| `bfs` | `bfs(graph: dict[str, list[str]], start: str) -> list[str]` | Return nodes in breadth-first visit order starting at `start`, exploring each adjacency list in its listed order. Only the reachable component. Missing start → `[]`. | graph |
| `dfs` | `dfs(graph: dict[str, list[str]], start: str) -> list[str]` | Return nodes in depth-first **preorder** from `start`, visiting each neighbor in adjacency-list order. Recursive or iterative is acceptable; both produce the same order. Missing start → `[]`. | graph |

Content details in the implementation plan specify exact visible/hidden cases
and scenarios. Stage hints follow the 4-level ladder (direction, pattern,
algorithm, pseudocode); the reference is level 5.

Experimentation in M2: select a predefined scenario, or edit a custom JSON
array of the stage's arguments (validated server-side), then Trace. Weighted
edges, Dijkstra, priority queues, path reconstruction, comparison runs, and A*
are Milestone 3.

## 8. API contracts

All responses are JSON. Unknown project/stage → 404.

| Method | Path | Response |
|---|---|---|
| GET | `/api/playground/projects` | `list[PlaygroundProjectSummaryOut]` |
| GET | `/api/playground/projects/{project}` | `PlaygroundProjectDetailOut` |
| GET | `/api/playground/projects/{project}/stages/{stage}` | `PlaygroundStageDetailOut` |
| POST | `/api/playground/projects/{project}/stages/{stage}/hints/{level}` | `HintOut` (`{level, text}`) |
| POST | `/api/playground/projects/{project}/stages/{stage}/run` | `PlaygroundRunResponse` |
| POST | `/api/playground/projects/{project}/stages/{stage}/trace` | `PlaygroundTraceResponse` |

### 8.1 Catalog and detail

`PlaygroundProjectSummaryOut`: `slug`, `title`, `domain`,
`short_description`, `difficulty`, `estimated_minutes`, `related_patterns`,
`algorithms`, `stages_total`, `stages_completed`, `started`, `completed`,
`resume_stage_slug` (first incomplete stage in order, or `null` when complete).

`PlaygroundProjectDetailOut`: summary fields plus `objectives`,
`prerequisites`, `overview` (Markdown), and `stages: [{slug, title, order,
progress}]`.

`PlaygroundStageProgressOut`: `completed`, `completed_at`,
`independent_completed`, `max_hint_level`, `reference_revealed`.

`PlaygroundStageDetailOut`: `project_slug`, `project_title`, `slug`, `title`,
`order`, `objective`, `statement`, `constraints`,
`exploration_questions`, `completion_criteria`, `function_name`,
`parameters`, `return_type`, `time_complexity`, `space_complexity`,
`visualization` (`"graph" | null`), `starter_code`, `examples` (visible
cases), `hints` (revealed levels 1–4 only), `reference_revealed`,
`reference_code` (only when revealed), `progress`, `last_code`,
`scenarios: [{id, title, description, args}]`, `prev_stage_slug`,
`next_stage_slug`.

### 8.2 Hints

`POST .../hints/{level}` mirrors existing problem rules: level 1–5; levels
already revealed return their text idempotently; a level beyond
`max_hint_level + 1` → 409; other invalid levels → 422; level 5 returns
`reference.py` text and records `max_hint_level = 5`.

### 8.3 Run

Request: `{code: str, mode: "run" | "submit"}`.
Response: `{status, cases, summary, error, progress}` where `cases`/`summary`/
`error` reuse the existing run schemas and `redact_for_client` redaction
(`run` → visible cases only; `submit` → all cases, hidden values redacted).
Code > 64 KiB → 413.

### 8.4 Trace

Request: `{code: str, scenario_id?: str | null, args?: list | null,
event_limit?: int | null}`.

- `scenario_id` and `args` are mutually exclusive (422).
- `scenario_id` must exist on the stage (404).
- `args` must have the stage's arity (422), serialize to ≤ 16 KiB (422), and,
  for graph visualization, describe at most 64 nodes (422).
- With neither, the first visible test's arguments are used. Hidden tests are
  never used as a trace input.
- `event_limit` defaults to `settings.playground_trace_limit` (500); the API
  accepts 1–2000.

Response: `{status: "ok" | "error" | "timeout", result, error, events,
truncated, event_limit, visualization, progress}`.
`events` is a list of `{step, type, ids, changes, state, explanation}`.
`visualization` is `null` when the stage has no visualization, otherwise
`{type: "graph", graph: {nodes: [str], edges: [[str, str]]}}`, derived
server-side from the resolved trace input (adjacency dict keys and neighbors,
or connection endpoints; nodes sorted; undirected edges deduplicated and
sorted). `error` uses `{type, message}` for status `error`.

### 8.5 Error summary

404 unknown project/stage/scenario; 409 out-of-order hint; 413 code too large;
422 invalid hint level, invalid custom input, or both `scenario_id` and `args`.

## 9. Trace and visualization model

### 9.1 Emit API

`starter.py` and `reference.py` import:

```python
from playground_support import emit_event
```

`emit_event(event_type, *, ids=None, changes=None, state=None,
explanation="")`

- `event_type`: short string (`enqueue`, `dequeue`, `edge_examined`,
  `node_visited`, `complete`, ...). The pipeline does not restrict names, so
  new algorithms can use their own vocabulary.
- `ids`: list of relevant node/element IDs.
- `changes`: dict of values changed by this step.
- `state`: snapshot of the algorithm state the visualization renders.
- `explanation`: short human sentence for the current step.

The harness assigns sequential `step` numbers from 1, coerces values to
JSON-safe forms (iterables → lists, other objects → bounded strings), bounds
each event's fields, and stops recording after `event_limit`, setting
`truncated`. Events are appended to a JSONL file and flushed so a timeout or
crash still returns the events recorded so far.

### 9.2 Graph state contract

The graph renderer reads these keys from each event's `state` (all optional;
missing or malformed values are tolerated):

- `visited`: list of node IDs already visited;
- `frontier`: list of node IDs waiting in the queue/stack;
- `current`: node ID currently being processed, or `null`;
- `edge`: `[u, v]` edge currently examined, or `null` (fallback: when event
  type is `edge_examined` and `ids` has two entries).

Status priority: `current` → `frontier` → `visited` → unvisited. Starter and
reference templates emit these keys consistently. `TracePlayer` shows the
event type, `explanation`, and the state snapshot per step.

### 9.3 Trace execution

`TraceRunner.trace(code, function_name, args, *, event_limit=500,
timeout_s=8.0)` runs a dedicated trace harness under the same isolation as
`SubprocessRunner` (shared `run_isolated`): a temp directory, `python -I`,
POSIX limits, env scrubbing, wall timeout, process-group kill. The harness
pre-registers `playground_support` with the collecting `emit_event`, loads
`solution.py`, calls the declared function with `*args`, writes
`trace_events.jsonl`, and writes `trace_result.json` (`status`, `result` or
error type/message, `duration_ms`). `TraceResult.status` is `ok`, `error`, or
`timeout`. A solution that never calls `emit_event` returns `ok` with an empty
event list; the UI explains how to emit events.

### 9.4 Extensibility

A new visualization type adds a `visualization` enum value, content payload,
server-side payload derivation, and a frontend renderer selected by
`visualization.type`. Trace events and playback do not change.

## 10. Persistence and progress rules

New tables (created by `create_all`):

```text
playground_stage_progress
  id                  int PK
  project_slug        str indexed
  stage_slug          str
  max_hint_level      int default 0        # 0–5; 5 = reference revealed
  completed_at        datetime | null
  independent_completed bool default false
  last_pass_at        datetime | null
  last_code           text | null
  last_attempt_at     datetime | null
  updated_at          datetime
  unique (project_slug, stage_slug)

playground_attempts
  id              int PK
  project_slug    str indexed
  stage_slug      str
  kind            str     # run | submit | trace
  status          str
  passed          int
  total           int
  hint_level      int     # max_hint_level at attempt time
  duration_ms     int
  trace_events    int default 0
  created_at      datetime

playground_hint_reveals
  id            int PK
  project_slug  str indexed
  stage_slug    str
  level         int
  created_at    datetime
```

Rules:

- A `submit` whose status is `passed` marks the stage complete (`completed_at`
  set once, preserved on later passes).
- Independent completion uses the existing attribution rule: the highest hint
  level revealed **since the previous passing submit** (all hints before the
  first pass), via `app.core.mastery.attributed_hint_level`. A passing submit
  with attributed level 0 sets `independent_completed = true`. It is
  best-solve-ever: a later pass never demotes it, and a later independent pass
  upgrades a hinted completion. Reference reveal (level 5) counts as a hint.
- `run` and `trace` never complete a stage or change `independent_completed`;
  they record attempts and update `last_code` / `last_attempt_at`.
- Project progress: `started` when any stage progress row exists; `completed`
  when every stage in the project is complete; `resume_stage_slug` is the
  first incomplete stage in order (or `null` when all complete).
- Playground activity writes **no** `Attempt`, `ProblemProgress`, `XpEvent`,
  `HintReveal`, `Mistake`, or out-of-band streak state. No XP is awarded.
- Progress persists in SQLite across restarts.

## 11. UI workflow

```text
/playground — Playground
  Graphs and Pathfinding
  ┌──────────────────────────────────────────────┐
  │ Route Planner            intermediate · 90m  │
  │ Build the graph engine behind a route planner│
  │ Adjacency list · BFS · DFS                   │
  │ [░░░] 0/3 stages      Open project →         │
  └──────────────────────────────────────────────┘

/playground/route-planner — Project overview
  ← Playground
  Route Planner
  [overview Markdown] [objectives] [prerequisites]
  Stages
  1 Graph Representation   Not started   Open →
  2 Breadth-First Search   Not started   Open →
  3 Depth-First Search     Not started   Open →
  [Resume: start stage 1 →]

/playground/route-planner/stages/bfs — Experiment workspace
  ← Route Planner   Breadth-First Search   [← prev] [next →]
  ┌───────────────┬───────────────────────────┬────────────────────┐
  │ Brief         │ CodeMirror editor         │ Trace              │
  │ objective     │ [Run visible] [Submit]    │ Scenario [City ▾]  │
  │ statement     │ [Reset template]          │ □ Custom JSON      │
  │ constraints   │ Results (pass/fail cases) │ [Trace]            │
  │ questions     │                           │ ┌ graph SVG ─────┐ │
  │ Hints 1–4     │                           │ │ ● A  ○ B ...   │ │
  │ [Reference]   │                           │ └────────────────┘ │
  │               │                           │ [◀] [▶ Play] [▶]   │
  │               │                           │ speed 1x · 3 / 12  │
  │               │                           │ "Visited B"       │
  │               │                           │ timeline ...      │
  └───────────────┴───────────────────────────┴────────────────────┘
```

- Route `/playground` lists projects grouped by domain with progress and a
  resume/open link. `/playground/:project` shows overview, objectives,
  prerequisites, stage statuses, and a Resume action. The workspace route shows
  stage navigation, the brief, reused `HintLadder`, reused `CodeEditor` and
  `RunControls`, reused `ResultsPanel` without the mistake picker, and the
  trace panel.
- Editor code initializes from `last_code` when present, otherwise
  `starter_code`. "Reset template" restores `starter_code` and clears results
  and trace playback. Run/Submit/Trace persist `last_code`.
- Trace panel appears only when `visualization` is non-null. It offers
  predefined scenarios or custom JSON arguments, calls Trace, renders the graph
  and playback with step/explanation/timeline/speed/truncation, and explains
  how to emit events when a trace has none.
- Layout: at `lg` a brief column beside the workspace; at `xl` the editor and
  visualization sit side by side; narrower widths stack them. Styling uses the
  existing ink/panel/parchment/gold/emerald/rose tokens and components.

## 12. Reuse and compatibility

Reused directly: `SubprocessRunner` isolation, `CaseSpec`/`RunResult`/
`redact_for_client`, content `Hint`/`ParameterSpec`/`TestCase`, CodeMirror
`CodeEditor` + `pythonCompletion`, `HintLadder`, `RunControls`, `ResultsPanel`
(with optional mistake picker), TanStack Query client, FastAPI/SSE patterns,
existing design tokens/components.

Compatibility:

- Existing tables, endpoints, XP/mastery/hint/streak/mistake/quiz/interview
  rules are unchanged.
- The no-op `playground_support` registration in the normal harness does not
  alter existing solutions or results.
- Extracting `run_isolated` preserves `SubprocessRunner` behavior (all runner
  tests stay green).
- Existing problem content and counts are untouched; `make validate-content`
  additionally checks Playground references.

## 13. Later milestones (outline, separate plans)

- **Milestone 3 — weighted graphs and comparison.** Edge weights in scenarios
  and custom inputs, Dijkstra (`heapq`) with priority-queue trace state, path
  reconstruction, Dijkstra vs BFS/A* experiments, and a comparison workflow
  that runs approaches on identical reproducible datasets, reporting
  theoretical complexity separately from measured time, operation/event counts,
  and memory where practical. No single benchmark is presented as universally
  faster.
- **Milestone 4 — Playground tutor.** Reuse `TutorProvider` and SSE streaming
  via a new `/api/playground/projects/{project}/stages/{stage}/chat` endpoint
  and `playground_tutor_messages` table. The prompt includes project, stage,
  objectives, student code, visible test outcomes, revealed hints, attempt
  summary, and current scenario — never hidden tests or the reference unless
  level 5 was revealed. Progressive hints 1–4 and explicit reference request
  follow the same ladder; the model is not authoritative for correctness.
- **Milestone 5 — Search Engine and Task Scheduler projects.** Same content and
  workspace infrastructure; new index/trie/priority-queue visualization types.
- **Milestone 6 — visualization expansion.** Reusable array/pointer, tree,
  heap, stack/queue, DP table, and backtracking tree renderers; comparison
  reports; trace sampling/summaries for large inputs.
- **Later:** separate Playground achievements; never existing XP.

## 14. Testing and acceptance

- Content: loader validation errors; seed catalog and references; reference
  validation through the production runner (`make validate-content`).
- Trace: step ordering, JSON coercion, truncation, exceptions with partial
  events, timeout with partial events, isolation/limits unchanged.
- Service/API: catalog/resume, hint ladder and reference reveal, run visible vs
  submit-all, hidden redaction, independent-completion attribution, trace
  scenario/default/custom inputs and errors, visualization derivation, event
  limit, persistence across instances, and proof that existing attempts, XP,
  profile, and dashboard stay untouched.
- Frontend: catalog/project navigation and resume, editor/run/submit/reset,
  hint ladder, trace scenario and custom input, graph state rendering, playback
  controls and speed, truncation/empty-trace states, prev/next stage.
- Existing `make check` and `make validate-content` pass.

Milestones 1–2 satisfy acceptance criteria 1–5, 10–12 at Route Planner scope
(browse/open, stage navigation, edit/execute, deterministic tests, meaningful
visualization, different inputs, resume, existing features intact, checks
pass). Criteria 7–9 (comparison, progressive Playground hints via tutor,
tutor context) arrive in Milestones 3–4.

## 15. Calls made in this design

1. **Separate `app/playground/` content loader and `PlaygroundRegistry`**, built
   from the existing content Pydantic primitives.
2. **Explicit tracing through `playground_support.emit_event`**; normal harness
   registers a no-op module, trace harness registers the collector.
3. **Separate `playground_*` tables**; no XP, mastery, streak, or problem
   attempt changes.
4. **First delivery is Milestones 1–2**: catalog, navigation, progress, and
   Route Planner with graph representation, BFS, DFS, scenarios, and basic
   graph SVG visualization.
5. **Completion requires a passing Submit**; Run is visible-only; Trace never
   completes.
6. **Independent completion mirrors best-solve-ever hint attribution.**
7. **Trace input caps:** 64 KiB code, 16 KiB custom args, 64 graph nodes,
   1–2000 events (default 500).
8. **Graph visualization is a custom deterministic circular-layout SVG** with
   state derived from trace event `state`.
9. **`ResultsPanel` mistake picker becomes optional** rather than duplicating
   the results component.

## 16. Decisions left to the builder

- Exact wording of statements, hints, objectives, overview, and starter
  comments (within the behaviors and cases fixed by the plan).
- Exact trace event names emitted by the reference beyond the documented
  graph state keys.
- Minor tailwind spacing/visual polish within existing tokens.
- Whether to show a brief "restored your last code" notice (optional; the code
  itself must be restored).

