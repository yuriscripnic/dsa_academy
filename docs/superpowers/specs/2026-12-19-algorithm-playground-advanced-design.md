# Algorithm Playground — Advanced Expansion Design (M7–M9)

**Date:** 2026-12-19
**Status:** Proposed for approval
**Owner:** the student (single user)
**Guidance:** `CLAUDE-algorithm-playground.md`
**Prior design:** `docs/superpowers/specs/2026-12-19-algorithm-playground-design.md`
**Scope of the implementation plan:** Milestones 7–9 — A* with richer
comparisons and measured metrics (M7), dedicated stack/queue/DP-table/
backtracking visualizations plus three new projects (M8), and tutor history,
config-aware disabled state, and a Playground progress summary (M9). This
addendum extends, and never overrides, the 2026-12-19 Playground design; §16 of
that design still applies to anything not fixed here.

## 1. Intent and why

Milestones 1–6 delivered a working laboratory: three projects, 13 stages,
deterministic traces, four visualization types, content-authored comparison
pairs, and a streaming stage coach. Three gaps remain between that delivery
and the product brief (§4, §6, §9, §10, §11 of
`CLAUDE-algorithm-playground.md`):

1. **A\* is a named concept of the Route Planner project but has no stage**, and
   only one stage in the whole catalog (Dijkstra) can compare approaches.
   Comparisons are where trade-offs become visible, and one pair is too thin to
   teach the habit.
2. **Comparisons measure only wall time and trace events.** They never count
   *what was explored* (visited nodes, matches, expansions) or *what it cost in
   memory*, so the "operations" and "memory" columns the brief asks for are
   theory-only. A* vs Dijkstra specifically needs an expanded-node story, not a
   stopwatch story.
3. **The visualization framework stops short of the brief's list**: stacks,
   queues, dynamic-programming tables, and backtracking trees have no
   renderers, and no content exercises them. The brief also asks for progress
   tracking across projects and a tutor whose state survives a page reload —
   neither exists.

M7–M9 close all three with the established architecture: content-driven
stages, explicit `emit_event` tracing, one runner, no new dependencies, no new
tables, and zero changes to problem/quiz/interview behavior.

## 2. Goals, non-goals, anti-goals

### Goals

- An **A\* stage** (`a-star`, order 7) on Route Planner with pinned semantics,
  scenarios carrying heuristics, and a comparison pair `astar` vs
  `dijkstra-goal` that shows the same path reached with different expansion
  counts.
- **Four more comparison pairs** on existing stages (`linear-scan` vs
  `inverted-index`, `trie` vs `sorted-scan`, `heap-select` vs `full-sort`,
  `heap-kahn` vs `sorted-kahn`), always with identical results across the pair.
- **Measured metrics expansion**: peak RSS (`ru_maxrss`) recorded per trace run
  in `trace_result.json`, exposed as `TraceResult.memory_kb`; comparison
  outcomes gain `median_visited` (deterministic per-run count derived from
  trace state) and `median_memory_kb`; the ComparisonPanel shows Visited and
  Memory columns while keeping theory and measurement separated by the existing
  no-universal-claims note.
- **Four new visualization types** — `stack`, `queue`, `dp_table`,
  `backtracking` — with canonical per-event state keys, tolerant renderers, and
  `VisualizationCanvas` dispatch.
- **Three new original projects**: `telemetry-lab` (stack + queue),
  `budget-planner` (dp_table), `puzzle-solver` (backtracking), bringing the
  catalog to 6 projects / 24 stages.
- **Tutor history reload**: a GET endpoint over `playground_tutor_messages` so
  reopening a stage restores the conversation; Clear empties both server and
  panel.
- **Config-aware tutor disabled state**: the panel consults `/api/config`
  `tutor_enabled` immediately instead of waiting for a 503.
- **Playground progress summary**: `GET /api/playground/progress` aggregating
  existing `playground_*` rows (projects started/completed, stages completed,
  independent completions, experiments, comparisons, hints, reference views,
  total attempts) plus a catalog summary panel.

### Non-goals

- Wall-clock benchmarking as evidence of superiority; tests never assert
  timing order.
- A second runner, a new provider, new npm/pip dependencies, a chart library,
  or a graph-layout library.
- Any new SQLite table: M7–M9 read and aggregate existing `playground_*`
  tables only.
- Changes to problem, quiz, or interview XP/mastery/hint/streak rules; a
  Playground achievement system (still deferred).
- Adaptive difficulty, analytics, containerization.

### Anti-goals

- Renderers that decorate rather than explain a step.
- Comparison results that differ between approaches *except* where the design
  pins a legitimate difference (A* vs Dijkstra expansion counts; BFS hop
  counts, already delivered).
- Memory numbers presented as universal truths — `ru_maxrss` is a
  process-level observation on this machine, shown beside theory, never above
  it.
- Sending hidden test inputs, expected values, actual values, or unrevealed
  reference code to the client or any LLM.

## 3. Approaches considered (decisions in brief)

### 3.1 Measuring "work done" in comparisons

- **A. Count emitted events** — already shipped as `median_events`; too
  vocabulary-dependent (an indexed lookup legitimately emits fewer, richer
  events).
- **B. Instrumented counters in the harness** — a second channel alongside
  `emit_event`; more machinery for the same signal.
- **C. Derive a visited count from the trace states the approaches already emit
  (chosen).** One deterministic rule over `state.visited` → `state.matches` →
  unique `ids` (§4.3) works for every comparison stage, graph or not, with no
  new emit obligations beyond what references already produce.

### 3.2 Measuring memory

- **A. Process-tree RSS sampling in the parent** — racy and heavyweight.
- **B. `resource.getrusage(RUSAGE_SELF).ru_maxrss` inside the trace harness
  (chosen).** The harness already writes `trace_result.json`; one integer per
  run (Linux KB, peak of that subprocess) is free, deterministic enough for a
  median, and honest about what it measures (the whole harness process, not the
  algorithm's allocation alone).

### 3.3 Payload strategy for the four new visualization types

- **A. Server derives a static payload per type from the input** — needed for
  graph (node/edge set) and tree (decision tree), but a stack, queue, or DP
  table is fully described by each event's `state`; a payload would duplicate
  it.
- **B. Event-driven renderers, payload `None` (chosen for `stack`, `queue`,
  `dp_table`)** — mirrors the delivered `heap` type.
- **C. `backtracking` reuses the `tree` payload derivation (chosen).** A
  backtracking decision tree *is* a tree: `tree_visualization(events)` derives
  the `TreeView` from the last valid `tree_nodes`/`tree_edges` snapshot, and the
  renderer overlays `state.path`, `state.pruned`, and `state.solutions`.

### 3.4 A\* heuristics and safety

- **A. Require a full heuristic for every node** — one missing key would break
  every scenario's ergonomics.
- **B. Default missing heuristic entries to 0 (chosen).** Deterministic and
  safe: with `h = 0` the algorithm degrades to Dijkstra, never to an inadmissible
  search that could miss the shortest path on the pinned content.

### 3.5 Tutor history

- **A. Replay from the prompt context** — no; the context is a bounded prompt,
  not a chat log.
- **B. GET endpoint over `playground_tutor_messages` (chosen)** — same scoping
  and path conventions as `chat`/`messages` DELETE; the hook loads it on mount.
  The endpoint works regardless of provider configuration (it serves local
  data, so no 503).

### 3.6 Progress summary

- **A. Compute on the client from existing queries** — the catalog lacks
  attempt/hint granularity client-side.
- **B. One aggregation endpoint over the `playground_*` tables (chosen)** —
  counts are defined once, server-side, and tested against explicit actions.

## 4. Contracts

### 4.1 M7 — A\* stage (`route-planner/stages/a-star`, order 7)

`a_star(graph: dict[str, dict[str, int]], start: str, goal: str,
heuristic: dict[str, int]) -> list[str]` — undirected weighted graph with
positive integer weights (the Route Planner convention).

Semantics (pinned for content, tests, and both comparison approaches):

- `h(n) = heuristic.get(n, 0)`; missing entries are `0`.
- `start` or `goal` not a key of `graph` → `[]` (includes the empty graph).
- `start == goal` with the node present → `[start]`.
- `g(start) = 0`; heap entries are `(f, counter, node)` with an incrementing
  counter, so equal-`f` nodes pop FIFO; neighbors relax in adjacency-dict order;
  a node expands at most once (stale entries are skipped); relaxation happens
  only on a strictly smaller `g`.
- When `goal` is popped, the path is reconstructed from the `parent` map and
  returned **including both endpoints**; if the heap empties first, return `[]`.

Trace contract: canonical graph keys `visited`, `frontier` (nodes currently in
the heap), `current`, `edge`, plus `dist` (the `g` map), `pq` as
`[[f, node], ...]` in heap-array order, `parent` (`{node: prev | null}`), and a
final `path_completed` event whose `state.path` is the returned path.

Cases: exactly 2 visible + 6 hidden, examples matching the visible cases, hints
1–4. Two scenarios (`cross-town`, `detour-hint`), both pinned in the plan.

**Comparison pair on this stage:** `astar` (`A* (heapq)`,
`O((V + E) log V)`, `O(V)`) vs `dijkstra-goal` (`Dijkstra to goal (ignores
heuristic)`, `O((V + E) log V)`, `O(V)`). Both approach files define
`a_star(...)` with the stage signature; `dijkstra-goal` ignores the heuristic
entirely and stops when `goal` pops. On every scenario both approaches return
the **same path** (the comparison verdict reads "Same result"); they differ in
`median_visited` and `median_events` on `detour-hint`, where the heuristic
prevents expanding a cheap-`g` detour. The comparison must never be argued from
wall time.

### 4.2 M7 — Additional comparison pairs

Each is a `comparison.yaml` plus `compare/<id>.py` files on the named stage,
validated by `make validate-content`; scenarios are added where the stage has
none (the loader requires at least one scenario for any comparison stage).
Within every pair the two approaches produce **identical results** on every
scenario; they differ in complexity metadata and measured work.

| Stage | Approaches | Results | Notes |
|---|---|---|---|
| search-engine `linear-search` | `linear-scan`, `inverted-index` | identical | adds `scenarios.yaml` (new scenarios); the index approach pays an up-front build |
| search-engine `autocomplete` | `trie`, `sorted-scan` | identical | both return the sorted prefix matches; scenarios already exist |
| search-engine `top-k` | `heap-select`, `full-sort` | identical | adds `scenarios.yaml`; k-selection vs full sort |
| task-scheduler `schedule` | `heap-kahn`, `sorted-kahn` | identical | same Kahn's tie-breaking (highest priority, then alphabetical); scenarios already exist |

Approach code emits events with `state.visited` snapshots (or the stage's
canonical keys) so the visited-count rule below is meaningful; approach source
is never returned to the client.

### 4.3 M7 — Metrics expansion

**Memory.** The trace harness records, at completion,
`resource.getrusage(resource.RUSAGE_SELF).ru_maxrss` (Linux: KiB, peak RSS of
the harness subprocess) as `memory_kb` in `trace_result.json`; when the
`resource` module is unavailable the field is omitted. `TraceResult` gains
`memory_kb: int | None`; `TraceRunner` parses the integer defensively. The
value is an observation about the whole subprocess — never labeled as the
algorithm's allocation.

**Visited count.** A pure helper
`visited_count(events: Sequence[TraceEvent]) -> int` applies, per run:

1. If any event's `state["visited"]` is a list → the **maximum length** of
   those lists.
2. Else, if any event's `state["matches"]` is a list → the maximum length of
   those (tree/list stages).
3. Else, the number of distinct string ids across all events' `ids`.
4. No events → `0`.

The rule is deterministic for every comparison stage (graph, tree, heap, and
the M8 types, whose approaches emit `state.visited` snapshots).

**Comparison outcome.** `ApproachComparison` and
`PlaygroundApproachResultOut` gain `median_visited: int` (median of per-run
`visited_count` over the measured runs) and `median_memory_kb: float` (median
of the measured runs' `memory_kb`; `0.0` when no measured run recorded one).
The ComparisonPanel table gains **Visited** and **Memory** columns showing
these values; the Theory columns and the `comparison-note` (theory separate,
no universal claims) are unchanged. Tests assert deterministic visited counts
and `median_memory_kb > 0` on Linux — never wall-clock ordering.

### 4.4 M8 — Visualization types and state contracts

`PlaygroundVisualization` becomes
`Literal["graph", "tree", "heap", "list", "stack", "queue", "dp_table",
"backtracking"] | None`. The loader's scenario rules are unchanged (scenarios
required for `graph` stages and for stages with comparisons).

Payload strategy: `stack`, `queue`, and `dp_table` stages derive **no** static
payload (`visualization: null` in the trace response, like `heap`); their
renderers read each event's `state`. `backtracking` derives the `tree` payload
via the existing `tree_visualization(events)` rule.

Canonical per-event state keys (added to the `traceState.ts` contract;
renderers tolerate absence and coerce malformed values, never throw):

- **stack**: `stack: [item, ...]` (top = last entry), `current: item | null`
  (item being examined/pushed/popped), `popped: item | null`.
- **queue**: `queue: [item, ...]` (front = first entry), `current: item | null`,
  `dequeued: item | null`.
- **dp_table**: `table: [[cell, ...], ...]` (rows of numbers or strings; 1-D
  stages emit a single row), `current: [row, col] | null`,
  `deps: [[row, col], ...]` (cells read by this step).
- **backtracking**: `tree_nodes: [[id, label], ...]` and
  `tree_edges: [[parent, child, label], ...]` (as `tree`), plus `path: [id, ...]`
  (current decision path, node ids), `pruned: [id, ...]` (dead ends),
  `solutions: [label, ...]` (complete solutions found so far, as text labels).

New renderers (custom HTML/SVG, existing tokens, no new dependencies), each
with an accessible name/legend, `data-testid` hooks, an empty-state message
when no usable state exists, and unit tests covering state transitions,
tolerance of malformed state, and empty/fallback behavior:

- `StackVisualizer({event})` — vertical column rendered top-first;
  `stack-item-{i}` (i = index in the state array, bottom = 0), top item
  `data-top="true"`, value matching `state.current` → `data-current="true"`,
  `stack-popped` line, `stack-empty` message.
- `QueueVisualizer({event})` — horizontal row front-left in array order;
  `queue-item-{i}`, front `data-front="true"`, `data-current` as above,
  `queue-dequeued`, `queue-empty`.
- `DpTableVisualizer({event})` — HTML `<table>`; `dp-cell-{r}-{c}` per cell,
  `data-status="current"` / `"dep"` per the state keys, `dp-empty` message.
- `BacktrackingVisualizer({tree, event})` — SVG decision tree with the
  TreeVisualizer's deterministic depth/in-order layout; nodes on
  `state.path` → `data-in-path="true"`, nodes in `state.pruned` →
  `data-status="pruned"`, `bt-solutions` line, `bt-empty` message.

`VisualizationCanvas` dispatches on `stage.visualization` and falls back to the
existing `visualization-fallback` element for unknown types or a missing
`backtracking` tree payload.

### 4.5 M8 — New projects

All content rules carry over: original statements whose examples match the
visible cases exactly, exactly 4 hints (levels 1–4; the reference is level 5),
≥ 2 visible and ≥ 2 hidden cases per stage (the plan pins exactly 2 + 6), a
reference passing every case through the production runner, deterministic
outputs, and scenarios pinned per stage so the trace panel offers reproducible
inputs.

| Project (order) | Domain | Stages | Visualization types |
|---|---|---|---|
| `telemetry-lab` (4) | Data Processing and Streaming | `balanced-stream`, `next-greater-signal`, `window-maximum`, `moving-sum` | `stack`, `stack`, `queue`, `queue` |
| `budget-planner` (5) | Dynamic Programming | `grid-routes`, `pack-budget`, `ladder-cost` | `dp_table` ×3 |
| `puzzle-solver` (6) | Search and Retrieval | `subset-claims`, `permute-schedules`, `queen-guards` | `backtracking` ×3 |

Function signatures, exact visible/hidden cases, scenarios, and the state keys
each reference emits are pinned in the implementation plan. Every stage's
reference emits its type's canonical state keys. Catalog counts after M8:
**6 projects, 24 stages**; the catalog-level count tests are updated in the
same tasks that add the content, never by weakening other assertions.

### 4.6 M9 — Tutor history reload

- **Backend.** `GET /api/playground/projects/{project}/stages/{stage}/messages`
  → `{messages: [{role, content, created_at}, ...]}`, that stage's
  `playground_tutor_messages` rows oldest-first, all of them. Unknown
  project/stage → 404. The endpoint serves local data and never returns 503
  for a disabled provider. The existing POST `chat` and DELETE `messages`
  behavior is unchanged (Clear still deletes the rows).
- **Frontend.** `usePlaygroundTutorStream` loads the history once per
  project/stage location on mount (and on location change), seeding the panel
  before any send; sending appends as today; Clear empties the panel and the
  table. Tests cover the backend shape and the mount-load/clear cycle.

### 4.7 M9 — Config-aware disabled state

`PlaygroundTutorPanel` calls the existing `useConfig()` hook: when
`tutor_enabled` is `false` it renders the `tutor-unavailable` state
immediately (same copy as today), without attempting a chat. A 503 from the
chat endpoint still produces the same disabled state. A fourth quick prompt,
"Help me debug my failing test.", is added for the debugging flow.

### 4.8 M9 — Playground progress summary

- **Backend.** `GET /api/playground/progress` aggregates only existing tables:

  - `projects_started` / `projects_completed` — projects with any stage
    progress row / with every stage completed.
  - `stages_completed` / `stages_total` — rows with `completed_at` / all
    registry stages.
  - `independent_completions` — stage rows with `independent_completed`.
  - `experiments_executed` — `playground_attempts` rows with `kind` in
    (`run`, `trace`).
  - `comparisons_performed` — rows with `kind = "compare"`.
  - `hints_used` — `playground_hint_reveals` rows.
  - `reference_views` — stage rows with `max_hint_level >= 5`.
  - `total_attempts` — all `playground_attempts` rows.
  - `projects: [{slug, title, stages_total, stages_completed, started,
    completed}, ...]` in catalog order.

  Tests prove correct counts after explicit run/trace/submit/compare/hint
  actions and prove isolation (no `Attempt`, `ProblemProgress`, `XpEvent`,
  `HintReveal`, or `Mistake` rows appear).

- **Frontend.** `usePlaygroundProgress()` plus a summary panel at the top of
  `PlaygroundCatalog` (`data-testid="playground-progress-summary"`) with stat
  cards (stages, experiments, comparisons, hints, references viewed, attempts)
  and per-project rows, with loading / error / empty states. The panel renders
  nothing for a fresh user with no activity.

## 5. Compatibility and safety carried forward

- No new dependencies, tables, or service boundaries; renderers are custom
  SVG/HTML on the existing tokens.
- All student and approach code runs through the same isolated subprocess
  model (`run_isolated` / `TraceRunner`); caps unchanged (code ≤ 64 KiB,
  custom args ≤ 16,384 compact-JSON chars, graph/tree/list inputs ≤ 64, trace
  events 1–2000 default 500, wall timeout `settings.runner_timeout_s`).
- Hidden test inputs, expected values, actual values, and hidden error
  messages never leave the server; they never enter tutor prompts. Approach
  source code is never serialized to the client. The tutor prompt continues to
  include the reference only when level 5 was revealed.
- Playground writes only `playground_*` tables and awards no XP; M7–M9 add no
  tables and touch no existing problem/quiz/interview table or rule.
- Every reference and comparison approach passes `make validate-content`;
  existing tests stay green; TypeScript strict; no new oxlint warnings in
  touched files. The gate line becomes
  `validated 38 reference solutions and 24 playground stages`.

## 6. Testing and acceptance

- **Content:** loader acceptance of the four new visualization literals; the
  three new projects and the `a-star` stage load with pinned counts and
  scenarios; every reference and approach passes through the production runner.
- **Metrics:** harness records `memory_kb`; `TraceResult.memory_kb` parses;
  `visited_count` applies its rule in order for graph/tree/event-only traces;
  comparison outcomes carry deterministic `median_visited` and positive
  `median_memory_kb` on Linux; no test asserts timing order.
- **A\*:** pinned semantics exercised case-by-case (missing start/goal, same
  start/goal, unreachable, missing heuristic entries, empty graph) and the
  `astar` vs `dijkstra-goal` pair yields identical paths with different
  visited/event counts on `detour-hint`.
- **Visualization:** each new renderer's state transitions, malformed-state
  tolerance, empty state, and canvas dispatch; backtracking payload derivation
  reuses the tree rule.
- **Tutor/progress:** history GET shape and mount-load; config-aware disabled
  state plus the 503 path; progress counts and isolation; catalog panel
  loading/error/empty states.
- **Existing behavior:** `make check` (ruff, mypy, pytest, oxlint, tsc,
  vitest) and `make validate-content` pass unchanged elsewhere.

M7–M9 complete the brief's visualization list (§6), the comparison list (§9),
the progress-tracking list (§11), and the tutoring continuity item (§10) at
Playground scope.

## 7. Calls made in this design

1. **`visited_count` is derived from trace state, not new instrumentation**, in
   the fixed priority `state.visited` → `state.matches` → unique `ids`.
2. **Memory is `ru_maxrss` of the trace subprocess**, recorded by the harness
   and medians-reported; never presented as the algorithm's allocation.
3. **A\* defaults missing heuristic entries to 0** and pins heap tie-breaking
   `(f, counter, node)` with FIFO pops.
4. **`stack`/`queue`/`dp_table` are event-driven with no static payload**;
   `backtracking` reuses the `tree` payload derivation.
5. **`linear-search`, `top-k` gain scenarios** (required by the comparison
   loader); `autocomplete` and `schedule` reuse their existing scenarios.
6. **Tutor history is a plain GET over `playground_tutor_messages`** that works
   with the provider disabled; Clear keeps its current DELETE semantics.
7. **The progress summary is one aggregation endpoint** over the existing
   `playground_*` tables; no new tables and no client-side aggregation.
8. **Catalog final state:** 6 projects / 24 stages / 6 comparison stages /
   8 visualization types.

## 8. Decisions left to the builder

- Exact wording of statements, hints, objectives, overviews, starter comments,
  and scenario descriptions (behaviors, cases, signatures, and state keys are
  fixed by the plan).
- Exact trace event names beyond the documented state keys, and visual polish
  (spacing, card proportions) within the existing tokens.
- The DP-table render's column header treatment and the stack/queue card
  sizing, as long as the pinned `data-testid` hooks and statuses are honored.
