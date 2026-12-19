# Algorithm Playground (Milestones 3–6) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the Algorithm Playground with weighted graphs, Dijkstra, path reconstruction and an algorithm-comparison workflow (M3), a context-aware Playground tutor (M4), the Search Engine and Task Scheduler projects (M5), and a reusable multi-type visualization framework (M6) — all on the delivered Milestones 1–2 architecture.

**Architecture:** No redesign. M3 reuses `graph_visualization` (weighted payloads) and `TraceRunner` (a comparison = repeated traced runs of content-authored approach files over stage scenarios). M4 adds a `playground_tutor_messages` table, a `PlaygroundTutorService` reusing `TutorProvider` and the SSE event shape, and Playground prompt guardrails in `tutor_prompts.py`. M5 is content-driven: two new projects under `content/playground/` plus two visualization types (`tree`, `heap`) with server-side payload derivation from trace state. M6 generalizes frontend rendering into a `VisualizationCanvas` dispatch with shared trace-state parsing and adds the `list` (array/pointer) type.

**Tech Stack:** Python 3.12, FastAPI, SQLAlchemy async + SQLite, Pydantic, pytest; React + TypeScript, Vite, TanStack Query, custom SVG, Vitest. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-19-algorithm-playground-design.md` (§13 outlines M3–M6; §5–§11 architecture). Product guidance: `CLAUDE-algorithm-playground.md`.

## Global Constraints

- Do not modify existing mastery, XP, streak, hint-attribution, Attempt, mistake, quiz, or interview rules or tables; Playground writes only `playground_*` tables and awards no XP. M4 adds exactly one new table: `playground_tutor_messages`. Comparison runs record rows in the existing `playground_attempts` with `kind="compare"`.
- Hidden test inputs, expected values, actual values, and hidden error messages never leave the server — not in run, trace, comparison, or tutor responses, and never in any tutor prompt. Comparison datasets are stage scenarios (public content) only; comparison approach source code is never returned to the client.
- Student code runs only through the existing isolated subprocess model via `run_isolated` / `TraceRunner`; keep the `CodeRunner` interface intact. Caps unchanged: code ≤ 64 KiB, custom args ≤ 16 KiB, graph inputs ≤ 64 nodes, events 1–2000 (default `settings.playground_trace_limit = 500`).
- Tutor guardrails: no complete or pasteable implementation while the highest revealed hint level is below 5; never reveal more than the revealed hint level; one question at a time; the tutor is not authoritative for correctness; the reference appears in the prompt only when level 5 was revealed; 503 when the provider is disabled (`DisabledProvider`).
- Comparison methodology: identical dataset per pair, 1 unmeasured warm-up run + `runs` measured runs (1–10, default 5), report medians; theoretical complexity and measured runtime are shown separately; the UI carries a fixed no-universal-claims note. Tests assert counts/results, never wall-clock ordering.
- Content is original; never claim official LeetCode status. Every new stage reference and comparison approach file passes through the production runner (`make validate-content`). Every new stage has ≥ 2 visible and ≥ 2 hidden cases, hints exactly levels 1–4, and statement examples matching its visible cases.
- Weighted graph convention (M3): edges are undirected with positive `int` weights; weighted adjacency is `dict[str, dict[str, int]]`; `dijkstra` returns `dict[str, int]` for reachable nodes only (missing start → `{}`); `shortest_path` returns the node path including both endpoints or `[]`.
- Use `backend/.venv/bin/pytest`, `.venv/bin/ruff`, `.venv/bin/mypy` (`uv run` can exit 120 silently); frontend uses `npm run test`, `npm run typecheck`, `npm run lint`. `make check` and `make validate-content` are the gate; existing tests stay green.
- Every commit ends with the trailer `Co-Authored-By: Claude Code <noreply@anthropic.com>`.

## Review Focus

1. A weighted scenario or custom input whose adjacency values are not `{neighbor: weight}` dicts (e.g., plain lists, non-int weights) must not crash payload derivation, the runner, or the renderer; expect a clean 422 for genuinely malformed input and tolerant rendering otherwise. Pinned by `test_graph_visualization_rejects_malformed_weighted_input` (Task 1).
2. A comparison approach that raises, times out, or truncates its trace mid-run must report that approach's `status`/`truncated` without failing the whole comparison or losing the other approach's numbers. Pinned by `test_compare_reports_erroring_approach_without_losing_counts` (Task 3).
3. Tutor prompts must never contain hidden test inputs (e.g., the `"Z"` argument of the bfs `start-missing` case), hidden expected values, or `reference.py` unless level 5 was revealed; a 503 from a disabled provider must not persist any `playground_tutor_messages` row. Pinned by `test_context_hides_hidden_data_and_reference` (Task 8) and `test_chat_disabled_provider_503_persists_nothing` (Task 9).
4. A trace on a `tree`/`heap`/`list` stage whose events carry no usable state (no `tree_edges`, no `heap` array) or a malformed state value must render the playback with a fallback instead of crashing TracePlayer or React. Pinned by `test_tree_visualization_missing_state_returns_none` (Task 11) and `test_visualization_fallback_for_unknown_type` / `test_graph_visualizer_tolerates_malformed_state` (Task 15).
5. Content growth must not weaken hidden-case guarantees: each new stage ships ≥ 2 visible and ≥ 2 hidden cases and passes `make validate-content`; the catalog-stage-count tests are updated in the same task that adds stages, never by weakening other assertions. Pinned by `test_seed_playground_references_pass` and the count updates in Tasks 4, 5, 12, 13.

## File Structure

Backend:

- Modify `backend/app/playground/schema.py`, `backend/app/playground/loader.py` (comparison models + loading; visualization literals)
- Modify `backend/app/services/playground.py` (weighted/`tree`/`list` payload derivation, `compare_stage`)
- Create `backend/app/services/playground_tutor.py`; modify `backend/app/services/tutor_prompts.py`
- Modify `backend/app/api/playground.py`, `backend/app/schemas/playground.py`, `backend/app/api/deps.py`, `backend/app/main.py`, `backend/app/db/models.py`
- Tests: extend `test_playground_content.py`, `test_playground.py`, `test_api_playground.py`; create `test_playground_comparison.py`, `test_playground_tutor.py`

Content:

- Modify `content/playground/route-planner/` — add stages `weighted-graph`, `dijkstra`, `shortest-path`; `dijkstra` gains `comparison.yaml` + `compare/{dijkstra,bfs-hops}.py`
- Create `content/playground/search-engine/` — `linear-search`, `build-index`, `autocomplete`, `top-k`
- Create `content/playground/task-scheduler/` — `task-queue`, `cycle-detection`, `schedule`

Frontend:

- Modify `frontend/src/api/types.ts`, `frontend/src/hooks/playground.ts`, `frontend/src/components/playground/{TracePanel,PlaygroundWorkspace}.tsx`
- Create `frontend/src/components/playground/{ComparisonPanel,TreeVisualizer,HeapVisualizer,ListVisualizer,VisualizationCanvas,PlaygroundTutorPanel}.tsx` and `traceState.ts`
- Create `frontend/src/hooks/usePlaygroundTutorStream.ts`
- Tests: extend `GraphVisualizer.test.tsx`, `PlaygroundWorkspace.test.tsx`, `pages/Playground.test.tsx`; create the matching new component tests

Docs: `README.md`, `CLAUDE.md`.

Trace-state contract (canonical keys; renderers tolerate absence and coerce types):

- graph (M2): `visited: [id]`, `frontier: [id]`, `current: id | null`, `edge: [u, v] | null`.
- graph (M3 additions): `dist: {id: number}`, `pq: [[dist, id], ...]` in heap-array order, `path: [id, ...]` (final), `parent: {id: prev | null}`.
- tree (M5): `tree_nodes: [[id, label], ...]`, `tree_edges: [[parent, child, label], ...]`, `matches: [id]`, `current: id | null`.
- heap (M5): `heap: [[value, id], ...]` in array order, `popped: id | null`.
- list (M6): `current: id | null`, `matches: [id]`, `index: number | null`.

---

## Task 1: Weighted graph visualization payloads (M3 backend)

**Files:**
- Modify: `backend/app/services/playground.py` (`GraphView`, `graph_visualization`), `backend/app/schemas/playground.py` (`PlaygroundGraphOut`), `backend/app/api/playground.py` (`_visualization_out`)
- Test: `backend/tests/test_playground.py`

**Interfaces:**
- Consumes: `graph_visualization(stage, args) -> VisualizationView | None`, `MAX_GRAPH_NODES = 64`.
- Produces: `GraphView(nodes: list[str], edges: list[list[str]], weights: dict[str, dict[str, int]] = {})`; `PlaygroundGraphOut` gains `weights: dict[str, dict[str, int]] = {}`. From this task on, weighted inputs are accepted: adjacency `{node: {neighbor: int}}` and edge triples `[u, v, w]`; conflicting weights collapse to the minimum.

- [ ] **Step 1: Write the failing tests** — append to `tests/test_playground.py` (reuse its registry/stage fixtures; `bfs_stage = registry.stage("route-planner", "bfs")`):

```python
def test_graph_visualization_accepts_weighted_adjacency():
    view = graph_visualization(bfs_stage, [{"A": {"B": 5}, "B": {"A": 5, "C": 2}}, "A"])
    assert (view.type, view.graph.nodes, view.graph.edges) == ("graph", ["A", "B", "C"], [["A", "B"], ["B", "C"]])
    assert view.graph.weights == {"A": {"B": 5}, "B": {"A": 5, "C": 2}}

def test_graph_visualization_min_weight_on_conflict():
    assert graph_visualization(bfs_stage, [{"A": {"B": 7}, "B": {"A": 3}}, "A"]).graph.weights \
        == {"A": {"B": 3}, "B": {"A": 3}}

def test_graph_visualization_accepts_weighted_edge_triples():
    view = graph_visualization(bfs_stage, [[["A", "B", 4]], "A"])
    assert view.graph.edges == [["A", "B"]] and view.graph.weights == {"A": {"B": 4}, "B": {"A": 4}}

def test_graph_visualization_unweighted_weights_empty():
    assert graph_visualization(bfs_stage, [{"A": ["B"], "B": ["A"]}, "A"]).graph.weights == {}

def test_graph_visualization_rejects_malformed_weighted_input():
    with pytest.raises(PlaygroundInputError):
        graph_visualization(bfs_stage, [{"A": "B"}, "A"])            # neighbor not list/dict
    with pytest.raises(PlaygroundInputError):
        graph_visualization(bfs_stage, [{"A": {"B": "heavy"}}, "A"])  # non-int weight
```

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground.py -q`; expect FAIL (missing `weights`).

- [ ] **Step 3: Implement** — `GraphView` gains the defaulted `weights` field. In `graph_visualization`: the adjacency branch accepts neighbor values that are `dict` (iterate `items()`, each weight must be `isinstance(w, int) and not isinstance(w, bool)` else `PlaygroundInputError("edge weights must be integers")`) or list/tuple/set as today; the edge-list branch accepts length-2 and length-3 pairs (third element int). Record per-pair weights keeping the minimum on conflict and include them in `GraphView`. Map `weights` through `_visualization_out` and add the field to `PlaygroundGraphOut`.

- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground.py tests/test_api_playground.py -q && .venv/bin/ruff check app && .venv/bin/mypy app`; expect PASS with existing graph tests unchanged.

- [ ] **Step 5: Commit**

```bash
git add backend/app/services/playground.py backend/app/schemas/playground.py backend/app/api/playground.py backend/tests/test_playground.py
git commit -m "feat: support weighted graph payloads in playground visualization" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 2: Comparison content model and loader (M3 backend)

**Files:**
- Modify: `backend/app/playground/schema.py`, `backend/app/playground/loader.py`, `backend/app/schemas/playground.py`, `backend/app/api/playground.py`
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_api_playground.py`

**Interfaces:**
- Produces: `PlaygroundComparisonApproach(id: str, title: str, time_complexity: str, space_complexity: str, code: str = "")` (`code` loader-filled from the approach file, never in YAML); `PlaygroundStageMeta.comparison: list[PlaygroundComparisonApproach] = []`.
- Content layout: optional `stages/<stage>/comparison.yaml` (`approaches:` list of `{id, title, time_complexity, space_complexity}`); approach code in `stages/<stage>/compare/<id>.py`, each defining the stage `function_name`.
- `PlaygroundStageDetailOut.comparison: list[PlaygroundComparisonApproachOut(id, title, time_complexity, space_complexity)]` — no `code` is ever serialized to the client.

- [ ] **Step 1: Write the failing tests** — extend the `write_fixture` helper in `test_playground_content.py` with `comparison=False` kwarg: when true it writes `comparison.yaml` (approaches `alpha` and `beta`) and `compare/alpha.py`, `compare/beta.py` each `def double(n):\n    return n * 2`:

```python
def test_loads_stage_comparison():
    approaches = load_playground(root).projects["demo"].stages[0].meta.comparison
    assert [a.id for a in approaches] == ["alpha", "beta"]
    assert approaches[0].code == "def double(n):\n    return n * 2"
# each asserts pytest.raises(PlaygroundContentError, match=...):
def test_rejects_single_comparison_approach():   # one approach, match "approach"
def test_rejects_duplicate_comparison_ids():     # match "approach"
def test_rejects_missing_approach_file():        # compare/alpha.py removed, match "approach"
def test_rejects_orphan_compare_file():          # extra compare/gamma.py, match "compare"
def test_rejects_comparison_without_scenarios(): # comparison.yaml but no scenarios, match "scenario"
def test_rejects_approach_missing_function():    # file without `def double(`, match "function"
```

Also extend `test_stage_detail_hides_reference_and_unrevealed_hints` in `test_api_playground.py` with `assert data["comparison"] == []` (bfs has no comparison content yet).

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py -q`; expect FAIL (unknown kwarg / missing field).

- [ ] **Step 3: Implement** — `schema.py`: add the model and field. `loader.py`: after stage loading, when `comparison.yaml` exists: validate the approaches list (unique ids, non-empty strings); require `len(approaches) >= 2` (error mentions "approach"); require at least one scenario (error mentions "scenario"); for each approach read `compare/<id>.py` (missing/empty → error mentions "approach") and require `f"def {function_name}(" in source` (error mentions "function"); reject other files in `compare/` (error mentions "compare"); fill `code`. Add `PlaygroundComparisonApproachOut` and map `comparison` into the stage detail response.

- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py -q && .venv/bin/ruff check app && .venv/bin/mypy app`; expect PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/app/playground backend/app/schemas/playground.py backend/app/api/playground.py backend/tests/test_playground_content.py backend/tests/test_api_playground.py
git commit -m "feat: load playground comparison approaches from content" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 3: Comparison service and endpoint (M3 backend)

**Files:**
- Modify: `backend/app/services/playground.py`, `backend/app/api/playground.py`, `backend/app/schemas/playground.py`
- Test: `backend/tests/test_playground_comparison.py` (new), `backend/tests/test_api_playground.py`

**Interfaces:**
- Consumes: `TraceRunner.trace(code, function_name, args, event_limit, timeout_s) -> TraceResult`, `MAX_TRACE_EVENT_LIMIT`, `json_safe`, `stage.meta.comparison`, `stage.scenarios`, `PlaygroundAttempt`.
- Produces:
  - `class ApproachNotFoundError(Exception)`; `COMPARISON_NOTE = "Measured times are end-to-end subprocess times on this dataset; treat them as observations, not proof. Theoretical complexity is separate. No approach is universally faster."`
  - `@dataclass ApproachComparison(id, title, time_complexity, space_complexity, status: Literal["ok","error","timeout"], runs: int, median_ms: float, median_events: int, result: Any, truncated: bool)`
  - `@dataclass ComparisonOutcome(dataset_id, dataset_title, dataset_args: list[Any], approaches: list[ApproachComparison], note: str)`
  - `async def PlaygroundService.compare_stage(project_slug, stage_slug, approach_a: str, approach_b: str, dataset_id: str, runs: int = 5) -> ComparisonOutcome`
- Schemas: `PlaygroundCompareRequest(approach_a: str, approach_b: str, dataset_id: str, runs: int = Field(default=5, ge=1, le=10))`; `PlaygroundApproachResultOut(id, title, time_complexity, space_complexity, status, runs, median_ms, median_events, result, truncated)`; `PlaygroundComparisonOut(dataset_id, dataset_title, dataset_args, approaches, note)`.
- Semantics: `approach_a != approach_b` else `PlaygroundInputError`; unknown approach → `ApproachNotFoundError`, unknown dataset → `ScenarioNotFoundError`. Per approach: 1 unmeasured warm-up + `runs` measured `TraceRunner.trace` calls with `event_limit=MAX_TRACE_EVENT_LIMIT`, `timeout_s=settings.runner_timeout_s`. `median_events = statistics.median(measured len(events))`; `median_ms = statistics.median(measured duration_ms)`; `result = json_safe(last measured TraceResult.result)`; `status = "ok"` only when every measured run was ok, else that status; `truncated = any(truncated)`. Record one `PlaygroundAttempt` per approach: `kind="compare"`, `status`, `passed=0`, `total=0`, `trace_events=median_events`, `duration_ms=int(median_ms)`; never touch `last_code`, `last_pass_at`, or completion.

- [ ] **Step 1: Write the failing tests** — `test_playground_comparison.py` builds a fixture registry from `write_fixture(root, comparison=True)` plus a variant where `compare/beta.py` is `def double(n):\n    raise ValueError("boom")`; a `PlaygroundService` on a temp DB as in `test_playground_progress.py`:

```python
def test_compare_reports_counts_and_medians():
    outcome = asyncio.run(service.compare_stage("demo", "intro", "alpha", "beta", "first", 5))
    assert outcome.dataset_args == [2]                    # fixture first visible case
    alpha = outcome.approaches[0]
    assert (alpha.status, alpha.runs) == ("ok", 5)
    assert alpha.median_events > 0 and alpha.median_ms > 0
    assert alpha.result == 4 and alpha.truncated is False
    assert COMPARISON_NOTE in outcome.note

def test_compare_event_counts_are_deterministic():        # two identical calls, median_events equal
def test_compare_reports_erroring_approach_without_losing_counts():
    # approaches[1].status == "error" and approaches[0].status == "ok" in the same outcome
def test_compare_rejects_unknown_approach_and_dataset():  # "gamma" -> ApproachNotFoundError; "nope" -> ScenarioNotFoundError
def test_compare_rejects_same_approach_twice():           # alpha/alpha -> PlaygroundInputError
def test_compare_runs_out_of_range():                     # runs 0 and 11 -> PlaygroundInputError
def test_compare_records_attempts_and_touches_nothing_else():
    # exactly 2 PlaygroundAttempt rows with kind="compare"; stage not completed; last_code None;
    # counts of Attempt/ProblemProgress/XpEvent/HintReveal/Mistake all 0
```

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_comparison.py -q`; expect FAIL (`ImportError: ApproachNotFoundError`).

- [ ] **Step 3: Implement `compare_stage`** in `playground.py` per the semantics block (validation, warm-up + measured loop, medians, attempt rows, commit, return).

- [ ] **Step 4: Add the endpoint** — `POST /api/playground/projects/{project}/stages/{stage}/compare` → `PlaygroundComparisonOut`; map `KeyError`/`ApproachNotFoundError`/`ScenarioNotFoundError` → 404 and `PlaygroundInputError`/`ValueError` → 422. In `test_api_playground.py` add `test_compare_endpoint_validation`: unknown stage → 404; unknown approach → 404; `runs: 0` → 422; same approach twice → 422.

- [ ] **Step 5: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_comparison.py tests/test_api_playground.py -q && .venv/bin/ruff check app && .venv/bin/mypy app`; expect PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/app/services/playground.py backend/app/api/playground.py backend/app/schemas/playground.py backend/tests/test_playground_comparison.py backend/tests/test_api_playground.py
git commit -m "feat: compare playground approaches on shared datasets" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 4: Route Planner content — `weighted-graph` stage (M3 content)

**Files:**
- Create: `content/playground/route-planner/stages/weighted-graph/{stage.yaml,statement.md,hints.yaml,tests.yaml,starter.py,reference.py}`
- Modify: `content/playground/route-planner/project.yaml` (stages, algorithms, `estimated_minutes: 150`), `overview.md`
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_content_references.py`, `backend/tests/test_api_playground.py`

**Interfaces:**
- Consumes: loader validation (Task 2 style), `stage_case_specs`, `SubprocessRunner`.
- Produces: stage `weighted-graph` at `order: 4`; `project.yaml` `stages: [graph-representation, bfs, dfs, weighted-graph, dijkstra, shortest-path]` (`dijkstra`/`shortest-path` directories are added by Task 5; author `project.yaml` with all six slugs only in Task 5 — in this task append only `weighted-graph`).

Content spec — `build_weighted_adjacency(connections: list[list]) -> dict[str, dict[str, int]]`, `visualization: null`, no scenarios, `time_complexity: O(E)`, `space_complexity: O(V + E)`:
- Every connection is `[u, v, w]`, an undirected road with positive int weight `w`; every endpoint appears as a key; neighbors are `dict[str, int]`.
- Duplicate identical roads count once; the same pair with different weights keeps the **smallest** weight; self-loops add no edge; empty input → `{}`.
- Visible cases: `single-road` `[[["A","B",5]]] → {"A":{"B":5},"B":{"A":5}}`; `two-roads` `[[["A","B",5],["B","C",2]]] → {"A":{"B":5},"B":{"A":5,"C":2},"C":{"B":2}}`.
- Hidden cases: `empty` `[[]] → {}`; `duplicate-road` `[[["A","B",5],["B","A",5]]] → {"A":{"B":5},"B":{"A":5}}`; `conflicting-weights` `[[["A","B",7],["A","B",3]]] → {"A":{"B":3},"B":{"A":3}}`; `self-loop` `[[["A","A",2],["A","B",1]]] → {"A":{"B":1},"B":{"A":1}}`; `isolated-pair` `[[["C","D",4]]] → {"C":{"D":4},"D":{"C":4}}`; `triangle` `[[["A","B",1],["B","C",2],["A","C",10]]] → {"A":{"B":1,"C":10},"B":{"A":1,"C":2},"C":{"A":10,"B":2}}`.
- `hints.yaml` levels 1–4 (direction → data structure → algorithm steps → pseudocode). `statement.md` original prose whose examples match the visible cases exactly. `starter.py` skeleton with TODOs; `reference.py` working implementation (may import `emit_event`; it is a no-op in normal runs).

- [ ] **Step 1: Update the count tests first (they must fail before content exists)**

In `test_playground_content.py`, change `test_loads_route_planner_content` to assert four ordered stages ending `weighted-graph`. In `test_api_playground.py`, change `test_catalog_and_project_detail` to `stages_total == 4` and `resume_stage_slug == "graph-representation"` (unchanged). In `test_content_references.py` no change (it loops stages dynamically).

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py -q`; expect FAIL (only 3 stages).

- [ ] **Step 3: Author the content** per the spec above (also update `overview.md` to mention weighted roads and the coming Dijkstra stage, and `project.yaml` `algorithms: [Adjacency list, Breadth-first search, Depth-first search, Weighted graphs]`).

- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py -q && make validate-content`; expect PASS and the output ends `validated 38 reference solutions and 4 playground stages`.

- [ ] **Step 5: Commit**

```bash
git add content/playground/route-planner backend/tests/test_playground_content.py backend/tests/test_api_playground.py
git commit -m "content: add weighted-graph stage to route planner" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 5: Route Planner content — `dijkstra` and `shortest-path` stages (M3 content)

**Files:**
- Create: `content/playground/route-planner/stages/dijkstra/*` (incl. `scenarios.yaml`, `comparison.yaml`, `compare/{dijkstra.py,bfs-hops.py}`)
- Create: `content/playground/route-planner/stages/shortest-path/*` (incl. `scenarios.yaml`)
- Modify: `content/playground/route-planner/project.yaml` (six-stage list, `algorithms` adds `Dijkstra, Priority queues, Shortest path`), `overview.md`
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_content_references.py`, `backend/tests/test_api_playground.py`

**Interfaces:**
- Consumes: Task 1 weighted payloads, Task 2 comparison loader, Task 3 compare endpoint.
- Produces: two `visualization: graph` stages whose references emit the M3 state keys `dist`, `pq`, `path`, `parent` (consumed by Task 6's renderer); the `dijkstra` comparison pair consumed by Task 7's panel.

**Stage `dijkstra`** (`order: 5`, `dijkstra(graph: dict[str, dict[str, int]], start: str) -> dict[str, int]`, `time_complexity: O((V + E) log V)`, `space_complexity: O(V)`, `visualization: graph`):
- Shortest weighted distance from `start` to every **reachable** node (start itself 0); missing start → `{}`; neighbors processed in adjacency-dict order; heap entries are `(distance, counter, node)` with an incrementing counter so equal distances pop FIFO.
- Reference emits `heap_push`, `heap_pop`, `edge_relaxed`, `dist_updated`, `complete` events with `state={"visited": [...], "frontier": [...], "dist": {...}, "pq": [[d, node], ...], "current": node | None, "edge": [u, v] | None}` (`pq` is the actual heapq array order; `frontier` lists the node ids currently in the heap).
- Visible: `two-routes` `[{"A":{"B":1,"C":4},"B":{"A":1,"C":2},"C":{"A":4,"B":2}}, "A"] → {"A":0,"B":1,"C":3}`; `line-weighted` `[{"A":{"B":2},"B":{"A":2,"C":3},"C":{"B":3}}, "A"] → {"A":0,"B":2,"C":5}`.
- Hidden: `start-missing` `[{"A":{"B":1},"B":{"A":1}}, "Z"] → {}`; `cheaper-longer` `[{"A":{"B":1,"C":10},"B":{"A":1,"C":1,"D":1},"C":{"A":10,"D":1},"D":{"B":1,"C":1}}, "A"] → {"A":0,"B":1,"C":2,"D":2}`; `isolated-start` `[{"A":{},"B":{"C":1},"C":{"B":1}}, "A"] → {"A":0}`; `direct-vs-detour` `[{"S":{"A":2,"B":5},"A":{"S":2,"B":1,"T":4},"B":{"S":5,"A":1,"T":1},"T":{"A":4,"B":1}}, "S"] → {"S":0,"A":2,"B":3,"T":4}`; `cycle-weights` `[{"A":{"B":3},"B":{"A":3,"C":1},"C":{"B":1,"A":7}}, "A"] → {"A":0,"B":3,"C":4}`; `empty-graph` `[{}, "A"] → {}`.
- Scenarios: `weighted-city` (the `two-routes` graph), `detour` (the `direct-vs-detour` graph), `sparse-island` (the `isolated-start` graph), each with a short original description.
- `comparison.yaml`: `dijkstra` (`Dijkstra (heapq)`, `O((V + E) log V)`, `O(V)`) and `bfs-hops` (`BFS hop count`, `O(V + E)`, `O(V)`). `compare/dijkstra.py` is the stage reference logic; `compare/bfs-hops.py` is a BFS over the same weighted adjacency ignoring weights (returns hop counts as `dict[str, int]`, emitting plain `dequeue`/`edge_examined`/`complete` events). Their results legitimately differ when weights vary — the comparison panel (Task 7) shows both results.

**Stage `shortest-path`** (`order: 6`, `shortest_path(graph: dict[str, dict[str, int]], start: str, goal: str) -> list[str]`, `time_complexity: O((V + E) log V)`, `space_complexity: O(V)`, `visualization: graph`):
- Dijkstra with a `parent` map; returns the path including both endpoints; `[]` when `start`/`goal` is missing or unreachable; `start == goal` on an existing node → `[start]`. All test graphs pin **unique** shortest paths so tie-breaking never matters.
- Reference emits the `dijkstra` events plus `parent` in `state` and a final `path_completed` event with `state.path`.
- Visible: `direct-road` `[{"A":{"B":3},"B":{"A":3}}, "A", "B"] → ["A","B"]`; `through-mid` `[{"A":{"B":1},"B":{"A":1,"C":2},"C":{"B":2}}, "A", "C"] → ["A","B","C"]`.
- Hidden: `start-goal-missing` `[{"A":{"B":1},"B":{"A":1}}, "A", "Z"] → []`; `unreachable` `[{"A":{"B":1},"B":{"A":1},"C":{"D":1},"D":{"C":1}}, "A", "D"] → []`; `cheaper-detour` `[{"A":{"C":10,"B":1},"B":{"A":1,"C":1},"C":{"A":10,"B":1}}, "A", "C"] → ["A","B","C"]`; `same-start-goal` `[{"A":{"B":1},"B":{"A":1}}, "A", "A"] → ["A"]`; `weighted-fork` `[{"S":{"A":2,"B":1},"A":{"S":2,"T":4},"B":{"S":1,"T":1},"T":{"A":4,"B":1}}, "S", "T"] → ["S","B","T"]`; `empty-graph` `[{}, "A", "B"] → []`.
- Scenarios: `cross-town` (`through-mid` graph, `"A"`, `"C"`), `fork` (`weighted-fork` graph, `"S"`, `"T"`).

Also: `hints.yaml` 1–4 per stage; `starter.py` skeletons with TODOs and an `emit_event` comment showing the stage's state keys; statements with examples matching visible cases; add `test_loads_route_planner_dijkstra_comparison` to `test_playground_content.py` asserting `[a.id for a in dijkstra_stage.meta.comparison] == ["dijkstra", "bfs-hops"]`; update the stage counts to six (`test_loads_route_planner_content`, `test_catalog_and_project_detail`) and add an API test `test_compare_endpoint_on_dijkstra_stage` (post `{approach_a: "dijkstra", approach_b: "bfs-hops", dataset_id: "weighted-city", runs: 3}` → both approaches `status == "ok"`, `median_events > 0`, `approaches[0].result == {"A":0,"B":1,"C":3}`, `approaches[1].result == {"A":0,"B":1,"C":2}`; no timing assertions).

- [ ] **Step 1: Update the failing count tests** (six stages; `make validate-content` expectation is set in Step 4).
- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py -q`.
- [ ] **Step 3: Author both stages, scenarios, comparison pair, and project metadata** per the spec above.
- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py tests/test_content_references.py -q && make validate-content`; expect output ends `validated 38 reference solutions and 6 playground stages`.
- [ ] **Step 5: Commit**

```bash
git add content/playground/route-planner backend/tests/test_playground_content.py backend/tests/test_api_playground.py
git commit -m "content: add dijkstra and shortest-path stages with comparison pair" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 6: GraphVisualizer — distances, priority queue, path, weights (M3 frontend)

**Files:**
- Modify: `frontend/src/api/types.ts` (`PlaygroundGraph.weights?: Record<string, Record<string, number>>`)
- Modify: `frontend/src/components/playground/GraphVisualizer.tsx`
- Test: `frontend/src/components/playground/GraphVisualizer.test.tsx`

**Interfaces:**
- Consumes: the M3 state keys (`dist`, `pq`, `path`, `edge` weights from the payload). Existing `GraphVisualizer({ graph, event })` props and `data-testid` contract stay.
- Produces (additive rendering; absent keys change nothing, so BFS/DFS traces render exactly as before):
  - `dist`: a small label under each node that has a distance — `<text data-testid="dist-{id}">` showing the number.
  - `pq`: below the SVG, a strip `data-testid="pq-display"` with one `data-testid="pq-entry-{i}"` per `[dist, id]` entry, shown in the given (heap-array) order, plus a "Priority queue" legend label. Empty/absent `pq` → no strip.
  - `path`: consecutive pairs in `state.path` mark their edges `data-path="true"` (gold stroke) and their nodes gain `data-in-path="true"`; a path node keeps its visited/frontier status otherwise.
  - `weights`: when `graph.weights` has an entry for an edge, render a small midpoint label `<text data-testid="weight-{u}-{v}">` for it.

- [ ] **Step 1: Write the failing tests** — append to `GraphVisualizer.test.tsx`:

```tsx
function dijkstraEvent(state: Record<string, unknown>): TraceEvent {
  return { step: 1, type: "heap_pop", ids: [], changes: {}, state, explanation: "" };
}

test("renders distance labels from state.dist", () => {
  render(<GraphVisualizer graph={G} event={dijkstraEvent({ dist: { A: 0, B: 3 } })} />);
  expect(screen.getByTestId("dist-A").textContent).toBe("0");
  expect(screen.queryByTestId("dist-C")).toBeNull();
});

test("renders priority queue entries in given order", () => {
  render(<GraphVisualizer graph={G} event={dijkstraEvent({ pq: [[1, "B"], [4, "C"]] })} />);
  expect(screen.getByTestId("pq-display")).toBeInTheDocument();
  expect(screen.getAllByTestId(/pq-entry-/).map((el) => el.textContent))
    .toEqual(expect.arrayContaining([expect.stringContaining("B")]));
});

test("marks edges along state.path", () => {
  render(<GraphVisualizer graph={G} event={dijkstraEvent({ path: ["A", "B"] })} />);
  expect(screen.getByTestId("edge-A-B")).toHaveAttribute("data-path", "true");
  expect(screen.getByTestId("edge-B-C")).toHaveAttribute("data-path", "false");
});

test("renders edge weight labels", () => {
  render(<GraphVisualizer graph={{ ...G, weights: { A: { B: 5 }, B: { A: 5 } } }} event={null} />);
  expect(screen.getByTestId("weight-A-B").textContent).toBe("5");
});

test("absent dijkstra keys render nothing new", () => {
  render(<GraphVisualizer graph={G} event={dijkstraEvent({})} />);
  expect(screen.queryByTestId("pq-display")).toBeNull();
  expect(screen.queryByTestId(/dist-/)).toBeNull();
});
```

(`G` is the existing fixture `{nodes: ["A","B","C"], edges: [["A","B"],["B","C"]]}`; coerce `dist`/`pq` defensively — only number/string pairs render.)

- [ ] **Step 2: Run tests to verify they fail** — `cd frontend && npm run test -- src/components/playground/GraphVisualizer.test.tsx`.
- [ ] **Step 3: Implement** the four additive renderings inside `GraphVisualizer.tsx` (parse with `Array.isArray`/`typeof` guards; no behavior change when keys are missing).
- [ ] **Step 4: Verify** — `cd frontend && npm run test -- src/components/playground && npm run typecheck && npm run lint`; expect PASS (existing tests unchanged).
- [ ] **Step 5: Commit**

```bash
git add frontend/src/api/types.ts frontend/src/components/playground/GraphVisualizer.tsx frontend/src/components/playground/GraphVisualizer.test.tsx
git commit -m "feat: render dijkstra distances, priority queue, path, and weights" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 7: Comparison panel (M3 frontend)

**Files:**
- Modify: `frontend/src/api/types.ts` (`PlaygroundComparisonApproach`, `PlaygroundApproachResult`, `PlaygroundComparisonResult`; `PlaygroundStageDetail.comparison: PlaygroundComparisonApproach[]`)
- Modify: `frontend/src/hooks/playground.ts` (`useComparePlaygroundStage(projectSlug, stageSlug)` → `mutateAsync({approachA, approachB, datasetId, runs})` posting `{approach_a, approach_b, dataset_id, runs}`; invalidates playground queries)
- Create: `frontend/src/components/playground/ComparisonPanel.tsx`
- Modify: `frontend/src/components/playground/PlaygroundWorkspace.tsx` (render the panel below `TracePanel` when `stage.comparison.length > 0`)
- Test: `frontend/src/components/playground/ComparisonPanel.test.tsx`, extend `PlaygroundWorkspace.test.tsx`

**Interfaces:**
- `ComparisonPanel({ stage }: { stage: PlaygroundStageDetail })`:
  - Two `<select aria-label="Approach A|B">` (default the two distinct first approaches), a dataset `<select aria-label="Dataset">` over `stage.scenarios` (default first), a runs `<select aria-label="Runs">` (`1,3,5,10`, default 5), and a `Compare` button (disabled while pending).
  - Results: per approach a row `data-testid="comparison-row-{id}"` showing title, `time_complexity` + `space_complexity` in a separate "Theory" column, and measured `median_ms`/`median_events` in a separate "Measured" column; a `data-testid="comparison-verdict"` line: "Same result" when both approaches' `JSON.stringify(result)` match, else "Different results"; `status !== "ok"` rows show the status; `truncated` rows append "(truncated)".
  - Always render `data-testid="comparison-note"` with the response `note`. Show request errors in `<p role="alert">`. Never render approach source code (the API does not return it).

- [ ] **Step 1: Write the failing tests** — `ComparisonPanel.test.tsx` mocks `apiPost` (as `PlaygroundWorkspace.test.tsx` does) with a fixture stage (`scenarios: [{id: "weighted-city", ...}]`, `comparison: [dijkstra, bfs-hops]` approaches) and a fixture response:

```tsx
test("posts compare with selected approaches, dataset, and runs", () => {
  // select Approach B = bfs-hops, Runs = 3, click Compare
  // expect POST .../stages/dijkstra/compare with {approach_a: "dijkstra", approach_b: "bfs-hops", dataset_id: "weighted-city", runs: 3}
});
test("renders theory and measured columns and verdict", () => {
  // rows show "O((V + E) log V)" and the median numbers; verdict "Different results" for differing results
});
test("renders note and error state", () => {
  // note text rendered; rejected apiPost -> role="alert" message
});
```

Extend `PlaygroundWorkspace.test.tsx`: `test_workspace_renders_comparison_panel_when_available` — a stage fixture with non-empty `comparison` shows the panel; the bfs fixture (empty `comparison`) does not.

- [ ] **Step 2: Run tests to verify they fail** — `cd frontend && npm run test -- src/components/playground/ComparisonPanel.test.tsx src/components/playground/PlaygroundWorkspace.test.tsx`.
- [ ] **Step 3: Implement** types, hook, panel, and workspace integration.
- [ ] **Step 4: Verify** — `cd frontend && npm run test && npm run typecheck && npm run lint`; expect PASS.
- [ ] **Step 5: Commit**

```bash
git add frontend/src/api/types.ts frontend/src/hooks/playground.ts frontend/src/components/playground/ComparisonPanel.tsx frontend/src/components/playground/ComparisonPanel.test.tsx frontend/src/components/playground/PlaygroundWorkspace.tsx frontend/src/components/playground/PlaygroundWorkspace.test.tsx
git commit -m "feat: add playground algorithm comparison panel" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 8: Playground tutor table, prompts, and service (M4 backend)

**Files:**
- Modify: `backend/app/db/models.py` (`PlaygroundTutorMessage`)
- Modify: `backend/app/services/tutor_prompts.py`
- Create: `backend/app/services/playground_tutor.py`
- Test: `backend/tests/test_playground_tutor.py` (new)

**Interfaces:**
- Model `PlaygroundTutorMessage(id, project_slug indexed, stage_slug, role: str(16), content: Text, created_at)` — mirrors `TutorMessage` (created by `create_all`).
- `tutor_prompts.py`:
  - `PLAYGROUND_GUARDRAILS = """You are a Socratic coach inside the DSA Academy Algorithm Playground, working with an experienced developer on one stage of a hands-on project. Never condescend.
- Never provide a complete or pasteable implementation while the highest revealed hint level is below 5; guide with questions, direction, and pseudocode at most.
- Never reveal more than the highest hint level already revealed. At hint level 5 you may discuss the reference solution and its trade-offs.
- Never invent, reveal, or guess hidden tests. Deterministic tests decide correctness; you are not authoritative about whether code passes.
- Ask one meaningful question at a time; keep replies under roughly 150 words.
- Prefer suggesting experiments (scenarios, input shapes, edge cases) over handing over answers."""`
  - `render_playground_system_prompt(*, project_title: str, domain: str, stage: PlaygroundStage, max_hint_level: int, code: str, attempts: list[dict] | None, scenario_summary: str | None) -> str` — sections in order: `PLAYGROUND_GUARDRAILS`; `# Project` (title + domain); `# Stage` (title, objective, statement truncated to 4000 chars, constraints); `# Entry point` (`function_name(params) -> return_type`, time/space complexity); `# Revealed hints (never exceed level N)` (hint texts with `level <= max_hint_level`, else "(none revealed)"); `# Student's current code` (code ≤ 4000 chars in a ```python block); `# Recent attempts` (one line per attempt `kind status passed/total`, or "No attempts yet."); `# Current experiment` (`scenario_summary` or "No scenario selected yet."); and, only when `max_hint_level >= 5`, a `# Reference solution (already revealed to the student)` section with `stage.reference_code`.
- `playground_tutor.py`:
  - `@dataclass PlaygroundTutorContext(system: str, messages: list[dict[str, str]])`
  - `def build_playground_context(project: PlaygroundProject, stage: PlaygroundStage, max_hint_level: int, code: str, attempts: list[dict] | None, scenario_summary: str | None, history: list[dict[str, str]], max_tokens: int) -> PlaygroundTutorContext` — pure; system truncated to `max_tokens * 4`; history keeps the last 12 messages, each content truncated to 1500 chars, roles filtered to `user`/`assistant`.
  - `class PlaygroundTutorService(session: AsyncSession, playground: PlaygroundRegistry, provider: TutorProvider, max_context_tokens: int = 6000)`:
    - `async def stream(self, project_slug: str, stage_slug: str, code: str, message: str, scenario_id: str | None = None) -> AsyncIterator[dict[str, object]]` — mirrors `TutorService.stream`: resolve stage (`KeyError` bubbles); resolve `scenario_id` to `"{title}: {description}; args={json}"` or `None` (unknown id → `KeyError`); load the last 12 `playground_tutor_messages` rows for (project, stage) oldest-first; load the last 5 `PlaygroundAttempt` rows for the stage; persist the user message; stream provider deltas as `{"type": "delta", "text": chunk}`; persist the assistant reply; yield `{"type": "done"}`; any exception → `{"type": "error", "message": str(exc)}`.
    - `async def clear(self, project_slug: str, stage_slug: str) -> None` — delete that stage's rows.

- [ ] **Step 1: Write the failing tests** — `test_playground_tutor.py` uses the real seed content registry, a temp SQLite DB, and:

```python
class FakeProvider:
    def __init__(self) -> None:
        self.calls: list[tuple[str, list[dict[str, str]]]] = []
    async def stream(self, system, messages):
        self.calls.append((system, messages))
        yield "Think about "
        yield "the heap."
```

```python
def test_stream_persists_user_and_assistant_messages():
    # collect events from service.stream("route-planner", "bfs", "def bfs...", "Why is my order wrong?", "city-center")
    # events == [delta, delta, done]; two PlaygroundTutorMessage rows (user, assistant) for ("route-planner", "bfs")

def test_context_hides_hidden_data_and_reference():
    # run one stream with FakeProvider, then inspect provider.calls[0][0] (the system prompt):
    # contains "Breadth-first search", the bfs objective, 'city-center', and the student code
    # does NOT contain '"Z"' (hidden start-missing input), 'start-missing', or 'empty-graph'
    # does NOT contain the reference body; after PlaygroundService.reveal_hint(..., 5) a second
    # stream's system DOES contain the reference code

def test_history_is_scoped_to_stage():
    # chat on bfs, then chat on dfs: dfs system history contains only the dfs message

def test_clear_deletes_stage_messages():   # rows removed for that stage only
def test_unknown_scenario_raises_keyerror():
def test_prompt_carries_playground_guardrails():  # contains "one meaningful question" and "not authoritative"
```

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_tutor.py -q`; expect FAIL (`ModuleNotFoundError`).
- [ ] **Step 3: Implement** the model, prompt builder, and service per the interfaces (reuse `hint_text`-style selection via `stage.hints` levels ≤ max, and the existing `_aware` datetime pattern only if needed).
- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_tutor.py tests/test_tutor.py -q && .venv/bin/ruff check app && .venv/bin/mypy app`; expect PASS (existing tutor tests untouched).
- [ ] **Step 5: Commit**

```bash
git add backend/app/db/models.py backend/app/services/tutor_prompts.py backend/app/services/playground_tutor.py backend/tests/test_playground_tutor.py
git commit -m "feat: add playground tutor context and streaming service" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 9: Playground tutor endpoints (M4 backend)

**Files:**
- Modify: `backend/app/schemas/playground.py` (`PlaygroundTutorChatRequest(message: str, code: str = "", scenario_id: str | None = None)`)
- Modify: `backend/app/api/playground.py`, `backend/app/api/deps.py` (`get_playground_tutor_service`)
- Test: `backend/tests/test_api_playground.py`

**Interfaces:**
- `POST /api/playground/projects/{project}/stages/{stage}/chat` — SSE `StreamingResponse` (`media_type="text/event-stream"`), events `data: {json}\n\n` with the existing tutor event shapes (`delta`, `done`, `error`). 404 unknown stage/scenario; **503** when `isinstance(provider, DisabledProvider)` (message "playground tutor is not configured").
- `DELETE /api/playground/projects/{project}/stages/{stage}/messages` → 204.

- [ ] **Step 1: Write the failing tests** (override `get_tutor_provider` with `FakeProvider` the way `tests/test_tutor.py` does):

```python
def test_chat_streams_and_persists():        # POST chat → streamed body contains "delta" and "done"; 2 rows in playground_tutor_messages
def test_chat_unknown_stage_404():           # POST chat on /stages/nope → 404
def test_chat_unknown_scenario_404():        # scenario_id "nope" → 404, no rows persisted
def test_chat_disabled_provider_503_persists_nothing():  # DisabledProvider override → 503; PlaygroundTutorMessage count == 0
def test_clear_messages_204():               # DELETE → 204 and rows gone
```

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_api_playground.py -q`.
- [ ] **Step 3: Implement** the two endpoints and the dependency; wire `get_playground_tutor_service` in `deps.py` (session + playground registry + provider + `settings.tutor_max_context_tokens`); `main.py` needs no new router wiring (the playground router is already included).
- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_api_playground.py tests/test_playground_tutor.py -q && .venv/bin/ruff check app && .venv/bin/mypy app`; expect PASS.
- [ ] **Step 5: Commit**

```bash
git add backend/app/api/playground.py backend/app/api/deps.py backend/app/schemas/playground.py backend/tests/test_api_playground.py
git commit -m "feat: expose playground tutor chat and clear endpoints" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 10: Playground tutor panel (M4 frontend)

**Files:**
- Create: `frontend/src/hooks/usePlaygroundTutorStream.ts`
- Create: `frontend/src/components/playground/PlaygroundTutorPanel.tsx`
- Modify: `frontend/src/components/playground/TracePanel.tsx` (optional `onScenarioChange?: (id: string | null) => void`, called on selection change)
- Modify: `frontend/src/components/playground/PlaygroundWorkspace.tsx` (track the current scenario id and render the tutor panel in the brief column under `HintLadder`)
- Modify: `frontend/src/api/types.ts` (no new types needed beyond the chat events)
- Test: `frontend/src/components/playground/PlaygroundTutorPanel.test.tsx`, extend `PlaygroundWorkspace.test.tsx`

**Interfaces:**
- `usePlaygroundTutorStream(projectSlug: string, stageSlug: string)` — mirrors `useTutorStream` but streams to `/api/playground/projects/${projectSlug}/stages/${stageSlug}/chat` with body `{message, code, scenario_id}` and `clear()` DELETEs `.../messages`. Returns `{messages, send, clear, streaming, error}`.
- `PlaygroundTutorPanel({ projectSlug, stageSlug, code, scenarioId }: {...})` — header "Stage coach" + `Clear`; quick prompts `"Explain what my code is doing wrong."`, `"Suggest an experiment for this stage."`, `"Why is my result wrong?"`; input + Send disabled while `streaming`; streaming assistant text rendered with `ReactMarkdown` + `remark-gfm`; `role="alert"` error line; when the request fails with a message containing "not configured", render the disabled state `data-testid="tutor-unavailable"`: "Tutor is not configured. Set OPENCODE_API_KEY or DSA_OPENAI_API_KEY to enable coaching." (same copy as `TutorPanel`); a copy line stating what is sent (project, stage, revealed hints, your code, visible results, current scenario, recent messages).

- [ ] **Step 1: Write the failing tests** — mock `streamSse` (as `TutorPanel` tests do):

```tsx
test("sends chat with code and scenario id", () => {
  // render with code "def bfs..." scenarioId "city-center"; type + Send
  // expect streamSse called with the chat path and body {message, code, scenario_id: "city-center"}
});
test("renders streamed deltas and done", () => { /* invoke onEvent delta twice + done; text appears; input re-enabled */ });
test("renders unavailable state on 503", () => { /* streamSse rejects with Error("tutor is not configured"); testid tutor-unavailable shown */ });
test("clear deletes messages", () => { /* mock fetch DELETE .../messages; messages cleared */ });
```

Extend `PlaygroundWorkspace.test.tsx`: `test_workspace_shows_tutor_panel_and_tracks_scenario` — panel present; changing the Trace scenario select updates the scenario id posted on the next chat (assert via the streamSse mock).

- [ ] **Step 2: Run tests to verify they fail** — `cd frontend && npm run test -- src/components/playground/PlaygroundTutorPanel.test.tsx src/components/playground/PlaygroundWorkspace.test.tsx`.
- [ ] **Step 3: Implement** hook, panel, TracePanel callback, workspace wiring.
- [ ] **Step 4: Verify** — `cd frontend && npm run test && npm run typecheck && npm run lint`; expect PASS.
- [ ] **Step 5: Commit**

```bash
git add frontend/src/hooks/usePlaygroundTutorStream.ts frontend/src/components/playground/PlaygroundTutorPanel.tsx frontend/src/components/playground/TracePanel.tsx frontend/src/components/playground/PlaygroundWorkspace.tsx frontend/src/components/playground/PlaygroundTutorPanel.test.tsx frontend/src/components/playground/PlaygroundWorkspace.test.tsx
git commit -m "feat: add playground stage tutor panel with streaming chat" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 11: Visualization schema extension — `tree` and `heap` (M5 backend)

**Files:**
- Modify: `backend/app/playground/schema.py`, `backend/app/playground/loader.py`, `backend/app/services/playground.py`, `backend/app/schemas/playground.py`, `backend/app/api/playground.py`
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_playground.py`

**Interfaces:**
- `PlaygroundVisualization = Literal["graph", "tree", "heap"] | None`. Loader rule stays "scenarios required only for `graph`".
- `@dataclass TreeView(nodes: list[list[str]], edges: list[list[str]])` — node entries `[id, label]`, edge entries `[parent, child, label]`; `VisualizationView` gains `tree: TreeView | None = None`.
- `def tree_visualization(events: Sequence[TraceEvent]) -> VisualizationView | None` — scan events **last to first**; the first event whose `state` has both `tree_nodes` (list of `[id, label]` or `[id]`) and `tree_edges` (list of `[parent, child]` or `[parent, child, label]`) wins; malformed shapes are skipped; more than 64 nodes → `None`; nothing found → `None`.
- `trace_stage`: when `stage.meta.visualization == "tree"` compute `visualization = tree_visualization(result.events)` **after** the run; `"heap"` → payload `None` (the renderer is driven by per-event `state.heap`; `stage.visualization` is still non-null so the panel shows). `graph` unchanged.
- `PlaygroundVisualizationOut` gains `tree: PlaygroundTreeOut | None = None` with `PlaygroundTreeOut(nodes: list[list[str]], edges: list[list[str]])`; `_visualization_out` maps it. `PlaygroundStageDetailOut.visualization` widens to `Literal["graph", "tree", "heap"] | None`.

- [ ] **Step 1: Write the failing tests**

In `test_playground_content.py`: change `test_rejects_unknown_visualization` to use `visualization: spreadsheet` (match "visualization"); add `test_accepts_tree_and_heap_visualizations` (fixture stage with `visualization: tree` loads; and one with `visualization: heap` loads, without scenarios).

In `test_playground.py`:

```python
def _tree_event(state):  # helper building TraceEvent(step=1, type="node_added", ids=[], changes={}, state=state, explanation="")

def test_tree_visualization_from_events():
    events = [_tree_event({"tree_nodes": [["t", "c"], ["t0", "a"]], "tree_edges": [["t", "t0", "a"]]})]
    view = tree_visualization(events)
    assert view.type == "tree" and view.tree.nodes == [["t", "c"], ["t0", "a"]]
    assert view.tree.edges == [["t", "t0", "a"]]

def test_tree_visualization_prefers_last_snapshot():
    # two events; the later one's tree state wins

def test_tree_visualization_missing_state_returns_none():
    assert tree_visualization([_tree_event({}), _tree_event({"tree_nodes": [["t", "c"]]})]) is None
    assert tree_visualization([]) is None

def test_tree_visualization_over_64_nodes_returns_none():

def test_heap_stage_payload_is_none():
    # fixture stage with visualization "heap": trace_stage resolves and outcome.visualization is None
```

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_playground.py -q`.
- [ ] **Step 3: Implement** the literal, `TreeView`/`tree_visualization`, the `trace_stage` branch, schema/API mapping.
- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_playground.py tests/test_api_playground.py -q && .venv/bin/ruff check app && .venv/bin/mypy app`; expect PASS.
- [ ] **Step 5: Commit**

```bash
git add backend/app/playground backend/app/services/playground.py backend/app/schemas/playground.py backend/app/api/playground.py backend/tests/test_playground_content.py backend/tests/test_playground.py
git commit -m "feat: add tree and heap visualization types with payload derivation" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 12: Search Engine project (M5 content)

**Files:**
- Create: `content/playground/search-engine/{project.yaml,overview.md}` and `stages/{linear-search,build-index,autocomplete,top-k}/*`
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_content_references.py`, `backend/tests/test_api_playground.py`

**Interfaces:**
- Consumes: Task 11 `tree`/`heap` types; Task 2 loader.
- Produces: project `search-engine` (`order: 2`, `domain: Search and Retrieval`, `difficulty: intermediate`, `estimated_minutes: 80`, `related_patterns: [Hash maps, Tries, Heaps]`, `algorithms: [Linear scan, Inverted index, Trie, Top-K selection]`, `prerequisites: [Python dictionaries and lists, String basics]`, stages as below); `autocomplete` emits the `tree` state keys, `top-k` emits the `heap` key (renderers arrive in Task 14).

**Stage `linear-search`** (`order: 1`, `linear_search(docs: dict[str, str], term: str) -> list[str]`, `visualization: null`): case-insensitive substring match; doc ids in dict insertion order; empty term → `[]`. Visible: `single-hit` `[{"d1": "Graphs are fun", "d2": "Sorting algorithms"}, "graph"] → ["d1"]`; `multiple-hits` `[{"a": "Red fox", "b": "The red carpet", "c": "Blue sky"}, "red"] → ["a","b"]`. Hidden: `no-hit` `[{"a": "alpha"}, "beta"] → []`; `empty-term` `[{"a": "alpha"}, ""] → []`; `case-insensitive` `[{"a": "UPPER Case"}, "upper"] → ["a"]`; `order-preserved` `[{"z": "red", "m": "red"}, "red"] → ["z","m"]`; `empty-docs` `[{}, "x"] → []`; `substring` `[{"a": "rediscover"}, "red"] → ["a"]`.

**Stage `build-index`** (`order: 2`, `build_index(docs: dict[str, str]) -> dict[str, list[str]]`, `visualization: null` — converted to `list` in Task 16): tokenize by lowercasing and splitting on non-alphanumeric characters; term → sorted doc ids; empty/`{}` input → `{}`; docs without tokens contribute nothing. Visible: `two-docs` `[{"d1": "red fox", "d2": "red car"}] → {"car": ["d2"], "fox": ["d1"], "red": ["d1","d2"]}`; `single-doc` `[{"a": "Hello world"}] → {"hello": ["a"], "world": ["a"]}`. Hidden: `empty` `[{}] → {}`; `punctuation` `[{"a": "red, RED! red?"}] → {"red": ["a"]}`; `sorted-ids` `[{"b": "x", "a": "x"}] → {"x": ["a","b"]}`; `no-tokens` `[{"a": "!!!"}] → {}`; `mixed-docs` `[{"d1": "graph tree", "d2": "graph graph"}] → {"graph": ["d1","d2"], "tree": ["d1"]}`; `numbers` `[{"a": "route 66 route"}] → {"66": ["a"], "route": ["a"]}`.

**Stage `autocomplete`** (`order: 3`, `autocomplete(words: list[str], prefix: str) -> list[str]`, `visualization: tree`, scenarios required by nothing but included): build a trie from the words; return every word with the prefix, sorted alphabetically; empty prefix or no words → `[]`; duplicates once. Reference emits events whose `state` always carries full snapshots `tree_nodes=[[id, char], ...]` and `tree_edges=[[parent, child, char], ...]` plus `matches` and `current`. Visible: `two-words` `[["car","cat"], "ca"] → ["car","cat"]`; `no-match` `[["dog"], "x"] → []`. Hidden: `exact-word` `[["car"], "car"] → ["car"]`; `empty-prefix` `[["car"], ""] → []`; `sorted-output` `[["car","cat","cab"], "ca"] → ["cab","car","cat"]`; `duplicates` `[["car","car"], "ca"] → ["car"]`; `empty-words` `[[], "ca"] → []`; `deep-prefix` `[["application","apple","apply","app"], "app"] → ["app","application","apply"]`. Scenario: `word-list` `[["car","cat","cart","dog"], "ca"]`.

**Stage `top-k`** (`order: 4`, `top_k(scores: dict[str, int], k: int) -> list[str]`, `visualization: heap`): top-k doc ids by score descending, ties alphabetical; `k <= 0` → `[]`; `k > len` → all sorted. Reference pushes `(-score, id)` onto `heapq` and emits events with `state.heap = [[-score, id], ...]` (array order) and `state.popped`. Visible: `simple` `[{"a":3,"b":1,"c":2}, 2] → ["a","c"]`; `k-exceeds` `[{"a":1}, 5] → ["a"]`. Hidden: `k-zero` `[{"a":1}, 0] → []`; `negative-k` `[{"a":1}, -2] → []`; `ties-alphabetical` `[{"b":2,"a":2,"c":1}, 2] → ["a","b"]`; `all-ties` `[{"b":1,"a":1}, 2] → ["a","b"]`; `empty-scores` `[{}, 3] → []`; `k-one` `[{"x":5,"y":9}, 1] → ["y"]`.

- [ ] **Step 1: Update the failing tests** — `test_playground_content.py`: extend the seed test to assert the `search-engine` project loads with four ordered stages; `test_api_playground.py::test_catalog_and_project_detail`: two projects and the search-engine summary fields; `test_content_references.py` needs no change.
- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py -q`.
- [ ] **Step 3: Author the project** per the spec (statements match visible cases; starters with TODOs + `emit_event` comments showing the tree/heap state keys; references emit them).
- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py tests/test_content_references.py -q && make validate-content`; expect output ends `validated 38 reference solutions and 10 playground stages`.
- [ ] **Step 5: Commit**

```bash
git add content/playground/search-engine backend/tests/test_playground_content.py backend/tests/test_api_playground.py
git commit -m "content: add search engine playground project" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 13: Task Scheduler project (M5 content)

**Files:**
- Create: `content/playground/task-scheduler/{project.yaml,overview.md}` and `stages/{task-queue,cycle-detection,schedule}/*`
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_content_references.py`, `backend/tests/test_api_playground.py`

**Interfaces:**
- Produces: project `task-scheduler` (`order: 3`, `domain: Scheduling and Optimization`, `difficulty: intermediate`, `estimated_minutes: 70`, `related_patterns: [Heaps, Topological sort, Graph traversal]`, `algorithms: [Priority queue, Cycle detection, Kahn's algorithm]`, `prerequisites: [Python dictionaries and lists, Big-O basics]`).

**Stage `task-queue`** (`order: 1`, `order_tasks(tasks: dict[str, int]) -> list[str]`, `visualization: heap`): pop highest priority first (larger int wins), ties alphabetical; empty → `[]`. Reference pushes `(-priority, name)` onto `heapq` and emits `state.heap` snapshots and `state.popped`. Visible: `two-tasks` `[{"email":1,"backup":3}] → ["backup","email"]`; `tie-alphabetical` `[{"b":2,"a":2}] → ["a","b"]`. Hidden: `empty` `[{}] → []`; `single` `[{"a":1}] → ["a"]`; `priorities-desc` `[{"x":5,"y":9,"z":1}] → ["y","x","z"]`; `all-equal` `[{"c":1,"b":1,"a":1}] → ["a","b","c"]`; `negative-priority` `[{"a":-1,"b":0}] → ["b","a"]`; `large-values` `[{"m":100,"n":100,"o":99}] → ["m","n","o"]`.

**Stage `cycle-detection`** (`order: 2`, `find_cycle(prereqs: dict[str, list[str]]) -> list[str]`, `visualization: graph`, scenarios required): `prereqs` maps task → tasks that must run before it; return one dependency cycle as a path starting and ending on the same task following adjacency order (e.g. `["a","b","a"]`); `[]` when acyclic; a self-loop is `["a","a"]`. Dependency edges render as plain lines (the renderer draws undirected). Reference emits `node_visited`/`edge_examined`/`cycle_found`/`complete` with the M2 state keys. Visible: `no-cycle` `[{"a":[],"b":["a"]}] → []`; `self-cycle` `[{"a":["a"]}] → ["a","a"]`. Hidden: `two-cycle` `[{"a":["b"],"b":["a"]}] → ["a","b","a"]`; `three-cycle` `[{"a":["b"],"b":["c"],"c":["a"]}] → ["a","b","c","a"]`; `dag-deep` `[{"a":[],"b":["a"],"c":["b"],"d":["c"]}] → []`; `cycle-plus-tail` `[{"a":["b"],"b":["a"],"c":["a"]}] → ["a","b","a"]`; `empty` `[{}] → []`; `partial-cycle-free` `[{"a":["b"],"b":[],"c":["a"]}] → []`. Scenarios: `clean-dag` `[{"build":["deps"],"deps":[],"test":["build"]}]`; `blocked-cycle` `[{"build":["test"],"test":["build"]}]`.

**Stage `schedule`** (`order: 3`, `schedule(prereqs: dict[str, list[str]], priorities: dict[str, int]) -> list[str]`, `visualization: graph`): Kahn's algorithm with a priority queue — repeatedly schedule the ready task (all prereqs already scheduled) with the highest priority, ties alphabetical; priorities default to 0 when a task is absent from the map; when tasks remain but none is ready (cycle) → `[]`; empty → `[]`. Reference emits the M2 keys plus `state.pq = [[priority, task], ...]` (ready heap array order). Visible: `linear` `[{"b":["a"],"c":["b"]}, {"c":5}] → ["a","b","c"]`; `priority-picks` `[{"a":[],"b":[],"c":["a","b"]}, {"a":1,"b":3}] → ["b","a","c"]`. Hidden: `empty` `[{}, {}] → []`; `cycle` `[{"a":["b"],"b":["a"]}, {}] → []`; `default-priority` `[{"a":[],"b":[]}, {}] → ["a","b"]`; `missing-task-in-priorities` `[{"x":[],"y":[]}, {"y":2}] → ["y","x"]`; `diamond` `[{"d":["b","c"],"b":["a"],"c":["a"],"a":[]}, {"a":1,"b":2,"c":3,"d":4}] → ["a","c","b","d"]`; `independent-tasks` `[{"a":[],"b":[],"c":[]}, {"a":1,"b":3,"c":2}] → ["b","c","a"]`. Scenarios: `release-train` (the diamond graph), `blocked-cycle` (the cycle graph).

- [ ] **Step 1: Update the failing tests** — seed test asserts three projects; `test_catalog_and_project_detail` asserts three projects with scheduler summary fields; add `test_task_scheduler_stages_have_scenarios_for_graph` asserting `cycle-detection` and `schedule` each carry scenarios.
- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py -q`.
- [ ] **Step 3: Author the project** per the spec (statements match visible cases; starters with TODOs; references emit `heap`/`pq` state for the queue stages and M2 state for the graph stages).
- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_api_playground.py tests/test_content_references.py -q && make validate-content`; expect output ends `validated 38 reference solutions and 13 playground stages`.
- [ ] **Step 5: Commit**

```bash
git add content/playground/task-scheduler backend/tests/test_playground_content.py backend/tests/test_api_playground.py
git commit -m "content: add task scheduler playground project" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 14: Tree and heap renderers with type dispatch (M5 frontend)

**Files:**
- Modify: `frontend/src/api/types.ts` (`PlaygroundVisualization` union gains `tree`; add `PlaygroundTree` and `PlaygroundTreeEdge`; `PlaygroundStageDetail.visualization: "graph" | "tree" | "heap" | null`)
- Modify: `frontend/src/components/playground/TracePanel.tsx` — `renderAt` dispatches on `stage.visualization` (the declared type), not on `response.visualization?.type`: `graph` → `payload?.graph && <GraphVisualizer graph={payload.graph} event={event} />`; `tree` → `payload?.tree && <TreeVisualizer tree={payload.tree} event={event} />`; `heap` → `<HeapVisualizer event={event} />`; otherwise `null`.
- Create: `frontend/src/components/playground/TreeVisualizer.tsx`, `frontend/src/components/playground/HeapVisualizer.tsx`
- Test: `frontend/src/components/playground/TreeVisualizer.test.tsx`, `HeapVisualizer.test.tsx`, extend `PlaygroundWorkspace.test.tsx`

**Interfaces:**
- `TreeVisualizer({ tree, event }: { tree: PlaygroundTree; event: TraceEvent | null })` — SVG (no new dependency): layout by depth (roots = ids with no parent; children ordered as listed) with x = in-order index; renders `data-testid="node-{id}" data-status="current|visited|unvisited"` (status from `state.current` and `state.matches` = visited), circles + label `<text>`, and edges `data-testid="edge-{parent}-{child}"` with the edge label as small text when present. Missing/malformed `tree` → renders nothing harmful; `event = null` → all unvisited.
- `HeapVisualizer({ event }: { event: TraceEvent | null })` — reads `state.heap` (list of `[value, id]` entries; scalars tolerated by rendering `String(value)`): draws the array as a binary tree (children of index `i` at `2i+1`/`2i+2`) with `data-testid="heap-node-{i}"` and a flat row of `data-testid="heap-slot-{i}"`; `state.popped` highlights `data-status="current"`. No usable `heap` state → `<p data-testid="heap-empty">No heap state recorded. Emit state.heap snapshots with emit_event.</p>`.

- [ ] **Step 1: Write the failing tests**

```tsx
// TreeVisualizer.test.tsx
test("renders trie nodes, edges, and labels", () => {
  // tree {nodes: [["t","*"],["t0","c"],["t1","a"]], edges: [["t","t0","c"],["t0","t1","a"]]}
  // event null: node-t0 unvisited; edge-t-t0 present with label text "c"
});
test("marks matched nodes visited and current", () => {
  // event state {matches: ["t1"], current: "t1"} → node-t1 data-status current, node-t0 unvisited
});
test("tolerates empty tree", () => { /* tree {nodes: [], edges: []} renders no nodes, no crash */ });

// HeapVisualizer.test.tsx
test("renders heap array as tree and slots", () => {
  // event state {heap: [[-3,"backup"],[-1,"email"]]} → heap-node-0 and heap-node-1, heap-slot-0 shows "backup"
});
test("highlights popped entry", () => { /* state {heap: [[-1,"email"]], popped: "email"} → heap-node-0 data-status current */ });
test("explains missing heap state", () => { /* event with {} → heap-empty message */ });
```

Extend `PlaygroundWorkspace.test.tsx`: `test_workspace_dispatches_heap_renderer_for_heap_stage` — a stage fixture with `visualization: "heap"`, scenarios `[]`, and a mocked trace response (`visualization: null`, events carrying `state.heap`) renders `heap-slot-0` after `Trace`.

- [ ] **Step 2: Run tests to verify they fail** — `cd frontend && npm run test -- src/components/playground/TreeVisualizer.test.tsx src/components/playground/HeapVisualizer.test.tsx src/components/playground/PlaygroundWorkspace.test.tsx`.
- [ ] **Step 3: Implement** the two renderers, the type updates, and the TracePanel dispatch.
- [ ] **Step 4: Verify** — `cd frontend && npm run test && npm run typecheck && npm run lint`; expect PASS.
- [ ] **Step 5: Commit**

```bash
git add frontend/src/api/types.ts frontend/src/components/playground
git commit -m "feat: add tree and heap visualizers with type dispatch" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 15: VisualizationCanvas dispatch, shared trace-state parsing, contract (M6 frontend)

**Files:**
- Create: `frontend/src/components/playground/traceState.ts` (helpers + contract comment), `frontend/src/components/playground/VisualizationCanvas.tsx`
- Modify: `frontend/src/components/playground/{TracePanel,GraphVisualizer,TreeVisualizer,HeapVisualizer}.tsx` (use the shared helpers; TracePanel delegates to the canvas)
- Test: `frontend/src/components/playground/VisualizationCanvas.test.tsx`, extend `GraphVisualizer.test.tsx`

**Interfaces:**
- `traceState.ts` — module-level contract comment listing the canonical state keys per type (see File Structure); exports:
  - `stateOf(event: TraceEvent | null): Record<string, unknown>` (guarded object access),
  - `stringList(value: unknown): string[]` (moved from GraphVisualizer),
  - `edgePair(value: unknown): [string, string] | null` (moved),
  - `numberMap(value: unknown): Record<string, number>` (for `dist`),
  - `pairList(value: unknown): unknown[][]` (for `pq`, `heap`, `tree_nodes`, `tree_edges`).
- `VisualizationCanvas({ stage, payload, event }: { stage: PlaygroundStageDetail; payload: PlaygroundVisualization | null; event: TraceEvent | null })` — switches on `stage.visualization`: `graph`/`tree`/`heap` as in Task 14; unknown/`null` type or a payload-less `graph`/`tree` → `<p data-testid="visualization-fallback">No visualization for this step. {event?.explanation}</p>`.
- `TracePanel.renderAt` becomes `(event) => <VisualizationCanvas stage={stage} payload={response.visualization} event={event} />`.
- `GraphVisualizer`/`TreeVisualizer`/`HeapVisualizer` import the helpers; behavior unchanged (existing tests must pass untouched).

- [ ] **Step 1: Write the failing tests**

```tsx
// VisualizationCanvas.test.tsx
test("dispatches graph payload to GraphVisualizer", () => { /* node-A rendered for stage visualization "graph" with graph payload */ });
test("visualization_fallback_for_unknown_type", () => {
  // stage.visualization cast to "spreadsheet" (unknown) → testid visualization-fallback with the event explanation
});
test("fallback when graph payload missing", () => { /* visualization "graph", payload null → fallback */ });

// GraphVisualizer.test.tsx
test("graph_visualizer_tolerates_malformed_state", () => {
  // event state {visited: "nope", frontier: 7, current: 12, dist: "x"} → all nodes unvisited, no labels, no crash
});
```

- [ ] **Step 2: Run tests to verify they fail** — `cd frontend && npm run test -- src/components/playground/VisualizationCanvas.test.tsx src/components/playground/GraphVisualizer.test.tsx`.
- [ ] **Step 3: Implement** `traceState.ts`, `VisualizationCanvas.tsx`, refactor the renderers and `TracePanel` to use them.
- [ ] **Step 4: Verify** — `cd frontend && npm run test && npm run typecheck && npm run lint`; expect PASS with all prior renderer tests unchanged.
- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/playground
git commit -m "refactor: generalize playground visualization dispatch" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 16: `list` (array/pointer) type — backend, payload, and build-index conversion (M6 backend + content)

**Files:**
- Modify: `backend/app/playground/schema.py` (literal gains `"list"`), `backend/app/services/playground.py`, `backend/app/schemas/playground.py`, `backend/app/api/playground.py`
- Modify: `content/playground/search-engine/stages/build-index/stage.yaml` (`visualization: list`) + new `scenarios.yaml`
- Test: `backend/tests/test_playground_content.py`, `backend/tests/test_playground.py`

**Interfaces:**
- `PlaygroundVisualization = Literal["graph", "tree", "heap", "list"] | None`.
- `@dataclass ListViewItem(id: str, label: str)`; `@dataclass ListView(items: list[ListViewItem])`; `VisualizationView` gains `items: list[ListViewItem] | None = None`.
- `def list_visualization(stage: PlaygroundStage, args: Sequence[Any]) -> VisualizationView | None` — only when `stage.meta.visualization == "list"`; for `build-index` style stages the first arg is the docs dict: items = one per doc, `id = str(doc_id)`, `label = text[:24]`, capped at 64 items; malformed input → `PlaygroundInputError` (same 422 path as graph).
- `trace_stage` computes `visualization = list_visualization(stage, resolved_args)` for `list` stages (pre-run, like `graph`).
- Schemas: `PlaygroundListItemOut(id, label)`; `PlaygroundVisualizationOut` gains `items: list[PlaygroundListItemOut] | None = None`; stage detail literal widens.

- [ ] **Step 1: Write the failing tests**

```python
# test_playground.py
def test_list_visualization_builds_items_from_docs():
    # build-index takes a single docs argument
    view = list_visualization(index_stage, [{"d1": "red fox", "d2": "red car"}])
    assert [item.id for item in view.items] == ["d1", "d2"]
    assert [item.label for item in view.items] == ["red fox", "red car"]

def test_list_visualization_caps_and_rejects_malformed():
    # 65 docs -> PlaygroundInputError; first arg not a dict -> PlaygroundInputError
def test_trace_stage_returns_list_payload():
    # fixture stage with visualization "list": trace of its reference → outcome.visualization.type == "list", items non-empty
```

In `test_playground_content.py`: add `test_accepts_list_visualization` and `test_build_index_has_scenarios` (the content below).

- [ ] **Step 2: Run tests to verify they fail** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_playground.py -q`.
- [ ] **Step 3: Implement** the literal, `ListView`/`list_visualization`, the `trace_stage` branch, schema/API mapping, and convert the `build-index` stage (`visualization: list`) with `scenarios.yaml`: `tiny-corpus` `[{"d1": "red fox", "d2": "red car"}]` and `punctuation-corpus` `[{"a": "red, RED! route 66"}]`.
- [ ] **Step 4: Verify** — `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_playground.py tests/test_api_playground.py -q && make validate-content`; expect output ends `validated 38 reference solutions and 13 playground stages`.
- [ ] **Step 5: Commit**

```bash
git add backend/app content/playground/search-engine backend/tests
git commit -m "feat: add list visualization type and convert build-index" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 17: ListVisualizer renderer (M6 frontend)

**Files:**
- Modify: `frontend/src/api/types.ts` (`PlaygroundVisualization` union gains `list` + `PlaygroundListItem`), `frontend/src/components/playground/VisualizationCanvas.tsx` (dispatch gains `list`), `frontend/src/components/playground/traceState.ts` (contract gains the `list` keys)
- Create: `frontend/src/components/playground/ListVisualizer.tsx`
- Test: `frontend/src/components/playground/ListVisualizer.test.tsx`, extend `VisualizationCanvas.test.tsx`

**Interfaces:**
- `ListVisualizer({ items, event }: { items: PlaygroundListItem[]; event: TraceEvent | null })` — a wrap row of cards, one per item: `data-testid="item-{id}" data-status="current|matched|unvisited"` (`state.current` → current; `state.matches` containing the id → matched; the M2 `visited` list also maps to matched for tolerance), showing `label`; plus a pointer badge `data-testid="list-index"` rendering `state.index` when it is a number. Empty `items` → nothing harmful; `event = null` → all unvisited.

- [ ] **Step 1: Write the failing tests**

```tsx
test("renders items with labels and statuses", () => {
  // items [{id:"d1",label:"red fox"},{id:"d2",label:"red car"}], event state {current:"d1", index:0}
  // item-d1 data-status current, item-d2 unvisited, list-index shows 0
});
test("marks matched items", () => { /* state {matches:["d2"]} → item-d2 matched */ });
test("canvas dispatches list payload", () => { /* VisualizationCanvas with stage.visualization "list" + payload.items → item-d1 rendered */ });
```

- [ ] **Step 2: Run tests to verify they fail** — `cd frontend && npm run test -- src/components/playground/ListVisualizer.test.tsx src/components/playground/VisualizationCanvas.test.tsx`.
- [ ] **Step 3: Implement** the renderer and dispatch.
- [ ] **Step 4: Verify** — `cd frontend && npm run test && npm run typecheck && npm run lint`; expect PASS.
- [ ] **Step 5: Commit**

```bash
git add frontend/src/api/types.ts frontend/src/components/playground
git commit -m "feat: add array and pointer list visualizer" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Task 18: Documentation and full verification (M6 docs)

**Files:**
- Modify: `README.md`, `CLAUDE.md`

**Interfaces (content of the update):**
- README: Playground section states 3 projects (Route Planner, Search Engine, Task Scheduler) and 13 stages; new endpoints (`compare`, stage tutor `chat` + `messages`); the comparison methodology (warm-up + median + the no-universal-claims note, theory vs measurement separated); visualization types (`graph`, `tree`, `heap`, `list`) and the canonical state-key contract; `playground_tutor_messages` table; `make validate-content` count line.
- CLAUDE.md: Playground architecture lines (`playground_tutor.py`, `PlaygroundTutorMessage`, comparison service); curriculum counts; the Playground tutor guardrails (no full solution below hint level 5, one question at a time, not authoritative, 503 when disabled, reference only at level 5); the comparison rules (identical dataset, warm-up, median, theory separate, no universal claims); the visualization type list. Keep `CLAUDE-algorithm-playground.md` unchanged.

- [ ] **Step 1: Update the two docs** concisely; touch nothing unrelated and do not weaken existing domain rules.
- [ ] **Step 2: Run the complete gate**

```bash
make validate-content   # expect: validated 38 reference solutions and 13 playground stages
make check              # expect: ruff, mypy, pytest, oxlint, tsc, vitest all pass
```

- [ ] **Step 3: Manual smoke check (optional, recommended)** — `make dev-backend` + `make dev-frontend`: trace `dijkstra` on `weighted-city` (distance labels + priority-queue strip), compare `dijkstra` vs `bfs-hops` (theory vs measured columns + note), chat with the stage coach (and confirm the disabled state with the provider unset), open Search Engine `autocomplete` (tree) and Task Scheduler `schedule` (ready-queue strip + dependency graph), convert `build-index` to the list view, then reload to confirm progress persists.
- [ ] **Step 4: Commit**

```bash
git add README.md CLAUDE.md
git commit -m "docs: document playground milestones 3-6" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

## Plan self-review notes

- Spec coverage: M3 weighted edges + Dijkstra + path reconstruction + PQ visualization + comparison (Tasks 1–7); M4 tutor context/stream/persistence/guardrails (Tasks 8–10); M5 Search Engine + Task Scheduler with new visualization types (Tasks 11–14); M6 reusable dispatch, array/pointer type, contract documentation, docs (Tasks 15–18). Acceptance criteria 7 (comparison) and 9 (tutor context) are delivered by M3–M4.
- Review Focus pins: malformed weighted input (Task 1), failing approach inside a comparison (Task 3), hidden-data/reference exclusion + 503 persistence (Tasks 8–9), missing/malformed visualization state and unknown types (Tasks 11, 14, 15), hidden-case guarantees on every content task (Tasks 4, 5, 12, 13 via `make validate-content` and the 2-visible/2-hidden loader rule).
- Count-test churn is deliberate and pinned: route-planner stage counts move 3→4 (Task 4) and 4→6 (Task 5); project counts 1→2 (Task 12) and 2→3 (Task 13). No other existing assertions are weakened.
- Existing tests that reference removed behavior: only `test_rejects_unknown_visualization` changes its rejected value (`tree` → `spreadsheet`) in Task 11, when `tree` becomes legal; it keeps asserting the rejection path.
- The plan leaves wording of statements/hints/overviews and minor Tailwind polish to the implementer, per design §16; everything else — signatures, cases, state keys, endpoints, medians, caps — is pinned above.
