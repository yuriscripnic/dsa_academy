# Algorithm Playground Advanced (Milestones 7–9) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the delivered Playground with an A* stage and a stronger comparison story (A* pair, four more pairs, measured visited/memory metrics), dedicated stack/queue/DP-table/backtracking visualizations plus three new projects, and tutor history reload, config-aware disabled state, and a Playground progress summary.

**Architecture:** No redesign. M7 reuses `TraceRunner` (the harness gains a `memory_kb` field in `trace_result.json`) and derives a deterministic visited count from the trace states approaches already emit. M8 widens the `visualization` literal to eight types; `stack`/`queue`/`dp_table` are event-driven with no static payload (like `heap`), and `backtracking` reuses the `tree` payload derivation. M9 adds two read-only endpoints over existing `playground_*` tables and wires two frontend panels — no new tables, no new dependencies.

**Tech Stack:** Python 3.12, FastAPI, SQLAlchemy async + SQLite, Pydantic, pytest; React + TypeScript, Vite, TanStack Query, custom SVG/HTML, Vitest. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-19-algorithm-playground-advanced-design.md` (contracts §4). Prior architecture: `docs/superpowers/specs/2026-12-19-algorithm-playground-design.md`. Product guidance: `CLAUDE-algorithm-playground.md`.

## Global Constraints

- Do not modify existing mastery, XP, streak, hint-attribution, Attempt, mistake, quiz, or interview rules or tables; Playground writes only `playground_*` tables and awards no XP. M7–M9 add **no new tables**.
- Hidden test inputs, expected values, actual values, and hidden error messages never leave the server — not in run, trace, comparison, history, or progress responses, and never in tutor prompts. Comparison and approach source code is never returned to the client.
- Student and approach code run only through the existing isolated subprocess model (`run_isolated` / `TraceRunner`); keep the `CodeRunner` interface intact. Caps unchanged: code ≤ 64 KiB, custom args ≤ 16,384 compact-JSON chars, graph/tree/list inputs ≤ 64, events 1–2000 (default `settings.playground_trace_limit = 500`).
- Comparisons: identical dataset per pair, 1 unmeasured warm-up + `runs` measured runs (1–10, default 5), medians reported; theory and measurement stay in separate columns; the `comparison-note` is unchanged. Tests assert counts and result equality, **never wall-clock ordering**.
- A\* convention (pinned): undirected positive-int weighted adjacency `dict[str, dict[str, int]]`; `h(n) = heuristic.get(n, 0)`; heap entries `(f, counter, node)` FIFO on equal `f`; expand each node at most once; relax only on strictly smaller `g`; path includes both endpoints; missing start/goal or unreachable goal → `[]`.
- Comparison approaches in a pair always return **identical results** on every scenario of their stage; only complexity metadata and measured work differ (A\* vs Dijkstra expansion counts; BFS hop counts already delivered).
- Content is original; never claim official LeetCode status. Every new stage reference and comparison approach passes through the production runner (`make validate-content`). Every new stage has exactly 2 visible + 6 hidden cases, hints exactly levels 1–4, and statement examples matching its visible cases. Catalog count tests change only in the task that adds the content.
- Use `backend/.venv/bin/pytest`, `.venv/bin/ruff`, `.venv/bin/mypy` (`uv run` can exit 120 silently); frontend uses `npm run test`, `npm run typecheck`, `npm run lint`. `make check` and `make validate-content` are the gate; existing tests stay green; TypeScript strict; no new oxlint warnings in touched files.
- Every commit ends with the trailer `Co-Authored-By: Claude Code <noreply@anthropic.com>`.

## Review Focus

1. A trace run whose events carry no `state.visited` or `state.matches` (an approach emitting only `ids`) must still yield a deterministic `median_visited` via the unique-ids fallback, not a crash or a fabricated zero. Pinned by `test_visited_count_falls_back_to_unique_ids` (Task 3).
2. An A\* call whose heuristic dictionary is missing most nodes must still return the true shortest path (missing entries default `h = 0`), never a wrong path. Pinned by the `missing-heuristic-entries` case (Task 1) and the same scenario in both comparison approaches (Task 2).
3. Malformed stack/queue/dp-table/backtracking event state (wrong types, missing keys, non-numeric cells) must render the renderer's empty/fallback state instead of throwing in TracePlayer or React. Pinned by the tolerance test of each renderer (Tasks 8–10).
4. The progress endpoint must be derived only from `playground_*` rows: after run/trace/submit/compare/hint actions the `Attempt`, `ProblemProgress`, `XpEvent`, `HintReveal`, and `Mistake` counts stay 0 and the counts match the actions exactly. Pinned by `test_progress_summary_counts_and_isolation` (Task 16).
5. The tutor history GET must serve stage-scoped rows even with the provider disabled (no 503) and must not expose another stage's messages. Pinned by `test_tutor_history_disabled_provider_and_stage_scope` (Task 14).
6. Content growth must not weaken hidden-case guarantees: each new stage ships exactly 2 visible + 6 hidden cases and passes `make validate-content`; catalog counts are updated in the same task that adds the content. Pinned by the count-update step of Tasks 1, 11, 12, 13.

## File Structure

Backend:

- Modify `backend/app/services/playground_traces.py` (harness `memory_kb`, `TraceResult.memory_kb`, `visited_count`)
- Modify `backend/app/services/playground.py` (`ApproachComparison.median_visited`/`median_memory_kb`, `progress_summary`, trace payload branch for `backtracking`)
- Modify `backend/app/playground/schema.py`, `backend/app/playground/loader.py` (visualization literals widen)
- Modify `backend/app/schemas/playground.py`, `backend/app/api/playground.py` (comparison fields, `GET messages`, `GET progress`, literals)
- Modify `backend/app/services/playground_tutor.py` (`history`)
- Tests: extend `test_playground_traces.py`, `test_playground.py`, `test_playground_comparison.py`, `test_playground_content.py`, `test_api_playground.py`, `test_playground_tutor.py`

Content:

- Modify `content/playground/route-planner/` — add stage `a-star` (`comparison.yaml` + `compare/{astar,dijkstra-goal}.py`); update `project.yaml`, `overview.md`
- Modify `content/playground/search-engine/stages/{linear-search,top-k}` — new `scenarios.yaml`; add `comparison.yaml` + `compare/*.py` to `linear-search`, `autocomplete`, `top-k`
- Modify `content/playground/task-scheduler/stages/schedule` — `comparison.yaml` + `compare/{heap-kahn,sorted-kahn}.py`
- Create `content/playground/telemetry-lab/` — `balanced-stream`, `next-greater-signal`, `window-maximum`, `moving-sum`
- Create `content/playground/budget-planner/` — `grid-routes`, `pack-budget`, `ladder-cost`
- Create `content/playground/puzzle-solver/` — `subset-claims`, `permute-schedules`, `queen-guards`

Frontend:

- Modify `frontend/src/api/types.ts`, `frontend/src/hooks/playground.ts`, `frontend/src/hooks/usePlaygroundTutorStream.ts`
- Modify `frontend/src/components/playground/{traceState.ts,VisualizationCanvas.tsx,ComparisonPanel.tsx,PlaygroundTutorPanel.tsx,PlaygroundCatalog.tsx}`
- Create `frontend/src/components/playground/{StackVisualizer,QueueVisualizer,DpTableVisualizer,BacktrackingVisualizer,PlaygroundProgressPanel}.tsx`
- Tests: extend `VisualizationCanvas.test.tsx`, `ComparisonPanel.test.tsx`, `PlaygroundTutorPanel.test.tsx`, `PlaygroundCatalog` coverage; create the four renderer test files and `PlaygroundProgressPanel.test.tsx`

Docs: `README.md`, `CLAUDE.md`.

---

## Task 1: Route Planner content — `a-star` stage (M7)

**Files:**
- Create: `content/playground/route-planner/stages/a-star/{stage.yaml,statement.md,hints.yaml,tests.yaml,scenarios.yaml,starter.py,reference.py}`
- Modify: `content/playground/route-planner/project.yaml` (stages gain `a-star`; `algorithms` gains `A*`; `estimated_minutes: 190`), `overview.md`
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_api_playground.py`

**Interfaces:**
- Produces: stage `a-star` at `order: 7`, `function_name: a_star`, parameters `graph: dict[str, dict[str, int]]`, `start: str`, `goal: str`, `heuristic: dict[str, int]`, return `list[str]`, `time_complexity: O((V + E) log V)`, `space_complexity: O(V)`, `visualization: graph`. Reference emits the M2 graph keys plus `dist` (g map), `pq` as `[[f, node], ...]` (heap-array order), `parent`, and a final `path_completed` event with `state.path` (per design §4.1). Scenarios feed Task 2's comparison pair.

- [ ] **Step 1: Update the failing count tests** — in `test_playground_content.py::test_loads_route_planner_content` assert seven ordered stages ending `"a-star"` with orders `[1..7]`; in `test_api_playground.py::test_catalog_and_project_detail` set `stages_total == 7`.

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py -q`; expect FAIL (six stages).

- [ ] **Step 3: Author the content** per the semantics in design §4.1. `stage.yaml` constraints restate: missing heuristic entries are 0; missing start/goal → `[]`; `start == goal` → `[start]`; expand each node at most once; relax only on strictly smaller `g`; path includes both endpoints. Statement is original prose whose examples match the visible cases exactly; hints are the 4-level ladder (direction → data structure → algorithm steps → pseudocode); `starter.py` is a skeleton with TODOs and an `emit_event` comment showing the stage's state keys.

Visible cases:
- `direct-road`: `[{"A": {"B": 4}, "B": {"A": 4}}, "A", "B", {"B": 2}]` → `["A", "B"]`
- `cheaper-detour`: `[{"S": {"A": 1, "B": 5}, "A": {"S": 1, "C": 2}, "B": {"S": 5, "C": 1}, "C": {"A": 2, "B": 1}}, "S", "C", {"A": 2, "B": 1, "C": 0}]` → `["S", "A", "C"]`

Hidden cases:
- `start-missing`: `[{"A": {"B": 1}, "B": {"A": 1}}, "Z", "A", {}]` → `[]`
- `goal-missing`: `[{"A": {"B": 1}, "B": {"A": 1}}, "A", "Z", {}]` → `[]`
- `same-start-goal`: `[{"A": {"B": 1}, "B": {"A": 1}}, "A", "A", {}]` → `["A"]`
- `unreachable`: `[{"A": {"B": 1}, "B": {"A": 1}, "C": {"D": 1}, "D": {"C": 1}}, "A", "D", {}]` → `[]`
- `missing-heuristic-entries`: `[{"A": {"B": 2}, "B": {"A": 2, "C": 2}, "C": {"B": 2}}, "A", "C", {"A": 4}]` → `["A", "B", "C"]`
- `empty-graph`: `[{}, "A", "B", {}]` → `[]`

Scenarios (`scenarios.yaml`, ids unique):
- `cross-town`: title "Cross town", description of a detour around an expensive direct road; args `[{"S": {"A": 1, "B": 5}, "A": {"S": 1, "C": 2}, "B": {"S": 5, "C": 1}, "C": {"A": 2, "B": 1}}, "S", "C", {"A": 2, "B": 1, "C": 0}]`
- `detour-hint`: title "Heuristic detour", description of a cheap-`g` branch that the heuristic deprioritizes; args `[{"S": {"A": 2, "B": 1}, "A": {"S": 2, "G": 2}, "B": {"S": 1, "D": 1}, "D": {"B": 1, "E": 1}, "E": {"D": 1, "G": 10}, "G": {"A": 2, "E": 10}}, "S", "G", {"A": 2, "B": 9, "D": 8, "E": 10, "G": 0}]` (reference → `["S", "A", "G"]`)

- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py tests/test_content_references.py -q && make validate-content`; expect PASS with output ending `validated 38 reference solutions and 14 playground stages`.

- [ ] **Step 5: Commit**

```bash
git add content/playground/route-planner backend/tests/test_playground_content.py backend/tests/test_api_playground.py
git commit -m "content: add a-star stage to route planner" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 2: A\* comparison pair — `astar` vs `dijkstra-goal` (M7)

**Files:**
- Create: `content/playground/route-planner/stages/a-star/comparison.yaml`, `content/playground/route-planner/stages/a-star/compare/{astar.py,dijkstra-goal.py}`
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_playground_comparison.py`

**Interfaces:**
- Consumes: comparison loader (approach files define `a_star` with the stage's 4-parameter signature), `compare_stage`, the `cross-town` and `detour-hint` scenarios from Task 1.
- Produces: `comparison.yaml` approaches `astar` (`A* (heapq)`, `O((V + E) log V)`, `O(V)`) and `dijkstra-goal` (`Dijkstra to goal (ignores heuristic)`, `O((V + E) log V)`, `O(V)`). Both approaches implement the Task 1 semantics; `dijkstra-goal` sets `f = g` (heuristic ignored) and stops when `goal` pops. Both emit `state.visited` snapshots (expanded nodes, in order) so the visited metric is meaningful.

- [ ] **Step 1: Write the failing tests** — in `test_playground_content.py` add `test_loads_a_star_comparison` asserting `[a.id for a in stage.meta.comparison] == ["astar", "dijkstra-goal"]` for the `a-star` stage. In `test_playground_comparison.py` add (service built as in existing tests, real content registry):

```python
async def test_a_star_pair_same_result_different_expansion(setup):
    outcome = await service.compare_stage(
        "route-planner", "a-star", "astar", "dijkstra-goal", "detour-hint", 3)
    astar, dij = outcome.approaches
    assert astar.result == dij.result == ["S", "A", "G"]
    assert astar.median_events != dij.median_events
    # no timing assertions of any kind
```

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_playground_comparison.py -q`; expect FAIL (no comparison content).

- [ ] **Step 3: Author the approach files** — `compare/astar.py` is the stage reference logic (Task 1 semantics, including `state.visited` snapshots of expanded nodes); `compare/dijkstra-goal.py` is the same algorithm with `f = g` and the heuristic parameter accepted but unused. Both define `def a_star(graph, start, goal, heuristic):` and emit `heap_push`/`heap_pop`/`edge_relaxed`/`dist_updated`/`path_completed`/`complete` events with the graph keys plus `dist`, `pq`, `parent`, `path`.

- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_playground_comparison.py -q && make validate-content`; expect PASS (each approach traced on each scenario with `event_limit=1` must be `ok`).

- [ ] **Step 5: Commit**

```bash
git add content/playground/route-planner backend/tests/test_playground_content.py backend/tests/test_playground_comparison.py
git commit -m "content: compare a-star against goal-directed dijkstra" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 3: Trace metrics — measured memory and the visited-count rule (M7 backend)

**Files:**
- Modify: `backend/app/services/playground_traces.py`
- Test: `backend/tests/test_playground_traces.py`

**Interfaces:**
- Consumes: `TRACE_HARNESS_SOURCE`, `TraceResult`, `_parse_result`.
- Produces:
  - The harness writes `"memory_kb": <int>` (Linux KiB) into `trace_result.json`, measured as `resource.getrusage(resource.RUSAGE_SELF).ru_maxrss` at result time; the `resource` import is guarded so the field is omitted when unavailable.
  - `TraceResult.memory_kb: int | None = None`; `TraceRunner` sets it from the result payload when it is an `int` (not `bool`).
  - `def visited_count(events: Sequence[TraceEvent]) -> int` — design §4.3 rule: max length of list-valued `state["visited"]` over all events; else max length of list-valued `state["matches"]`; else the number of distinct string ids across `events[*].ids`; `0` with no events.

- [ ] **Step 1: Write the failing tests** — append to `tests/test_playground_traces.py` (reuse `TRACE_CODE`):

```python
def test_trace_result_reports_memory_kb():
    result = asyncio.run(TraceRunner().trace(TRACE_CODE, "walk", [3]))
    assert isinstance(result.memory_kb, int) and result.memory_kb > 0

def test_visited_count_prefers_visited_then_matches_then_ids():
    def event(state, ids=()):
        return TraceEvent(1, "e", list(ids), {}, state, "")
    assert visited_count([event({"visited": ["a"]}), event({"visited": ["a", "b", "c"]})]) == 3
    assert visited_count([event({"matches": ["a", "b"]})]) == 2
    assert visited_count([event({}, ids=["a", "b"]), event({}, ids=["b", "c"])]) == 3
    assert visited_count([]) == 0
    assert visited_count([event({"visited": "nope"}), event({}, ids=["x"])]) == 1
```

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_traces.py -q`; expect FAIL (missing `memory_kb` / `visited_count`).

- [ ] **Step 3: Implement** — in `TRACE_HARNESS_SOURCE`, near the existing imports add a guarded `import resource` and, inside the payload construction of `main()`, `"memory_kb": _memory_kb` where `_memory_kb` is `resource.getrusage(resource.RUSAGE_SELF).ru_maxrss` when the import succeeded, else the key is omitted. In `_parse_result` handling of `TraceRunner.trace`, set `memory_kb` from `result_payload.get("memory_kb")` only when `isinstance(raw, int) and not isinstance(raw, bool)`. Add the pure `visited_count` helper (no I/O, no statistics).

- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_traces.py tests/test_playground.py tests/test_playground_comparison.py -q && .venv/bin/ruff check app && .venv/bin/mypy app`; expect PASS with all prior trace tests unchanged.

- [ ] **Step 5: Commit**

```bash
git add backend/app/services/playground_traces.py backend/tests/test_playground_traces.py
git commit -m "feat: record trace memory and derive deterministic visited counts" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 4: Comparison medians — schema, service, and panel columns (M7)

**Files:**
- Modify: `backend/app/services/playground.py`, `backend/app/schemas/playground.py`, `backend/app/api/playground.py`
- Modify: `frontend/src/api/types.ts`, `frontend/src/components/playground/ComparisonPanel.tsx`
- Test: `backend/tests/test_playground_comparison.py`, `frontend/src/components/playground/ComparisonPanel.test.tsx`

**Interfaces:**
- Consumes: `visited_count` and `TraceResult.memory_kb` (Task 3), the measured-run loop in `compare_stage`.
- Produces:
  - `ApproachComparison.median_visited: int` and `ApproachComparison.median_memory_kb: float`. `median_visited = int(statistics.median([visited_count(r.events) for r in measured]))`; `median_memory_kb = float(statistics.median(values))` where `values = [r.memory_kb for r in measured if r.memory_kb is not None]`, or `0.0` when `values` is empty.
  - `PlaygroundApproachResultOut` gains `median_visited: int` and `median_memory_kb: float`; `_comparison_out` maps them. `PlaygroundApproachResult` (TS) gains both fields.
  - `ComparisonPanel` table gains a **Visited** column (`<td data-testid="comparison-visited-{id}">{median_visited}</td>`) and a **Memory** column (`<td data-testid="comparison-memory-{id}">{median_memory_kb} KB</td>`) with headers `Visited` / `Memory`; Theory and the note are unchanged.

- [ ] **Step 1: Write the failing tests** — in `test_playground_comparison.py` add:

```python
async def test_compare_reports_median_visited_and_memory(setup):
    first = asyncio.run(service.compare_stage("route-planner", "a-star", "astar", "dijkstra-goal", "detour-hint", 3))
    second = asyncio.run(service.compare_stage("route-planner", "a-star", "astar", "dijkstra-goal", "detour-hint", 3))
    assert first.approaches[0].median_visited == second.approaches[0].median_visited
    assert first.approaches[0].median_visited != first.approaches[1].median_visited
    assert first.approaches[0].median_memory_kb > 0
```

In `ComparisonPanel.test.tsx`, extend the fixture response approaches with `median_visited` / `median_memory_kb` and assert the two cells render for each row (`comparison-visited-astar` shows the count; `comparison-memory-dijkstra-goal` shows the KB value).

- [ ] **Step 2: Run tests to verify they fail** — backend and frontend commands from the existing suites; expect FAIL (missing fields).

- [ ] **Step 3: Implement** the service medians, schema fields, API mapping, TS types, and the two table columns.

- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_comparison.py tests/test_api_playground.py -q && .venv/bin/ruff check app && .venv/bin/mypy app`; `cd frontend && npm run test -- src/components/playground/ComparisonPanel.test.tsx && npm run typecheck && npm run lint`. Expect PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/app/services/playground.py backend/app/schemas/playground.py backend/app/api/playground.py backend/tests/test_playground_comparison.py frontend/src/api/types.ts frontend/src/components/playground/ComparisonPanel.tsx frontend/src/components/playground/ComparisonPanel.test.tsx
git commit -m "feat: report visited and memory medians in playground comparisons" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 5: Search Engine comparison pairs (M7 content)

**Files:**
- Create: `content/playground/search-engine/stages/linear-search/{scenarios.yaml,comparison.yaml}`, `content/playground/search-engine/stages/linear-search/compare/{linear-scan.py,inverted-index.py}`
- Create: `content/playground/search-engine/stages/autocomplete/comparison.yaml`, `content/playground/search-engine/stages/autocomplete/compare/{trie.py,sorted-scan.py}`
- Create: `content/playground/search-engine/stages/top-k/{scenarios.yaml,comparison.yaml}`, `content/playground/search-engine/stages/top-k/compare/{heap-select.py,full-sort.py}`
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_playground_comparison.py`

**Interfaces:**
- Consumes: comparison loader; `autocomplete`/`top-k` references and their existing scenarios (`word-list`) / new ones below.
- Produces three identical-result pairs; every approach defines the stage `function_name` and emits `state.visited` snapshots (or the stage's canonical keys, e.g. the trie's `matches`).

Content spec (results identical within each pair on every scenario):

- **`linear-search`** adds `scenarios.yaml`: `small-corpus` args `[{"d1": "red fox", "d2": "the red carpet", "d3": "blue sky"}, "red"]` → `["d1", "d2"]`; `punctuation-corpus` args `[{"a": "red, RED! route 66", "b": "graph theory"}, "red"]` → `["a"]`. `comparison.yaml`: `linear-scan` (`Linear scan`, `O(D * L)`, `O(D)`) and `inverted-index` (`Inverted index lookup`, `O(D * L) build + O(M) lookup`, `O(D * T)`). `linear-scan.py` is the reference logic emitting `doc_scanned` events with `state.visited = [doc ids scanned so far]`; `inverted-index.py` tokenizes and builds `term -> sorted doc ids`, emitting `index_term` events (`state.visited = [terms indexed]`) plus a final `lookup` event (`state.visited = [result ids]`).
- **`autocomplete`** `comparison.yaml`: `trie` (`Trie`, `O(P + M)`, `O(T)`) and `sorted-scan` (`Sorted scan`, `O(N log N + P)`, `O(N)`). `trie.py` is the reference logic (tree state keys; its `matches` list feeds the visited fallback); `sorted-scan.py` sorts the words and scans the prefix range with an early stop, emitting `word_scanned` events with `state.visited = [words scanned]`.
- **`top-k`** adds `scenarios.yaml`: `score-board` args `[{"a": 3, "b": 1, "c": 2}, 2]` → `["a", "c"]`; `ties-board` args `[{"b": 2, "a": 2, "c": 1}, 2]` → `["a", "b"]`. `comparison.yaml`: `heap-select` (`Heap selection`, `O(N + k log N)`, `O(N)`) and `full-sort` (`Full sort`, `O(N log N)`, `O(N)`). `heap-select.py` is the reference logic (`state.heap` snapshots); `full-sort.py` sorts `(-score, id)` and takes the first `k`, emitting `score_scanned` events with `state.visited = [ids processed]`.

- [ ] **Step 1: Write the failing tests** — in `test_playground_content.py` add `test_search_engine_comparison_pairs` asserting the three stages carry approach ids `["linear-scan", "inverted-index"]`, `["trie", "sorted-scan"]`, `["heap-select", "full-sort"]`, that `linear-search` and `top-k` now have the two scenarios above with those exact args, and that `autocomplete` still has its `word-list` scenario. In `test_playground_comparison.py` add `test_search_engine_pairs_have_identical_results` running each pair on each of its stage's scenarios and asserting `approaches[0].result == approaches[1].result`.

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_playground_comparison.py -q`; expect FAIL.

- [ ] **Step 3: Author the content** per the spec above (approach files self-contained, defining the stage function, deterministic output).

- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_playground_comparison.py -q && make validate-content`; expect PASS with output ending `validated 38 reference solutions and 14 playground stages`.

- [ ] **Step 5: Commit**

```bash
git add content/playground/search-engine backend/tests/test_playground_content.py backend/tests/test_playground_comparison.py
git commit -m "content: add search engine comparison pairs" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 6: Task Scheduler comparison pair — `heap-kahn` vs `sorted-kahn` (M7 content)

**Files:**
- Create: `content/playground/task-scheduler/stages/schedule/comparison.yaml`, `content/playground/task-scheduler/stages/schedule/compare/{heap-kahn.py,sorted-kahn.py}`
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_playground_comparison.py`

**Interfaces:**
- Consumes: the `schedule` stage's existing scenarios `release-train` and `blocked-cycle`; comparison loader.
- Produces: `comparison.yaml` approaches `heap-kahn` (`Kahn with heap`, `O((V + E) log V)`, `O(V)`) and `sorted-kahn` (`Kahn with sorted scan`, `O(V^2 + E)`, `O(V)`). Both implement the stage semantics with identical tie-breaking (highest priority, then alphabetical; priorities default 0; cycle → `[]`) and identical results on both scenarios (`release-train` → `["a","c","b","d"]`, `blocked-cycle` → `[]`). Both emit `state.visited` (scheduled tasks so far) plus the stage's graph/pq keys.

- [ ] **Step 1: Write the failing tests** — `test_loads_schedule_comparison` (approach ids `["heap-kahn", "sorted-kahn"]`) and `test_schedule_pair_identical_results` (compare each pair on both scenarios; identical results).

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_playground_comparison.py -q`; expect FAIL.

- [ ] **Step 3: Author the approach files** — `heap-kahn.py` is the stage reference logic; `sorted-kahn.py` keeps the ready list and re-selects via `sorted(..., key=(-priority, name))[0]` each round.

- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_playground_comparison.py -q && make validate-content`; expect PASS ending `... and 14 playground stages`.

- [ ] **Step 5: Commit**

```bash
git add content/playground/task-scheduler backend/tests/test_playground_content.py backend/tests/test_playground_comparison.py
git commit -m "content: add schedule comparison pair" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 7: Visualization literal extension and backtracking payload (M8 backend)

**Files:**
- Modify: `backend/app/playground/schema.py`, `backend/app/services/playground.py`, `backend/app/schemas/playground.py`
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_playground.py`

**Interfaces:**
- Produces: `PlaygroundVisualization = Literal["graph", "tree", "heap", "list", "stack", "queue", "dp_table", "backtracking"] | None`. `trace_stage` payload branches: `stack`/`queue`/`dp_table` → `visualization = None` (event-driven renderers, like `heap`); `backtracking` → `tree_visualization(result.events)` (reuses the `tree` derivation; the `TreeView` payload plus the backtracking state keys drive the renderer). `PlaygroundStageDetailOut.visualization` literal widens to the eight-value union. Loader scenario rules unchanged (scenarios required for `graph` and for comparison stages only).

- [ ] **Step 1: Write the failing tests** — in `test_playground_content.py`, extend the fixture stage's accepted visualizations: add `test_accepts_stack_queue_dp_table_backtracking` (four `write_fixture` variants with `visualization: stack` / `queue` / `dp_table` / `backtracking`, none with scenarios, all load; `test_rejects_unknown_visualization` still rejects `"spreadsheet"`). In `test_playground.py` add:

```python
async def test_backtracking_stage_derives_tree_payload(setup):
    # fixture project whose stage has visualization "backtracking" and a reference
    # emitting tree_nodes/tree_edges; trace of the reference →
    # outcome.visualization is not None and outcome.visualization.type == "tree"

async def test_stack_stage_payload_is_none(setup):
    # fixture with visualization "stack": outcome.visualization is None after trace
```

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_playground.py -q`; expect FAIL.

- [ ] **Step 3: Implement** the literal, the two `trace_stage` payload branches, and the schema/API literal widening.

- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_playground.py tests/test_api_playground.py -q && .venv/bin/ruff check app && .venv/bin/mypy app`; expect PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/app/playground backend/app/services/playground.py backend/app/schemas/playground.py backend/tests/test_playground_content.py backend/tests/test_playground.py
git commit -m "feat: add stack queue dp-table and backtracking visualization types" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 8: Stack and queue renderers (M8 frontend)

**Files:**
- Modify: `frontend/src/components/playground/traceState.ts`, `frontend/src/components/playground/VisualizationCanvas.tsx`, `frontend/src/api/types.ts`
- Create: `frontend/src/components/playground/StackVisualizer.tsx`, `frontend/src/components/playground/QueueVisualizer.tsx`
- Test: `frontend/src/components/playground/StackVisualizer.test.tsx`, `frontend/src/components/playground/QueueVisualizer.test.tsx`, extend `VisualizationCanvas.test.tsx`

**Interfaces:**
- Consumes: `stateOf`; new helpers exported from `traceState.ts`: `displayList(value: unknown): string[]` (primitives → `String(item)`, non-primitives dropped) and `cellRef(value: unknown): [number, number] | null` (array of two finite numbers — used by Task 9).
- Contract additions in `traceState.ts` (per design §4.4): stack keys `stack`, `current`, `popped`; queue keys `queue`, `current`, `dequeued`.
- Types: `PlaygroundStageDetail.visualization` widens to `"graph" | "tree" | "heap" | "list" | "stack" | "queue" | "dp_table" | "backtracking" | null`.
- `StackVisualizer({event}: {event: TraceEvent | null})`: `displayList(stateOf(event).stack)`; render top-first; `<ul aria-label="Stack contents">` with `<li data-testid="stack-item-{i}" data-top={i === last ? "true" : "false"} data-current={value === String(state.current) ? "true" : "false"}>`; `state.popped` non-null → `<p data-testid="stack-popped">`; empty list → `<p data-testid="stack-empty">No stack state recorded. Emit state.stack snapshots with emit_event.</p>`.
- `QueueVisualizer({event}: {event: TraceEvent | null})`: array order front-left; `<ul aria-label="Queue contents">` with `<li data-testid="queue-item-{i}" data-front={i === 0 ? "true" : "false"} data-current=...>`; `state.dequeued` non-null → `<p data-testid="queue-dequeued">`; empty → `queue-empty` message with the same sentence pattern.
- `VisualizationCanvas`: `stage.visualization === "stack"` → `<StackVisualizer event={event} />`; `"queue"` → `<QueueVisualizer event={event} />`; unknown/`null` unchanged.

- [ ] **Step 1: Write the failing tests** — `StackVisualizer.test.tsx`: render with event `state={stack: ["(", "["], current: "[", popped: null}` → three assertions: `stack-item-1` has `data-top="true"`, `stack-item-0` has `data-top="false"`, `stack-item-1` has `data-current="true"`; event `state={stack: [], popped: "("}` → `stack-popped` shows `(`; event `state={}` → `stack-empty`; event `state={stack: 42}` (malformed) → `stack-empty`, no crash. `QueueVisualizer.test.tsx` mirrors it (`queue-item-0` `data-front="true"`, `queue-dequeued`, `queue-empty`, malformed `state={queue: "x"}`). `VisualizationCanvas.test.tsx`: stage `visualization: "stack"` with an event renders `stack-empty`/items via the canvas; `"queue"` likewise; fallback unchanged for unknown.

- [ ] **Step 2: Run tests to verify they fail** — `cd frontend && npm run test -- src/components/playground`; expect FAIL (missing components/helpers).

- [ ] **Step 3: Implement** the helpers, the two renderers, the canvas dispatch, and the type widening.

- [ ] **Step 4: Verify** — `cd frontend && npm run test && npm run typecheck && npm run lint`; expect PASS with prior renderer tests unchanged.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/playground frontend/src/api/types.ts
git commit -m "feat: add stack and queue visualizers" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 9: DP table renderer (M8 frontend)

**Files:**
- Modify: `frontend/src/components/playground/traceState.ts` (contract gains dp_table keys), `frontend/src/components/playground/VisualizationCanvas.tsx`
- Create: `frontend/src/components/playground/DpTableVisualizer.tsx`
- Test: `frontend/src/components/playground/DpTableVisualizer.test.tsx`, extend `VisualizationCanvas.test.tsx`

**Interfaces:**
- Contract addition: `table: [[cell, ...], ...]` (numbers or strings; a 1-D stage emits one row), `current: [row, col] | null`, `deps: [[row, col], ...]`.
- `DpTableVisualizer({event}: {event: TraceEvent | null})`: rows from `stateOf(event).table` (array of arrays; cells coerced with `String`); `<table aria-label="Dynamic programming table">` with `<td data-testid="dp-cell-{r}-{c}">{String(cell)}</td>`; `current` via `cellRef` → that cell `data-status="current"`; each `deps` entry resolved via `cellRef` → `data-status="dep"`; empty/missing/malformed table → `<p data-testid="dp-empty">No DP table state recorded. Emit state.table snapshots with emit_event.</p>`.
- `VisualizationCanvas`: `"dp_table"` → `<DpTableVisualizer event={event} />`.

- [ ] **Step 1: Write the failing tests** — event `state={table: [[0, 1], [1, 2]], current: [1, 1], deps: [[0, 1], [1, 0]]}` → `dp-cell-1-1` shows `2` with `data-status="current"`, `dp-cell-0-1` and `dp-cell-1-0` have `data-status="dep"`, `dp-cell-0-0` has neither; event `state={table: [[5, 8]]}` (no current/deps) → cells render, no status attributes; event `state={}` → `dp-empty`; malformed `state={table: "x"}` → `dp-empty`, no crash; canvas with `stage.visualization: "dp_table"` renders cells.

- [ ] **Step 2: Run tests to verify they fail** — `cd frontend && npm run test -- src/components/playground/DpTableVisualizer.test.tsx src/components/playground/VisualizationCanvas.test.tsx`.

- [ ] **Step 3: Implement** the renderer and the dispatch.

- [ ] **Step 4: Verify** — `cd frontend && npm run test && npm run typecheck && npm run lint`; expect PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/playground
git commit -m "feat: add dynamic programming table visualizer" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 10: Backtracking renderer (M8 frontend)

**Files:**
- Modify: `frontend/src/components/playground/traceState.ts` (contract gains backtracking keys), `frontend/src/components/playground/VisualizationCanvas.tsx`
- Create: `frontend/src/components/playground/BacktrackingVisualizer.tsx`
- Test: `frontend/src/components/playground/BacktrackingVisualizer.test.tsx`, extend `VisualizationCanvas.test.tsx`

**Interfaces:**
- Contract addition: `tree_nodes`/`tree_edges` as `tree`, plus `path: [id, ...]`, `pruned: [id, ...]`, `solutions: [label, ...]`.
- `BacktrackingVisualizer({tree, event}: {tree: PlaygroundTree; event: TraceEvent | null})`: SVG decision tree using the TreeVisualizer's deterministic depth/in-order layout (same algorithm; a fresh component, not a fork of TreeVisualizer's file). Node entries `data-testid="bt-node-{id}"`: id in `stringList(state.path)` → `data-in-path="true"`; id in `stringList(state.pruned)` → `data-status="pruned"`; else unvisited. Edges `data-testid="bt-edge-{parent}-{child}"`; an edge whose child is in `path` gets `data-in-path="true"`. Non-empty `stringList(state.solutions)` → `<p data-testid="bt-solutions">{labels joined by ", "}</p>`. Empty tree → `<p data-testid="bt-empty">No decision tree recorded. Emit tree_nodes and tree_edges snapshots with emit_event.</p>`.
- `VisualizationCanvas`: `"backtracking"` → `payload?.tree ? <BacktrackingVisualizer tree={payload.tree} event={event} /> : fallback`.

- [ ] **Step 1: Write the failing tests** — tree `{nodes: [["n1", "root"], ["n2", "a"], ["n3", "b"]], edges: [["n1", "n2", "a"], ["n1", "n3", "b"]]}`; event `state={path: ["n1", "n2"], pruned: ["n3"], solutions: ["[a]"]}` → `bt-node-n2` `data-in-path="true"`, `bt-node-n3` `data-status="pruned"`, `bt-edge-n1-n2` `data-in-path="true"`, `bt-solutions` shows `[a]`; event `null` → all nodes unvisited, no solutions line; `tree={nodes: [], edges: []}` → `bt-empty`; canvas with `stage.visualization: "backtracking"` + payload tree renders `bt-node-n1`; canvas with `backtracking` and `payload: null` renders `visualization-fallback`.

- [ ] **Step 2: Run tests to verify they fail** — `cd frontend && npm run test -- src/components/playground/BacktrackingVisualizer.test.tsx src/components/playground/VisualizationCanvas.test.tsx`.

- [ ] **Step 3: Implement** the renderer and the dispatch.

- [ ] **Step 4: Verify** — `cd frontend && npm run test && npm run typecheck && npm run lint`; expect PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/playground
git commit -m "feat: add backtracking decision tree visualizer" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 11: Telemetry Lab project (M8 content)

**Files:**
- Create: `content/playground/telemetry-lab/{project.yaml,overview.md}` and `stages/{balanced-stream,next-greater-signal,window-maximum,moving-sum}/*` (each: `stage.yaml`, `statement.md`, `hints.yaml`, `tests.yaml`, `scenarios.yaml`, `starter.py`, `reference.py`)
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_api_playground.py`

**Interfaces:**
- Produces: project `telemetry-lab` (`order: 4`, `domain: Data Processing and Streaming`, `difficulty: intermediate`, `estimated_minutes: 75`, `related_patterns: [Stacks, Monotonic stack, Sliding window]`, `algorithms: [Balanced delimiters, Monotonic stack, Monotonic deque, Queue window]`, `prerequisites: [Python lists, Big-O basics]`, stages as below). References emit the state keys per contract: stack stages emit `push`/`pop`/`reject`/`complete` events with `state={stack, current, popped}`; queue stages emit `enqueue`/`dequeue`/`evict`/`complete` events with `state={queue, current, dequeued}`.

Content spec — exact cases:

- **`balanced-stream`** (`order: 1`, `balanced_delimiters(stream: str) -> bool`, `visualization: stack`): `(`/`[`/`{` must be closed by the matching `) `/`]`/`}` in order; all other characters are ignored; empty string → `true`. Visible: `simple-pair` `["()"] → true`; `nested-brackets` `["[{()}]"] → true`. Hidden: `empty` `[""] → true`; `mismatched` `["(]"] → false`; `close-without-open` `["())"] → false`; `unclosed` `["(()"] → false`; `interleaved-text` `["a(b)c[d]{e}"] → true`; `wrong-order` `["([)]"] → false`. Scenarios: `clean-nesting` `["[{()}]"]`; `mismatch` `["(]"]`.
- **`next-greater-signal`** (`order: 2`, `next_greater(readings: list[int]) -> list[int]`, `visualization: stack`): for each index, the next strictly greater value to its right, else `-1`; `[]` for empty input. Visible: `simple-rise` `[[1, 2, 3]] → [2, 3, -1]`; `plateau` `[[4, 4, 5]] → [5, 5, -1]`. Hidden: `descending` `[[5, 4, 3]] → [-1, -1, -1]`; `single` `[[7]] → [-1]`; `valley` `[[2, 1, 3]] → [3, 3, -1]`; `all-equal` `[[2, 2, 2]] → [-1, -1, -1]`; `mixed` `[[3, 1, 4, 1, 5]] → [4, 4, 5, 5, -1]`; `empty` `[[]] → []`. Scenarios: `rise` `[[1, 2, 3]]`; `mixed` `[[3, 1, 4, 1, 5]]`.
- **`window-maximum`** (`order: 3`, `sliding_window_max(values: list[int], width: int) -> list[int]`, `visualization: queue`): maximum of each contiguous window via a monotonic deque of indices; `width <= 0` or `width > len(values)` → `[]`. Visible: `basic-window` `[[3, 1, 2, 5], 2] → [3, 2, 5]`; `whole-window` `[[4, 7, 1], 3] → [7]`. Hidden: `empty-values` `[[], 2] → []`; `width-one` `[[2, 9, 4], 1] → [2, 9, 4]`; `width-zero` `[[1, 2], 0] → []`; `width-exceeds` `[[1, 2], 5] → []`; `descending` `[[9, 7, 5, 3], 2] → [9, 7, 5]`; `equal-values` `[[2, 2, 2], 2] → [2, 2]`. Scenarios: `basic-window` (the visible args); `descending` (its args).
- **`moving-sum`** (`order: 4`, `moving_sum(values: list[int], width: int) -> list[int]`, `visualization: queue`): sum of each contiguous window with a FIFO queue; `width <= 0` or `width > len(values)` → `[]`. Visible: `two-windows` `[[1, 2, 3], 2] → [3, 5]`; `single-window` `[[4, 5, 6], 3] → [15]`. Hidden: `empty` `[[], 1] → []`; `width-one` `[[1, 2], 1] → [1, 2]`; `width-zero` `[[1], 0] → []`; `width-exceeds` `[[1], 2] → []`; `negatives` `[[-1, 2, -3], 2] → [1, -1]`; `plateau` `[[5, 5, 5], 2] → [10, 10]`. Scenarios: `two-windows` (its args); `negatives` (its args).

- [ ] **Step 1: Update the failing count tests** — `test_loads_route_planner_content`-style seed test gains `telemetry-lab` (four ordered stages with visualizations `["stack", "stack", "queue", "queue"]`); `test_catalog_and_project_detail` asserts four projects and the telemetry summary fields.

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py -q`.

- [ ] **Step 3: Author the project** per the spec (statements match visible cases exactly; starters with TODOs and `emit_event` comments showing the type's state keys; references emit them).

- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py tests/test_content_references.py -q && make validate-content`; expect PASS ending `validated 38 reference solutions and 18 playground stages`.

- [ ] **Step 5: Commit**

```bash
git add content/playground/telemetry-lab backend/tests/test_playground_content.py backend/tests/test_api_playground.py
git commit -m "content: add telemetry lab project with stack and queue stages" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 12: Budget Planner project (M8 content)

**Files:**
- Create: `content/playground/budget-planner/{project.yaml,overview.md}` and `stages/{grid-routes,pack-budget,ladder-cost}/*`
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_api_playground.py`

**Interfaces:**
- Produces: project `budget-planner` (`order: 5`, `domain: Dynamic Programming`, `difficulty: intermediate`, `estimated_minutes: 75`, `related_patterns: [Dynamic programming, Grid DP, Knapsack]`, `algorithms: [Grid path counting, 0/1 knapsack, Cost climb]`, `prerequisites: [Python lists, Big-O basics]`). All three stages are `visualization: dp_table`; references emit `step` events (one per filled cell) with `state={table, current, deps}` per contract (2-D stages use `[row, col]` cells; the 1-D stage emits a single row and `current: [0, i]`).

Content spec — exact cases:

- **`grid-routes`** (`order: 1`, `count_routes(grid: list[list[int]]) -> int`): count top-left → bottom-right paths moving only right or down; cells with `1` are obstacles (unbuildable); start or end blocked, or empty grid → `0`. Visible: `open-two-by-two` `[[[0, 0], [0, 0]]] → 2`; `blocked-center` `[[[0, 1], [0, 0]]] → 1`. Hidden: `empty-grid` `[[]] → 0`; `start-blocked` `[[[1, 0], [0, 0]]] → 0`; `end-blocked` `[[[0, 0], [0, 1]]] → 0`; `single-cell-open` `[[[0]]] → 1`; `single-cell-blocked` `[[[1]]] → 0`; `three-by-three` `[[[0, 0, 0], [0, 1, 0], [0, 0, 0]]] → 2`. Scenarios: `open-two-by-two` (its args); `blocked-center-3x3` `[[[0, 0, 0], [0, 1, 0], [0, 0, 0]]]`.
- **`pack-budget`** (`order: 2`, `max_value(items: list[list[int]], budget: int) -> int`): 0/1 knapsack; items are `[cost, value]`; maximize total value with total cost ≤ budget; each item used at most once; `budget <= 0` or no items → `0`. Visible: `two-items` `[[[2, 3], [3, 4]], 5] → 7`; `budget-too-small` `[[[5, 10]], 3] → 0`. Hidden: `empty-items` `[[], 5] → 0`; `single-fits` `[[[1, 7]], 2] → 7`; `choose-better` `[[[4, 10], [3, 8]], 4] → 10`; `negative-budget` `[[[1, 5]], -2] → 0`; `leave-room` `[[[2, 3], [3, 4], [4, 5]], 5] → 7`; `all-over-budget` `[[[6, 1], [7, 2]], 5] → 0`. Scenarios: `two-items` (its args); `choose-better` (its args).
- **`ladder-cost`** (`order: 3`, `min_climb_cost(costs: list[int]) -> int`): staircase where step `i` costs `costs[i]`; start at step 0 or 1; climb 1 or 2 steps at a time; reach the top (index `len(costs)`); minimize total; empty input → `0`. Visible: `two-steps` `[[10, 15]] → 10`; `three-steps` `[[10, 15, 20]] → 15`. Hidden: `empty` `[[]] → 0`; `single` `[[5]] → 0`; `all-equal` `[[2, 2, 2]] → 2`; `zigzag` `[[1, 100, 1, 1, 1, 100, 1]] → 4`; `descending` `[[9, 5, 3]] → 5`; `cheap-end` `[[15, 10]] → 10`. Scenarios: `three-steps` (its args); `zigzag` (its args).

- [ ] **Step 1: Update the failing count tests** — five projects; budget-planner stage list and `["dp_table", "dp_table", "dp_table"]` visualizations; catalog `stages_total` checks move accordingly.

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py -q`.

- [ ] **Step 3: Author the project** per the spec.

- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py tests/test_content_references.py -q && make validate-content`; expect PASS ending `validated 38 reference solutions and 21 playground stages`.

- [ ] **Step 5: Commit**

```bash
git add content/playground/budget-planner backend/tests/test_playground_content.py backend/tests/test_api_playground.py
git commit -m "content: add budget planner project with dp table stages" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 13: Puzzle Solver project (M8 content)

**Files:**
- Create: `content/playground/puzzle-solver/{project.yaml,overview.md}` and `stages/{subset-claims,permute-schedules,queen-guards}/*`
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_api_playground.py`

**Interfaces:**
- Produces: project `puzzle-solver` (`order: 6`, `domain: Search and Retrieval`, `difficulty: intermediate`, `estimated_minutes: 70`, `related_patterns: [Backtracking, Depth-first search]`, `algorithms: [Subset generation, Permutations, N-queens]`, `prerequisites: [Python lists, Recursion basics]`). All three stages are `visualization: backtracking`; references emit `decide`/`backtrack`/`solution`/`complete` events whose `state` always carries full `tree_nodes`/`tree_edges` snapshots plus `path`, `pruned`, and `solutions`. Ordering is pinned per stage so results are deterministic.

Content spec — exact cases:

- **`subset-claims`** (`order: 1`, `subsets(items: list[str]) -> list[list[str]]`): all subsets generated by recursive include/exclude backtracking over items in given order, choosing **exclude first, then include** (DFS pre-order); each subset keeps original item order; duplicates are kept as-is; `[] → [[]]`. Visible: `two-items` `[["a", "b"]] → [[], ["b"], ["a"], ["a", "b"]]`; `single` `[["x"]] → [[], ["x"]]`. Hidden: `empty` `[[]] → [[]]`; `three-items` `[["a", "b", "c"]] → [[], ["c"], ["b"], ["b", "c"], ["a"], ["a", "c"], ["a", "b"], ["a", "b", "c"]]`; `duplicates-kept` `[["a", "a"]] → [[], ["a"], ["a"], ["a", "a"]]`; `letters` `[["p", "q"]] → [[], ["q"], ["p"], ["p", "q"]]`; `numeric-strings` `[["1", "2"]] → [[], ["2"], ["1"], ["1", "2"]]`. Scenarios: `two-items` (its args); `three-items` (its args).
- **`permute-schedules`** (`order: 2`, `permutations(items: list[str]) -> list[list[str]]`): all orderings; at each position candidates are chosen in the given item order (lexicographic by first difference); duplicates are kept as distinct elements by position; `[] → [[]]`. Visible: `two-items` `[["a", "b"]] → [["a", "b"], ["b", "a"]]`; `single` `[["x"]] → [["x"]]`. Hidden: `empty` `[[]] → [[]]`; `three-items` `[["a", "b", "c"]] → [["a", "b", "c"], ["a", "c", "b"], ["b", "a", "c"], ["b", "c", "a"], ["c", "a", "b"], ["c", "b", "a"]]`; `duplicates-kept` `[["a", "a"]] → [["a", "a"], ["a", "a"]]`; `reversed-input` `[["b", "a"]] → [["b", "a"], ["a", "b"]]`; `words` `[["go", "stop"]] → [["go", "stop"], ["stop", "go"]]`. Scenarios: `two-items` (its args); `three-items` (its args).
- **`queen-guards`** (`order: 3`, `count_n_queens(size: int) -> int`): count N-queens solutions on a `size`×`size` board; `size == 0 → 1` (the empty arrangement); `size < 0 → 0`. Reference backtracks row by row, trying columns in ascending order, recording pruned dead ends and solution labels `"r{row}c{col}"` chains. Visible: `size-four` `[[4]] → 2`; `size-one` `[[1]] → 1`. Hidden: `size-two` `[[2]] → 0`; `size-three` `[[3]] → 0`; `size-five` `[[5]] → 10`; `size-six` `[[6]] → 4`; `size-zero` `[[0]] → 1`; `negative` `[[-2]] → 0`. Scenarios: `size-four` `[[4]]`; `size-five` `[[5]]`.

- [ ] **Step 1: Update the failing count tests** — six projects; puzzle-solver stage list and three `backtracking` visualizations.

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py -q`.

- [ ] **Step 3: Author the project** per the spec.

- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py tests/test_content_references.py -q && make validate-content`; expect PASS ending `validated 38 reference solutions and 24 playground stages`.

- [ ] **Step 5: Commit**

```bash
git add content/playground/puzzle-solver backend/tests/test_playground_content.py backend/tests/test_api_playground.py
git commit -m "content: add puzzle solver project with backtracking stages" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 14: Tutor history reload (M9)

**Files:**
- Modify: `backend/app/services/playground_tutor.py`, `backend/app/schemas/playground.py`, `backend/app/api/playground.py`
- Modify: `frontend/src/hooks/usePlaygroundTutorStream.ts`
- Test: `backend/tests/test_playground_tutor.py`, `backend/tests/test_api_playground.py`, `frontend/src/components/playground/PlaygroundTutorPanel.test.tsx`

**Interfaces:**
- Backend: `PlaygroundTutorService.history(project_slug, stage_slug) -> list[PlaygroundTutorMessage rows]` — all rows for the stage oldest-first. `PlaygroundTutorMessageOut(role: str, content: str, created_at: datetime)` and `PlaygroundTutorHistoryOut(messages: list[...])`. `GET /api/playground/projects/{project}/stages/{stage}/messages` → `PlaygroundTutorHistoryOut`; unknown project/stage → 404; no provider dependency and **no 503** when the provider is disabled (it serves local rows).
- Frontend: `usePlaygroundTutorStream` performs a one-shot GET of the same path on mount and whenever the project/stage location changes, seeding `messages` with the returned rows oldest-first when the location has no messages yet and is not streaming; send/clear behavior is unchanged.

- [ ] **Step 1: Write the failing tests** — backend, in `test_api_playground.py`:

```python
def test_tutor_history_returns_rows_oldest_first():  # two chat calls with FakeProvider
    # GET messages → {"messages": [user, assistant, user, assistant]} oldest-first
def test_tutor_history_empty_and_unknown():          # fresh stage → []; unknown stage → 404
def test_tutor_history_disabled_provider_and_stage_scope():
    # DisabledProvider override → GET returns 200 (rows served); rows scoped to the
    # requested stage only; POST chat still 503s and persists nothing
```

In `test_playground_tutor.py` add `test_history_method_scoped_and_ordered`. Frontend, in `PlaygroundTutorPanel.test.tsx`: mock the GET returning one user + one assistant row → both render on mount without sending; `Clear` still DELETEs and empties; switching stage location refetches.

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_api_playground.py tests/test_playground_tutor.py -q`; `cd frontend && npm run test -- src/components/playground/PlaygroundTutorPanel.test.tsx`.

- [ ] **Step 3: Implement** the service method, schema models, GET route (order-independent of `projects/{project}` since the prefix differs), and the hook's mount-load.

- [ ] **Step 4: Verify** — backend tests + `ruff`/`mypy`; frontend `npm run test && npm run typecheck && npm run lint`; expect PASS with existing chat/clear tests unchanged.

- [ ] **Step 5: Commit**

```bash
git add backend/app/services/playground_tutor.py backend/app/schemas/playground.py backend/app/api/playground.py backend/tests frontend/src/hooks/usePlaygroundTutorStream.ts frontend/src/components/playground/PlaygroundTutorPanel.test.tsx
git commit -m "feat: reload playground tutor history per stage" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 15: Config-aware tutor disabled state (M9 frontend)

**Files:**
- Modify: `frontend/src/components/playground/PlaygroundTutorPanel.tsx`
- Test: `frontend/src/components/playground/PlaygroundTutorPanel.test.tsx`

**Interfaces:**
- Consumes: existing `useConfig()` hook (`Config.tutor_enabled`).
- Produces: when `config.data` is loaded and `tutor_enabled === false`, render the `data-testid="tutor-unavailable"` section immediately (same copy: "Tutor is not configured. Set OPENCODE_API_KEY or DSA_OPENAI_API_KEY to enable coaching.") without sending anything. The existing 503-error path is retained and shows the same state. `QUICK_PROMPTS` gains a fourth entry `"Help me debug my failing test."`.

- [ ] **Step 1: Write the failing tests** — mock `apiGet` for `/api/config`: `tutor_enabled: false` → `tutor-unavailable` rendered on mount and no chat request attempted; `tutor_enabled: true` → normal panel with all four quick prompts; keep the existing 503 rejection test passing (it renders the same state).

- [ ] **Step 2: Run tests to verify they fail** — `cd frontend && npm run test -- src/components/playground/PlaygroundTutorPanel.test.tsx`.

- [ ] **Step 3: Implement** the config check ahead of the error-based check.

- [ ] **Step 4: Verify** — `cd frontend && npm run test && npm run typecheck && npm run lint`; expect PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/playground/PlaygroundTutorPanel.tsx frontend/src/components/playground/PlaygroundTutorPanel.test.tsx
git commit -m "feat: show playground tutor unavailable state from config" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 16: Playground progress summary endpoint (M9 backend)

**Files:**
- Modify: `backend/app/services/playground.py`, `backend/app/schemas/playground.py`, `backend/app/api/playground.py`
- Test: `backend/tests/test_playground_progress.py`, `backend/tests/test_api_playground.py`

**Interfaces:**
- `@dataclass ProjectProgressView(slug, title, stages_total, stages_completed, started, completed)` and `@dataclass ProgressSummaryView(projects_started, projects_completed, stages_completed, stages_total, independent_completions, experiments_executed, comparisons_performed, hints_used, reference_views, total_attempts, projects: list[ProjectProgressView])`.
- `async def PlaygroundService.progress_summary(self) -> ProgressSummaryView` aggregating only `playground_*` rows: `experiments_executed` = `playground_attempts` rows with `kind` in (`run`, `trace`); `comparisons_performed` = rows with `kind = "compare"` (each comparison call adds one row per approach, so a pair adds two); `hints_used` = `playground_hint_reveals` rows; `reference_views` = stage-progress rows with `max_hint_level >= 5`; `independent_completions` = rows with `independent_completed`; `stages_completed` = rows with `completed_at`; `stages_total` = all registry stages; `total_attempts` = all `playground_attempts` rows; project started/completed as in `_summary`; `projects` in catalog order.
- Schemas `PlaygroundProgressProjectOut` and `PlaygroundProgressOut` (same fields, `projects: list[PlaygroundProgressProjectOut]`); `GET /api/playground/progress` → `PlaygroundProgressOut`.

- [ ] **Step 1: Write the failing tests** — in `test_playground_progress.py` add `test_progress_summary_counts_and_isolation`: starting from an empty DB record, in order, a failed `run` on `bfs`, a trace on `bfs`, a passing `submit` on `bfs`, one `compare_stage("route-planner", "dijkstra", "dijkstra", "bfs-hops", "weighted-city", 1)` call (both approaches), and hints 1→5 on `dfs`; then assert `experiments_executed == 2`, `comparisons_performed == 2`, `total_attempts == 5`, `hints_used == 5`, `reference_views == 1`, `stages_completed == 1`, `independent_completions == 1` (the un-hinted first submit), `projects_started == 1`, `projects_completed == 0`, and the `route-planner` project entry shows `stages_completed == 1, stages_total == 7, started is True, completed is False`; then query `Attempt`, `ProblemProgress`, `XpEvent`, `HintReveal`, and `Mistake` counts — all `0`. In `test_api_playground.py` add `test_progress_endpoint` (fresh app → all zeros and `projects` lists every project with `started is False`; after one hint the count is 1).

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_progress.py tests/test_api_playground.py -q`; expect FAIL.

- [ ] **Step 3: Implement** the views, the service aggregation (a handful of `select(...)` count queries; no writes), the schema models, and the route.

- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_progress.py tests/test_api_playground.py -q && .venv/bin/ruff check app && .venv/bin/mypy app`; expect PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/app/services/playground.py backend/app/schemas/playground.py backend/app/api/playground.py backend/tests/test_playground_progress.py backend/tests/test_api_playground.py
git commit -m "feat: add playground progress summary endpoint" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 17: Catalog progress panel (M9 frontend)

**Files:**
- Modify: `frontend/src/api/types.ts`, `frontend/src/hooks/playground.ts`, `frontend/src/components/playground/PlaygroundCatalog.tsx`
- Create: `frontend/src/components/playground/PlaygroundProgressPanel.tsx`
- Test: `frontend/src/components/playground/PlaygroundProgressPanel.test.tsx`, extend the catalog test in `frontend/src/pages/Playground.test.tsx`

**Interfaces:**
- Types: `PlaygroundProgressProject {slug, title, stages_total, stages_completed, started, completed}` and `PlaygroundProgress {projects_started, projects_completed, stages_completed, stages_total, independent_completions, experiments_executed, comparisons_performed, hints_used, reference_views, total_attempts, projects}`.
- Hook: `usePlaygroundProgress()` — `useQuery` key `["playground-progress"]`, `apiGet<PlaygroundProgress>("/api/playground/progress")`.
- `PlaygroundProgressPanel`: loading → `<p data-testid="progress-loading">Loading progress…</p>`; error → `<p role="alert">` with the message; when `total_attempts === 0 && stages_completed === 0` render `null`; otherwise `<section data-testid="playground-progress-summary">` with stat cards `progress-stages` (`{stages_completed}/{stages_total} stages`), `progress-experiments`, `progress-comparisons`, `progress-hints`, `progress-references`, `progress-attempts`, and one row per project `progress-project-{slug}` (`{title}: {stages_completed}/{stages_total}`).
- `PlaygroundCatalog` renders `<PlaygroundProgressPanel />` above the domain groups.

- [ ] **Step 1: Write the failing tests** — `PlaygroundProgressPanel.test.tsx` mocks `apiGet` for `/api/playground/progress`: fixture with activity → `playground-progress-summary` present, `progress-stages` shows `3/24 stages`, per-project rows render, `progress-comparisons` shows its count; fixture with `total_attempts: 0, stages_completed: 0` → renders nothing (query by testid is null); rejected `apiGet` → `role="alert"`; pending state shows `progress-loading` (render the component with a manually-pending query via a never-resolving mock). Extend the catalog page test: the summary section appears above the domain groups.

- [ ] **Step 2: Run tests to verify they fail** — `cd frontend && npm run test -- src/components/playground/PlaygroundProgressPanel.test.tsx src/pages/Playground.test.tsx`.

- [ ] **Step 3: Implement** the types, hook, panel, and catalog integration.

- [ ] **Step 4: Verify** — `cd frontend && npm run test && npm run typecheck && npm run lint`; expect PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/api/types.ts frontend/src/hooks/playground.ts frontend/src/components/playground/PlaygroundCatalog.tsx frontend/src/components/playground/PlaygroundProgressPanel.tsx frontend/src/components/playground/PlaygroundProgressPanel.test.tsx frontend/src/pages/Playground.test.tsx
git commit -m "feat: show playground progress summary in the catalog" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 18: Documentation and full verification (M9)

**Files:**
- Modify: `README.md`, `CLAUDE.md`

**Interfaces (content of the update):**
- README Playground section: **6 projects / 24 stages** — Route Planner (7, including `a-star`), Search Engine (4), Task Scheduler (3), Telemetry Lab (4), Budget Planner (3), Puzzle Solver (3); **6 comparison stages** (`dijkstra`, `a-star`, `linear-search`, `autocomplete`, `top-k`, `schedule`) with the pair table and the identical-results rule; comparison metrics now include median visited and median memory (theory and measurement still in separate columns; no universal claims); **8 visualization types** (`graph`, `tree`, `heap`, `list`, `stack`, `queue`, `dp_table`, `backtracking`) with the canonical state-key contract; new endpoints `GET .../stages/{stage}/messages` (history reload) and `GET /api/playground/progress`; the catalog progress panel. State the `make validate-content` expectation line verbatim.
- CLAUDE.md: project-state line (M7–M9 delivered 2026-12-19, counts as above); architecture lines gain the memory/visited metrics in `playground_traces.py`/comparison orchestration, the widened visualization literal, `playground_tutor.history` + the GET messages route, and the `/api/playground/progress` aggregation; domain rules gain "comparison approaches in a pair always return identical results; medians never argue wall-clock superiority" and "the progress summary reads only `playground_*` tables". Keep `CLAUDE-algorithm-playground.md` unchanged.

- [ ] **Step 1: Update the two docs** concisely; touch nothing unrelated and do not weaken existing domain rules.

- [ ] **Step 2: Run the complete gate**

```bash
make validate-content   # expect: validated 38 reference solutions and 24 playground stages
make check              # expect: ruff, mypy, pytest, oxlint, tsc, vitest all pass
```

- [ ] **Step 3: Manual smoke check (optional, recommended)** — `make dev-backend` + `make dev-frontend`: trace `a-star` on `detour-hint` (path highlighted, pq strip), compare `astar` vs `dijkstra-goal` (Same result verdict, differing Visited/Event columns), trace `balanced-stream` (stack cards top-first), `window-maximum` (front-left queue), `grid-routes` (table with current/deps cells), `queen-guards` (decision tree with pruned nodes), reopen a stage with prior coach messages (history restored), set the provider unconfigured (unavailable state without a request), and check the catalog progress panel; reload to confirm progress and history persist.

- [ ] **Step 4: Commit**

```bash
git add README.md CLAUDE.md
git commit -m "docs: document playground milestones 7-9" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Plan self-review notes

- Spec coverage: M7 A\* stage + pair + four additional pairs + visited/memory metrics (Tasks 1–6); M8 four visualization types with renderers and three new projects (Tasks 7–13); M9 tutor history, config-aware disabled state, progress endpoint and panel, docs (Tasks 14–18). No new tables anywhere.
- Review Focus pins: ids-fallback visited counts (Task 3), missing-heuristic A\* safety (Task 1, re-exercised by Task 2's pair), malformed-state tolerance per renderer (Tasks 8–10), progress isolation and exact counts (Task 16), disabled-provider history (Task 14), content-count updates in the same task as content (Tasks 1, 11, 12, 13).
- Count-test churn is deliberate and pinned: stages 13→14 (Task 1), 14→18 with projects 3→4 (Task 11), 18→21 with projects 4→5 (Task 12), 21→24 with projects 5→6 (Task 13). `make validate-content` expectations are stated per task.
- Comparison attempt rows: `compare_stage` writes one `PlaygroundAttempt` row per approach, so `comparisons_performed` counts rows, not calls; Task 16's test pins the exact arithmetic (`total_attempts == 5`, `comparisons_performed == 2` after one compare call).
- The plan leaves wording of statements/hints/overviews and visual polish to the implementer, per the design's §8; everything else — signatures, cases, state keys, medians, routes, testids — is pinned above.
