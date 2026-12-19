# Algorithm Playground (Milestones 1–2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the Algorithm Playground: a catalog/project/stage workflow, persisted Playground progress, and the Route Planner project with graph representation, BFS, DFS, deterministic trace capture, and graph visualization.

**Architecture:** A separate `app/playground/` content loader feeds a new `PlaygroundRegistry`; a `PlaygroundService` persists progress in three new `playground_*` tables and orchestrates runs through the existing `SubprocessRunner` and a new isolated `TraceRunner`. React routes and components reuse the existing editor, hints, results, and query infrastructure.

**Tech Stack:** Python 3.12, FastAPI, SQLAlchemy async + SQLite, Pydantic, pytest; React + TypeScript, Vite, TanStack Query, CodeMirror, custom SVG, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-19-algorithm-playground-design.md`

## Global Constraints

- Do not modify existing mastery, XP, streak, hint-attribution, Attempt, mistake, quiz, or interview rules or tables; Playground writes only `playground_*` tables and awards no XP.
- Hidden test inputs, expected values, actual values, and hidden error messages never leave the server; hidden cases report only name/pass/duration/error_type.
- Student code runs only through the isolated subprocess model (`python -I`, POSIX limits, wall timeout, temp dir); keep the `CodeRunner` interface intact.
- Code size cap 64 KiB; timeout uses `settings.runner_timeout_s`; custom trace args ≤ 16 KiB; graph trace inputs ≤ 64 nodes; trace events 1–2000 (default `settings.playground_trace_limit = 500`).
- Content is original; never claim official LeetCode status. Every Playground reference passes every test through the production runner (`make validate-content`).
- Hints reveal strictly 1→5; level 5 returns `reference.py`; a stage completes only on a passing `submit`; independent completion mirrors best-solve-ever hint attribution.
- Use `backend/.venv/bin/pytest`, `.venv/bin/ruff`, `.venv/bin/mypy`; `uv run` can exit 120 silently. Frontend commands use npm. No new dependencies.
- Existing tests stay green; `make check` and `make validate-content` are the gate.

## Review Focus

1. A traced solution that never imports or calls `emit_event`, or emits non-JSON values (sets, objects, datetimes), must return a valid empty/coerced trace without crashing the harness or UI.
2. Custom trace input that is invalid JSON, wrong arity, over 16 KiB, or a graph over 64 nodes must be rejected with a clear 4xx *before* a subprocess is spawned; a crash or infinite loop while tracing must still return partial events within the timeout.
3. Revealing a hint between passing submits must block independent credit, while a later independent re-solve upgrades it; none of this may add an `Attempt`, XP event, profile change, or dashboard row.
4. Hidden case inputs/expected/actual values (and hidden case error messages) must be absent from every run, trace, and error response; hidden cases show only name, pass/fail, duration, and error type.
5. Reopening a stage restores `last_code`; Reset template restores starter code and clears results/trace; a completed project reports `resume_stage_slug: null`.

## File Structure

Backend:

- Create `backend/app/playground/__init__.py`, `schema.py`, `loader.py`
- Create `backend/app/services/playground.py`, `playground_traces.py`
- Create `backend/app/api/playground.py`, `backend/app/schemas/playground.py`
- Modify `backend/app/db/models.py`, `backend/app/config.py`, `backend/app/api/deps.py`, `backend/app/main.py`
- Modify `backend/app/services/runner.py`, `harness_source.py`, `grading.py`, `backend/app/content/validate.py`
- Modify `backend/app/api/problems.py` (use shared `run_error`)
- Tests: `backend/tests/test_playground_content.py`, `test_playground_traces.py`, `test_playground_progress.py`, `test_playground.py`, `test_api_playground.py`; extend `test_runner.py`, `test_content_references.py`

Content:

- Create `content/playground/route-planner/project.yaml`, `overview.md`
- Create stages `graph-representation`, `bfs`, `dfs` (each: `stage.yaml`, `statement.md`, `hints.yaml`, `tests.yaml`, `starter.py`, `reference.py`; `bfs`/`dfs` also `scenarios.yaml`)

Frontend:

- Modify `frontend/src/api/types.ts`, `components/ResultsPanel.tsx`, `App.tsx`, `components/AppShell.tsx`
- Create `frontend/src/hooks/playground.ts`, `pages/Playground.tsx`
- Create `frontend/src/components/playground/{PlaygroundCatalog,PlaygroundProjectView,PlaygroundWorkspace,StageBrief,TracePanel,GraphVisualizer,TracePlayer}.tsx`
- Tests: `frontend/src/pages/Playground.test.tsx`, `components/playground/{PlaygroundWorkspace.test.tsx,GraphVisualizer.test.tsx,TracePlayer.test.tsx}`; extend `ResultsPanel.test.tsx`, `App.test.tsx`

Docs: `README.md`, `CLAUDE.md`.

---

## Task 1: Playground content schema, loader, and registry

**Files:**
- Create: `backend/app/playground/__init__.py`
- Create: `backend/app/playground/schema.py`
- Create: `backend/app/playground/loader.py`
- Test: `backend/tests/test_playground_content.py`

**Interfaces:**
- Consumes: `Difficulty`, `Hint`, `ParameterSpec`, `TestCase` from `app.content.schema`.
- Produces:
  - `PlaygroundScenario(id: str, title: str, description: str, args: list[Any])`
  - `PlaygroundProjectMeta(slug, title, domain, short_description, difficulty, estimated_minutes, objectives, related_patterns, algorithms, prerequisites, order, stages: list[str])`
  - `PlaygroundStageMeta(slug, title, order, objective, constraints, exploration_questions, completion_criteria, function_name, parameters, return_type, time_complexity, space_complexity, visualization: Literal["graph"] | None)`
  - `PlaygroundStage(project_slug, meta, statement, hints, tests, scenarios, starter_code, reference_code)`
  - `PlaygroundProject(meta, overview, stages: list[PlaygroundStage])`
  - `PlaygroundBundle(projects: dict[str, PlaygroundProject])`
  - `PlaygroundContentError(Exception)`
  - `load_playground(root: Path) -> PlaygroundBundle`
  - `PlaygroundRegistry(bundle)` with `bundle` property, `projects() -> list[PlaygroundProject]` (sorted by `meta.order`, then `title`), `project(slug) -> PlaygroundProject` (`KeyError`), `stage(project_slug, stage_slug) -> PlaygroundStage` (`KeyError`).

- [ ] **Step 1: Write failing tests with a minimal fixture helper**

In `backend/tests/test_playground_content.py`, write a helper `write_fixture(root: Path, **overrides)` that creates:
`<root>/demo/project.yaml` (slug `demo`, title `Demo Project`, domain `Graphs`, short_description `A demo.`, difficulty `beginner`, estimated_minutes `30`, objectives `[Learn graphs]`, related_patterns `[BFS]`, algorithms `[BFS]`, prerequisites `[]`, order `1`, stages `[intro]`), `overview.md` (`# Demo`), and `stages/intro/{stage.yaml,statement.md,hints.yaml,tests.yaml,starter.py,reference.py}` with `stage.yaml` matching §6.2 (`slug: intro`, `order: 1`, `objective: Demo objective`, `constraints: [Be exact]`, `exploration_questions: [What is a graph?]`, `completion_criteria: [All tests pass]`, `function_name: double`, parameters `[{name: n, type: int}]`, `return_type: int`, `time_complexity: O(1)`, `space_complexity: O(1)`, `visualization: null`), four hints, two visible cases `2->4`, `3->6` and two hidden `0->0`, `-1->-2`, `starter.py` `raise NotImplementedError`, `reference.py` `def double(n):\n    return n * 2`.

Tests (assert with `pytest.raises(PlaygroundContentError, match=...)`):

- `test_loads_minimal_project` — project slug, title, one stage, hints sorted `[1,2,3,4]`, registry `stage("demo","intro")`.
- `test_rejects_missing_playground_directory` — `load_playground(tmp_path / "missing")`, match `playground directory`.
- `test_rejects_unknown_stage_in_project` — change `stages: [missing]`, match `missing`.
- `test_rejects_hint_levels_not_1_to_4` — remove level 4, match `hint levels`.
- `test_rejects_insufficient_visible_or_hidden_cases` — flip one visible case to hidden so only 1 visible remains, match `visible`.
- `test_rejects_arity_mismatch` — change one case to `args: []`, match `arity`.
- `test_rejects_non_json_scenario_args` — add `scenarios.yaml` with `args` containing an unquoted YAML date `2026-12-01`, match `JSON`.
- `test_requires_scenarios_for_graph_visualization` — set `visualization: graph`, no scenarios file, match `scenarios`.
- `test_rejects_duplicate_scenario_ids` and `test_rejects_unknown_visualization` (`visualization: tree`, match `visualization`).
- `test_rejects_non_identifier_function_name` — `function_name: "def"`, match `identifier`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && .venv/bin/pytest tests/test_playground_content.py -q`
Expected: FAIL with `ModuleNotFoundError: No module named 'app.playground'`.

- [ ] **Step 3: Implement `schema.py`**

Define the Pydantic models from the Interfaces block using `Field(min_length=1)`, `Field(gt=0)`, `Field(ge=1)`; `objectives`/`related_patterns`/`algorithms`/`prerequisites`/`constraints`/`exploration_questions`/`completion_criteria` default to empty lists except `objectives` (required). `PlaygroundProjectMeta.stages: list[str] = Field(min_length=1)`. `visualization: Literal["graph"] | None = None`. `PlaygroundStage.scenarios: list[PlaygroundScenario] = Field(default_factory=list)`.

- [ ] **Step 4: Implement `loader.py`**

`load_playground(root)`:
1. If `not root.is_dir()`: raise `PlaygroundContentError(f"{root}: playground directory is missing")`.
2. For each `project_dir` sorted under `root` that is a directory: read `project.yaml` via a YAML helper (invalid/missing → error mentioning path), `overview.md` via a text helper. Validate `meta` with `PlaygroundProjectMeta`; error mentions the path.
3. Require `meta.slug == project_dir.name`. Walk `stages_dir = project_dir / "stages"`; reject missing directory, extra directories not in `meta.stages`, and listed slugs with no directory (error names the slug).
4. For each stage in `meta.stages` order: read `stage.yaml`, `statement.md`, `hints.yaml` (`hints` list), `tests.yaml` (`cases` list), `starter.py`, `reference.py`; `scenarios.yaml` optional (`scenarios` list, default empty). Validate with `PlaygroundStageMeta`, `Hint`, `TestCase`, `PlaygroundScenario`.
5. Validate: stage `slug == dir name`; `meta.order == position (1-based)`; `function_name.isidentifier() and not keyword.iskeyword`; hint levels sorted `[1,2,3,4]`; ≥2 visible and ≥2 hidden cases; every case `len(args) == len(parameters)` and check `arg_index < len(parameters)`; JSON-serializable case args/expected/check expected and scenario args (use `json.dumps` + error naming `JSON`); unique scenario IDs; if `visualization is not None` then at least one scenario; scenario `len(args) == len(parameters)`; non-empty `statement`, `overview`, `starter.py`, `reference.py`.
6. Build `PlaygroundProject`, put in `bundle.projects` by slug.
7. `PlaygroundRegistry.projects()` sorts by `(meta.order, meta.title)`; `project`/`stage` raise `KeyError`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd backend && .venv/bin/pytest tests/test_playground_content.py -q`
Expected: PASS. Then run `cd backend && .venv/bin/ruff check app/playground tests/test_playground_content.py && .venv/bin/mypy app`.

- [ ] **Step 6: Commit**

```bash
git add backend/app/playground backend/tests/test_playground_content.py
git commit -m "feat: add playground content loader and registry"
```

## Task 2: Harness support no-op, grading helpers, and Route Planner content

**Files:**
- Modify: `backend/app/services/harness_source.py`
- Modify: `backend/app/services/grading.py`
- Modify: `backend/app/content/validate.py`
- Create: `content/playground/route-planner/{project.yaml,overview.md}`
- Create: `content/playground/route-planner/stages/{graph-representation,bfs,dfs}/*`
- Test: extend `backend/tests/test_runner.py`, `backend/tests/test_content_references.py`, `backend/tests/test_playground_content.py`

**Interfaces:**
- Produces in `grading.py`:
  - `case_specs_for(function_name: str, tests: Sequence[TestCase], visible_only: bool = False) -> list[CaseSpec]`
  - `stage_case_specs(stage: PlaygroundStage, visible_only: bool = False) -> list[CaseSpec]`
  - `case_specs(problem, visible_only)` delegates to `case_specs_for`.
- Normal harness: `load_solution()` registers a `playground_support` module in `sys.modules` with a no-op `emit_event(*args, **kwargs)` before executing `solution.py`.

- [ ] **Step 1: Add harness no-op test and grading refactor**

Append to `backend/tests/test_runner.py`:

```python
async def test_solution_can_import_playground_support():
    code = (
        "from playground_support import emit_event\n"
        "def double(n):\n"
        "    emit_event('noop', ids=[n])\n"
        "    return n * 2\n"
    )
    result = await SubprocessRunner().run(code, [CaseSpec(name="two", args=[2], expected=4, visible=True)])
    assert result.status == "passed"
```

In `harness_source.py` add `import types` and, at the start of `load_solution()` before `exec_module`, install a no-op `playground_support` module into `sys.modules` if absent. In `grading.py` implement `case_specs_for`/`stage_case_specs` and make `case_specs` delegate (preserve exact output).

- [ ] **Step 2: Author Route Planner content**

`project.yaml`: `slug: route-planner`, `title: Route Planner`, `domain: Graphs and Pathfinding`, `short_description: Build the graph engine behind a route-planning application.`, `difficulty: intermediate`, `estimated_minutes: 90`, `objectives` (3–4 items about representing graphs, BFS/DFS traversal, deterministic neighbor order, choosing traversal for reachability), `related_patterns: [Graph traversal, BFS, DFS]`, `algorithms: [Adjacency list, Breadth-first search, Depth-first search]`, `prerequisites: [Python dictionaries and lists, Big-O basics]`, `order: 1`, `stages: [graph-representation, bfs, dfs]`. `overview.md`: original Markdown explaining the route-planning project, why graphs, stages, and that later stages add weights and shortest paths.

**Stage `graph-representation`** (`order: 1`, `function_name: build_adjacency`, one parameter `connections: list[list[str]]`, return `dict[str, list[str]]`, `visualization: null`, no scenarios): every road `[a, b]` is undirected; every location appearing in any road is a key; each value is a **sorted, distinct** neighbor list; self-loops add no edge; duplicate roads count once; empty input → `{}`. Visible cases: `basic-route` `[[["A","B"],["B","C"]]] → {"A":["B"],"B":["A","C"],"C":["B"]}`, `triangle` `[[["H","A"],["H","B"],["A","B"]]] → {"A":["B","H"],"B":["A","H"],"H":["A","B"]}`. Hidden: `empty` `[[]] → {}`, `single-road` `[[["X","Y"]]] → {"X":["Y"],"Y":["X"]}`, `duplicate-roads` `[[["A","B"],["B","A"],["A","B"]]] → {"A":["B"],"B":["A"]}`, `self-loop` `[[["A","A"],["A","B"]]] → {"A":["B"],"B":["A"]}`, `disconnected` `[[["A","B"],["C","D"],["B","C"]]] → {"A":["B"],"B":["A","C"],"C":["B","D"],"D":["C"]}`, `chain` `[[["D","C"],["C","B"],["B","A"]]] → {"A":["B"],"B":["A","C"],"C":["B","D"],"D":["C"]}`.

**Stage `bfs`** (`order: 2`, `function_name: bfs`, parameters `graph: dict[str, list[str]]`, `start: str`, return `list[str]`, `time_complexity: O(V + E)`, `space_complexity: O(V)`, `visualization: graph`): return visit order (nodes appended when dequeued), exploring neighbors in adjacency-list order; only the reachable component; missing start → `[]`. Visible: `simple-branch` `[{"A":["B","C"],"B":["A","D"],"C":["A","D"],"D":["B","C"]}, "A"] → ["A","B","C","D"]`; `line` `[{"1":["2"],"2":["1","3"],"3":["2","4"],"4":["3"]}, "1"] → ["1","2","3","4"]`. Hidden: `disconnected` `[{"A":["B"],"B":["A"],"C":["D"],"D":["C"]}, "A"] → ["A","B"]`; `start-missing` `[{"A":["B"],"B":["A"]}, "Z"] → []`; `isolated-start` `[{"A":[],"B":[]}, "A"] → ["A"]`; `diamond-order` `[{"S":["A","B"],"A":["S","C"],"B":["S","C"],"C":["A","B"]}, "S"] → ["S","A","B","C"]`; `cycle` `[{"A":["B","D"],"B":["A","C"],"C":["B","D"],"D":["C","A"]}, "A"] → ["A","B","D","C"]`; `empty-graph` `[{}, "A"] → []`.

**Stage `dfs`** (`order: 3`, `function_name: dfs`, same parameters/complexity, `visualization: graph`): depth-first preorder visiting each neighbor in adjacency-list order (recursive or iterative); missing start → `[]`. Visible: `chain` `[{"A":["B"],"B":["A","C"],"C":["B","D"],"D":["C"]}, "A"] → ["A","B","C","D"]`; `two-branches` `[{"A":["B","C"],"B":["A","D"],"C":["A","D"],"D":["B","C"]}, "A"] → ["A","B","D","C"]`. Hidden: `depth-first-order` `[{"A":["B","C"],"B":["D"],"C":["E"],"D":[],"E":[]}, "A"] → ["A","B","D","C","E"]`; `start-missing` → `[]`; `isolated-start` `[{"A":[],"B":[]}, "A"] → ["A"]`; `disconnected` `[{"A":["B"],"B":["A"],"C":["D"],"D":["C"]}, "A"] → ["A","B"]`; `cycle` `[{"A":["B","D"],"B":["A","C"],"C":["B","D"],"D":["C","A"]}, "A"] → ["A","B","C","D"]`; `diamond` `[{"S":["A","B"],"A":["S","C"],"B":["S","C"],"C":["A","B"]}, "S"] → ["S","A","C","B"]`.

Scenarios (`scenarios.yaml` with `scenarios:` list of `{id, title, description, args}`): `bfs` — `city-center` (`simple-branch` graph, start `"A"`), `two-islands` (`disconnected` graph, `"A"`), `ring-road` (`{"A":["B","F"],"B":["A","C"],"C":["B","D"],"D":["C","E"],"E":["D","F"],"F":["E","A"]}`, `"A"`); `dfs` — `city-center`, `two-islands`, `branching-tree` (`{"A":["B","C"],"B":["D","E"],"C":["F"],"D":[],"E":[],"F":[]}`, `"A"`).

Statements/examples: each `statement.md` is original prose with behavior, edge cases, and examples matching exactly the visible cases. Each `hints.yaml` has levels 1–4 (1 direction, 2 data structure/pattern, 3 algorithm steps, 4 pseudocode). `starter.py`: skeleton with the exact signature, short docstring, TODO markers, and (for `bfs`/`dfs`) `from playground_support import emit_event` plus commented examples of the canonical state keys `visited`, `frontier`, `current`, `edge`. `reference.py`: working implementation passing all cases; for `bfs`/`dfs` import `emit_event` and emit meaningful events (`enqueue`/`dequeue`/`edge_examined`/`node_visited`/`push`/`pop`/`complete`) with the canonical state keys. `stage.yaml`: pick `exploration_questions` (e.g. how traversal order changes when neighbor order changes) and `completion_criteria` (all tests pass on Submit; expected behavior).

- [ ] **Step 3: Extend content validation and tests**

In `content/validate.py`, load playground via `load_playground(Settings().content_dir / "playground")` and run each `stage.reference_code` with `SubprocessRunner().run(..., stage_case_specs(stage))`; report failures and print `validated {n} reference solutions and {m} playground stages` (non-zero exit on failure). In `test_content_references.py` add `test_seed_playground_references_pass` looping over `load_playground(ROOT / "content" / "playground").projects.values()` and stages via `stage_case_specs`. In `test_playground_content.py` add `test_loads_route_planner_content` asserting one project, three ordered stages, and `load_playground(ROOT / "content" / "playground")` succeeds.

- [ ] **Step 4: Run verification**

Run: `cd backend && .venv/bin/pytest tests/test_playground_content.py tests/test_content_references.py tests/test_runner.py -q` and `make validate-content`.
Expected: PASS; output ends `validated 38 reference solutions and 3 playground stages`.

- [ ] **Step 5: Commit**

```bash
git add backend/app/services/harness_source.py backend/app/services/grading.py backend/app/content/validate.py backend/tests/test_runner.py backend/tests/test_content_references.py backend/tests/test_playground_content.py content/playground
git commit -m "content: add route planner playground project and reference validation"
```

## Task 3: Shared isolated subprocess runner and trace harness

**Files:**
- Modify: `backend/app/services/runner.py`
- Create: `backend/app/services/playground_traces.py`
- Test: `backend/tests/test_playground_traces.py`

**Interfaces:**
- In `runner.py`:
  - `@dataclass IsolatedOutcome(returncode: int | None, timed_out: bool, stdout: str, stderr: str, files: dict[str, str])`
  - `async def run_isolated(files: Mapping[str, str], entry: str, output_files: Sequence[str] = (), *, timeout_s: float = 8.0) -> IsolatedOutcome`
  - `SubprocessRunner._execute` uses `run_isolated`; behavior unchanged.
- In `playground_traces.py`:
  - `DEFAULT_TRACE_EVENT_LIMIT = 500`; `MAX_TRACE_EVENT_LIMIT = 2000`.
  - `@dataclass TraceEvent(step: int, type: str, ids: list[str], changes: dict[str, Any], state: dict[str, Any], explanation: str)`
  - `@dataclass TraceResult(status: Literal["ok","error","timeout"], events: list[TraceEvent], truncated: bool, result: Any, error_type: str | None, error_message: str | None, duration_ms: int)`
  - `def json_safe(value: Any) -> Any` — recursively keep primitives; dict → string keys, first 200 items; list/tuple/set → list, first 200 items; other → `repr(value)[:200]`.
  - `class TraceRunner`: `async def trace(self, code: str, function_name: str, args: Sequence[Any], *, event_limit: int = DEFAULT_TRACE_EVENT_LIMIT, timeout_s: float = 8.0) -> TraceResult`.

- [ ] **Step 1: Write failing trace tests**

In `backend/tests/test_playground_traces.py` define `TRACE_CODE`:

```python
TRACE_CODE = '''
from playground_support import emit_event

def walk(n):
    seen = []
    for i in range(n):
        seen.append(i)
        emit_event("node_visited", ids=[i], changes={"added": i},
                   state={"visited": list(seen), "current": i}, explanation=f"Visit {i}")
    return seen
'''
```

Tests (`pytest.mark.asyncio`):

- `test_records_ordered_events_and_result`: `TraceRunner().trace(TRACE_CODE, "walk", [3])` → `status == "ok"`, `result == [0,1,2]`, `[e.step for e in events] == [1,2,3]`, first `type == "node_visited"`, `ids == ["0"]`, `state == {"visited": [0], "current": 0}`, `explanation == "Visit 0"`, `truncated is False`.
- `test_truncates_at_event_limit`: `event_limit=2`, `len(events) == 2`, `truncated is True`, `result == [0,1,2]`.
- `test_coerces_non_json_values`: emit `changes={"s": {1, 2}}`, `state={"obj": object()}` → no crash, `isinstance(event.changes["s"], list)`, `isinstance(event.state["obj"], str)`.
- `test_error_keeps_recorded_events`: code emits one event then `raise ValueError("boom")` → `status == "error"`, `error_type == "ValueError"`, `error_message == "boom"`, one event.
- `test_timeout_keeps_partial_events`: code emits one event then `while True: pass`; call with `timeout_s=0.5` → `status == "timeout"`, one event.
- `test_rejects_invalid_event_limit_and_oversized_code`: `event_limit=0` / `2001` raises `ValueError`; code > 64 KiB raises `ValueError`.
- `test_solution_without_emit_event_returns_empty_trace`: `def double(n): return n * 2` → `status == "ok"`, `events == []`, `truncated is False`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && .venv/bin/pytest tests/test_playground_traces.py -q`
Expected: FAIL with `ModuleNotFoundError: No module named 'app.services.playground_traces'`.

- [ ] **Step 3: Extract `run_isolated` in `runner.py`**

Move temp-dir creation, file writing, env setup (`PATH`, `PYTHONHASHSEED=0`, `PYTHONDONTWRITEBYTECODE=1`, `LANG=C.UTF-8`, `LC_ALL=C.UTF-8`), `sys.executable -I <entry>`, `preexec_fn=_apply_limits`, capped stdout/stderr readers, `wait_for` timeout, process-group kill, and cleanup into `run_isolated`. Before deleting the temp dir, read each requested `output_files` entry that exists into `outcome.files` (UTF-8). `SubprocessRunner._execute` writes `solution.py`, `harness.py`, `cases.json`, calls `run_isolated(..., "harness.py", ["results.jsonl"], timeout_s=timeout_s)`, and parses `outcome.files.get("results.jsonl", "")` (change `_parse_results` to accept text). Return the same `RunResult` fields.

- [ ] **Step 4: Implement `playground_traces.py`**

`TraceRunner.trace`:
1. Validate `event_limit` in `1..MAX_TRACE_EVENT_LIMIT` and code size ≤ `MAX_CODE_BYTES` (raise `ValueError`).
2. Files: `solution.py` = code; `trace_input.json` = `json.dumps({"function_name": function_name, "args": list(args), "event_limit": event_limit})`; `trace_harness.py` = harness source.
3. `run_isolated(files, "trace_harness.py", ["trace_events.jsonl", "trace_result.json"], timeout_s=timeout_s)`.
4. Parse `trace_events.jsonl` line by line (skip blank/invalid JSON lines) into `TraceEvent` (defaults: `step=index+1`, `type="event"`, `ids=[]`, `changes={}`, `state={}`, `explanation=""`).
5. Parse `trace_result.json` if present: `status` is `ok` or `error`, plus `result`, `error_type`, `error_message`, `truncated`, `duration_ms`. `status = "timeout"` when `outcome.timed_out` or returncode in `(-SIGKILL, -SIGXCPU)`; else the file's status; if no result file and not timeout → `error` with `error_type="Error"`, `error_message="The trace harness exited without producing a result."`. `truncated` is the result's value, or `len(events) >= event_limit` when there is no result file. `duration_ms` is result's value or measured elapsed ms.

Harness source (`TRACE_HARNESS_SOURCE`): reads `trace_input.json`; defines `_events`, `_truncated`, `_limit`, `_write_event`, and `emit_event(event_type, *, ids=None, changes=None, state=None, explanation="")` that stops and sets `_truncated = True` once `len(_events) >= _limit`, otherwise appends `{"step": len+1, "type": str(event_type)[:100], "ids": [str(i) for i in (ids or [])][:50], "changes": json_safe(changes or {}), "state": json_safe(state or {}), "explanation": str(explanation)[:500]}` and appends the line to `trace_events.jsonl` (open/append/flush each event so partial events survive a kill). Register `types.ModuleType("playground_support")` with `.emit_event = emit_event` in `sys.modules`; load `solution.py` with `importlib.util`; call `getattr(module, spec["function_name"])(*spec["args"])`; write `trace_result.json` with `status`, JSON-safe `result` or `error_type`/`error_message`, `truncated`, `duration_ms`.

- [ ] **Step 5: Run all runner and trace tests**

Run: `cd backend && .venv/bin/pytest tests/test_playground_traces.py tests/test_runner.py -q`
Expected: PASS. Then run `.venv/bin/ruff check app/services && .venv/bin/mypy app`.

- [ ] **Step 6: Commit**

```bash
git add backend/app/services/runner.py backend/app/services/playground_traces.py backend/tests/test_playground_traces.py
git commit -m "feat: add isolated trace runner and shared subprocess helper"
```

## Task 4: Playground tables and catalog/progress/hint service

**Files:**
- Modify: `backend/app/db/models.py`
- Modify: `backend/app/config.py`
- Create: `backend/app/services/playground.py`
- Test: `backend/tests/test_playground_progress.py`

**Interfaces:**
- Tables in `db/models.py`: `PlaygroundStageProgress`, `PlaygroundAttempt`, `PlaygroundHintReveal` with columns from design §10 (`PlaygroundStageProgress` has a `UniqueConstraint("project_slug", "stage_slug")`).
- `Settings.playground_trace_limit: int = Field(default=500, ge=1, le=2000)`.
- In `app/services/playground.py`:
  - `@dataclass StageProgressView(completed: bool, completed_at: datetime | None, independent_completed: bool, max_hint_level: int, reference_revealed: bool)`
  - `@dataclass ProjectSummaryView(project: PlaygroundProject, stages_completed: int, started: bool, completed: bool, resume_stage_slug: str | None)`
  - `class PlaygroundHintOrderError(Exception)`
  - `def hint_text(stage: PlaygroundStage, level: int) -> str` (level 5 → `reference_code`, else matching hint text)
  - `class PlaygroundService(session, playground, settings)`:
    - `async def projects(self) -> list[ProjectSummaryView]`
    - `async def project_summary(self, project_slug: str) -> ProjectSummaryView` (`KeyError` if unknown)
    - `async def stage_progress(self, project_slug: str, stage_slug: str) -> StageProgressView` (`KeyError` if unknown)
    - `async def stage_progress_map(self, project: PlaygroundProject) -> dict[str, StageProgressView]`
    - `async def reveal_hint(self, project_slug: str, stage_slug: str, level: int) -> str`
    - `async def record_run_result(self, project_slug: str, stage_slug: str, code: str, mode: str, result: RunResult) -> StageProgressView`

- [ ] **Step 1: Write failing service tests**

`backend/tests/test_playground_progress.py` builds `PlaygroundRegistry(load_playground(ROOT / "content" / "playground"))`, a temp SQLite DB via `init_db`, and a `PlaygroundService(session, registry, Settings(...))`. Helper `run_result(passed: bool) -> RunResult` constructs `RunResult(status="passed" if passed else "failed", cases=[...], duration_ms=5, stdout="", stderr="")`. Tests:

- `test_catalog_starts_not_started_and_resumes_first_stage` — one project, `started is False`, `stages_completed == 0`, `resume_stage_slug == "graph-representation"`, `completed is False`.
- `test_reveal_hint_enforces_order_and_returns_reference_at_five` — level 2 first raises `PlaygroundHintOrderError`; level 0/6 raises `ValueError`; reveal 1..4 returns each hint text; re-revealing level 2 returns level 2 text; level 5 returns `reference_code`; `max_hint_level == 5`, `reference_revealed is True`.
- `test_submit_pass_completes_and_independent_resolve_upgrades` — passing `submit` with no hints → `completed`, `independent_completed`, `completed_at` set. New service on same DB reveals hint 1 on stage `bfs`, passing `submit` after hint → completed but `independent_completed is False`; record another passing `submit` without new hints → `independent_completed is True`, `completed_at` unchanged.
- `test_run_and_trace_never_complete` — passing `run` (mode `"run"`) leaves `completed is False` and `completed_at is None`; failed `submit` leaves incomplete.
- `test_resume_skips_completed_stages` — complete first two stages; `resume_stage_slug == "dfs"`; complete all → `completed is True`, `resume_stage_slug is None`, `stages_completed == 3`.
- `test_progress_persists_in_new_session` — close session, create new service, progress and `last_code` survive.
- `test_playground_writes_no_existing_progress_tables` — after run/submit/hint: query `Attempt`, `ProblemProgress`, `XpEvent`, `HintReveal`, `Mistake` counts are 0; `PlaygroundAttempt` count equals recorded runs; `PlaygroundHintReveal` count equals revealed hints.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && .venv/bin/pytest tests/test_playground_progress.py -q`
Expected: FAIL (`ImportError` for models/service).

- [ ] **Step 3: Add models and settings**

Add the three tables to `db/models.py` using existing `Mapped`/`mapped_column` style; use `Boolean` for `independent_completed` and `UniqueConstraint` in `__table_args__`. `max_hint_level`/`passed`/`total`/`hint_level`/`trace_events` default `0` and `server_default="0"`. Add `playground_trace_limit` to `Settings`.

- [ ] **Step 4: Implement `PlaygroundService` catalog/progress/hints**

- `_get_or_create(project_slug, stage_slug)` fetches by both keys or creates with `max_hint_level=0`, `independent_completed=False`, `updated_at=now`.
- `_view(row)` returns `StageProgressView(completed=row.completed_at is not None, completed_at=row.completed_at, independent_completed=bool(row.independent_completed), max_hint_level=row.max_hint_level, reference_revealed=row.max_hint_level >= 5)`.
- `projects` / `project_summary` compute `started` (any progress row for the project), completed count, `completed`, and `resume_stage_slug` = first stage in order without `completed_at`, else `None`.
- `reveal_hint`: validate project/stage via registry; `level < 1 or level > 5` → `ValueError("hint level must be between 1 and 5")`; fetch/create progress; if `level <= max_hint_level` return `hint_text`; if `level != max_hint_level + 1` raise `PlaygroundHintOrderError(f"hint {level} cannot be revealed before hint {max_hint_level + 1}")`; insert `PlaygroundHintReveal`; set `max_hint_level = level`; update `updated_at`; commit; return text.
- `record_run_result`: insert `PlaygroundAttempt(kind=mode, status=result.status, passed=sum(passed), total=len(cases), hint_level=max_hint_level, duration_ms=result.duration_ms, trace_events=0, created_at=now)`; update progress `last_code`, `last_attempt_at`, `updated_at`. When `mode == "submit" and result.status == "passed"`: load replay hint timestamps for stage; normalize SQLite datetimes to UTC-aware (mirror `_aware` in `services/progress.py`); compute `attributed = attributed_hint_level(hints, aware(progress.last_pass_at))` (reuse `app.core.mastery.attributed_hint_level`); set `completed_at = progress.completed_at or now`; if `attributed == 0` set `independent_completed = True`; set `last_pass_at = now`. Commit; return view. (Do not touch `Attempt` or any other table.)

- [ ] **Step 5: Run tests and checks**

Run: `cd backend && .venv/bin/pytest tests/test_playground_progress.py -q`
Expected: PASS. Then `.venv/bin/ruff check app && .venv/bin/mypy app`.

- [ ] **Step 6: Commit**

```bash
git add backend/app/db/models.py backend/app/config.py backend/app/services/playground.py backend/tests/test_playground_progress.py
git commit -m "feat: persist playground progress, hints, and attempts"
```

## Task 5: Run and trace orchestration in the service

**Files:**
- Modify: `backend/app/services/grading.py`
- Modify: `backend/app/api/problems.py`
- Modify: `backend/app/services/playground.py`
- Test: `backend/tests/test_playground.py`

**Interfaces:**
- In `grading.py`: `run_error(result: RunResult) -> RunErrorOut | None` (moved verbatim from `api/problems.py`); `api/problems.py` imports and uses it.
- Added in `playground.py`:
  - `class PlaygroundInputError(ValueError)`; `class ScenarioNotFoundError(Exception)`.
  - `@dataclass GraphView(nodes: list[str], edges: list[list[str]])`; `@dataclass VisualizationView(type: str, graph: GraphView | None = None)`.
  - `@dataclass RunOutcome(result: RunResult, progress: StageProgressView)`
  - `@dataclass TraceOutcome(result: TraceResult, visualization: VisualizationView | None, event_limit: int, progress: StageProgressView)`
  - `def resolve_trace_args(stage: PlaygroundStage, scenario_id: str | None, args: list[Any] | None) -> list[Any]`
  - `def graph_visualization(stage: PlaygroundStage, args: Sequence[Any]) -> VisualizationView | None`
  - `async def PlaygroundService.run_stage(project_slug, stage_slug, code, mode) -> RunOutcome`
  - `async def PlaygroundService.trace_stage(project_slug, stage_slug, code, *, scenario_id=None, args=None, event_limit=None) -> TraceOutcome`

- [ ] **Step 1: Write failing service tests**

`backend/tests/test_playground.py` uses the same temp-DB helpers as Task 4 and the real Route Planner content; obtain `bfs` reference/starter code from `registry.stage("route-planner", "bfs")`. Tests:

- `test_run_executes_visible_cases_only` — `run_stage(..., code=reference, mode="run")` → `status == "passed"`, `len(result.cases) == 2` (only visible), progress not completed, `PlaygroundAttempt` has one `kind="run"` row with `trace_events == 0`.
- `test_submit_runs_all_cases_and_completes` — `mode="submit"` → `len(cases) == 8` (2 visible + 6 hidden), status passed, completed true, `last_code` equals submitted code.
- `test_resolve_trace_args_defaults_scenario_custom` — no args → first visible test args; `scenario_id="city-center"` → scenario args; unknown scenario → `ScenarioNotFoundError`; both scenario and args → `PlaygroundInputError`; wrong arity → `PlaygroundInputError`; args serializing over 16 KiB → `PlaygroundInputError`.
- `test_graph_visualization_derives_sorted_graph` — `graph_visualization(bfs_stage, [{"B":["A"],"A":["B","C"]}, "A"])` → `VisualizationView(type="graph", graph=GraphView(nodes=["A","B","C"], edges=[["A","B"],["A","C"]]))` (unique undirected sorted edges); graph with 65 nodes → `PlaygroundInputError`; `graph-representation` stage returns `None`.
- `test_trace_stage_records_events_visualization_and_attempt` — trace `bfs` reference with scenario `city-center` → status ok, events nonempty, visualization graph nodes/edges, progress unchanged (not completed), one `PlaygroundAttempt(kind="trace", trace_events=len(events))`, `last_code` updated.
- `test_trace_event_limit_is_applied` — `event_limit=2` → `len(result.events) == 2`, `truncated True`, `outcome.event_limit == 2`; `event_limit=0` and `2001` raise `PlaygroundInputError`; `None` uses `settings.playground_trace_limit`.
- `test_starter_code_traces_with_no_events` — trace `"def bfs(graph, start):\n    return []\n"` with scenario `city-center` → `status == "ok"`, `events == []`, `truncated is False`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && .venv/bin/pytest tests/test_playground.py -q`
Expected: FAIL (`ImportError` of `PlaygroundInputError` / missing methods).

- [ ] **Step 3: Implement grading `run_error` move**

Move the `_run_error` helper from `api/problems.py` to `grading.py` as `run_error`, update `problems.py` import/call; run `pytest tests/test_api_run.py -q` to confirm unchanged.

- [ ] **Step 4: Implement `run_stage`, `trace_stage`, and input/visualization helpers**

- `run_stage`: fetch project/stage via registry (`KeyError` bubbles); call `SubprocessRunner().run(code, stage_case_specs(stage, visible_only=(mode == "run")), timeout_s=self.settings.runner_timeout_s)`; call `record_run_result(...)`; return `RunOutcome(result, progress)`.
- `resolve_trace_args`: both `scenario_id` and `args` → `PlaygroundInputError("provide either scenario_id or args")`; `scenario_id` lookup in `stage.scenarios` (unknown → `ScenarioNotFoundError`); `args` not None → must be list with `len(args) == len(stage.meta.parameters)` and `len(json.dumps(args, separators=(",", ":"))) <= 16384`; neither → `next(case.args for case in stage.tests if case.visible)`.
- `graph_visualization`: return `None` unless `stage.meta.visualization == "graph"`. Accept args[0] as adjacency dict (`{node: [neighbors...]}`) or edge list (`[[a, b], ...]`); collect string node IDs; if > 64 nodes raise `PlaygroundInputError("graph input exceeds 64 nodes")`; edges are unique undirected pairs `sorted([str(u), str(v)])`, sorted; nodes sorted. Return `VisualizationView("graph", GraphView(nodes, edges))`.
- `trace_stage`: resolve args; validate `event_limit` (`None` → `settings.playground_trace_limit`; outside `1..2000` → `PlaygroundInputError`), compute `visualization = graph_visualization(stage, args)` (validates node cap before running); call `TraceRunner().trace(code, stage.meta.function_name, args, event_limit=limit, timeout_s=settings.runner_timeout_s)`; insert `PlaygroundAttempt(kind="trace", status=result.status, passed=0, total=0, hint_level=max_hint_level, duration_ms=result.duration_ms, trace_events=len(result.events))` and update `last_code`/`last_attempt_at`/`updated_at` via a `record_trace_result` helper (reuse `_get_or_create`); commit; return `TraceOutcome(result, visualization, limit, progress)`.

- [ ] **Step 5: Run tests**

Run: `cd backend && .venv/bin/pytest tests/test_playground.py tests/test_playground_progress.py tests/test_api_run.py -q`
Expected: PASS. Then `.venv/bin/ruff check app && .venv/bin/mypy app`.

- [ ] **Step 6: Commit**

```bash
git add backend/app/services/grading.py backend/app/api/problems.py backend/app/services/playground.py backend/tests/test_playground.py
git commit -m "feat: orchestrate playground stage runs and traces"
```

## Task 6: Playground API schemas, router, and app wiring

**Files:**
- Create: `backend/app/schemas/playground.py`
- Create: `backend/app/api/playground.py`
- Modify: `backend/app/api/deps.py`
- Modify: `backend/app/main.py`
- Test: `backend/tests/test_api_playground.py`

**Interfaces:**
- Schemas (`app/schemas/playground.py`): `PlaygroundStageProgressOut`, `PlaygroundStageSummaryOut`, `PlaygroundProjectSummaryOut`, `PlaygroundProjectDetailOut`, `PlaygroundScenarioOut`, `PlaygroundStageDetailOut`, `PlaygroundRunRequest(code: str, mode: Literal["run","submit"])`, `PlaygroundRunResponse(status, cases: list[CaseOut], summary: RunSummaryOut, error: RunErrorOut | None, progress: PlaygroundStageProgressOut)`, `PlaygroundTraceRequest(code: str, scenario_id: str | None = None, args: list[Any] | None = None, event_limit: int | None = Field(default=None, ge=1, le=2000))`, `TraceEventOut(step, type, ids, changes, state, explanation)`, `PlaygroundGraphOut(nodes, edges)`, `PlaygroundVisualizationOut(type, graph: PlaygroundGraphOut | None)`, `PlaygroundTraceResponse(status, result, error, events, truncated, event_limit, visualization, progress)`. Reuse `ParameterOut`, `ExampleOut`, `HintOut` from `schemas.catalog`.
- Router endpoints exactly as design §8 under prefix `/api/playground`.
- `deps.py`: `get_playground(request) -> PlaygroundRegistry`; `get_playground_service(...) -> PlaygroundService`.
- `main.py` lifespan: `app.state.playground = PlaygroundRegistry(load_playground(settings.content_dir / "playground"))`; include `playground.router`.

- [ ] **Step 1: Write failing API tests**

`backend/tests/test_api_playground.py` (uses existing `client` fixture). Tests:

- `test_catalog_and_project_detail` — `GET /api/playground/projects` → one `route-planner`, `stages_total == 3`, `stages_completed == 0`, `started is False`, `resume_stage_slug == "graph-representation"`; `GET /api/playground/projects/route-planner` → `overview` non-empty, `objectives` non-empty, three stages ordered `graph-representation`, `bfs`, `dfs`.
- `test_stage_detail_hides_reference_and_unrevealed_hints` — `GET .../stages/bfs` → `starter_code` non-empty, `reference_revealed is False`, `reference_code is None`, `hints == []`, `visualization == "graph"`, 2 `examples`, 3 `scenarios` with `city-center`, `prev_stage_slug == "graph-representation"`, `next_stage_slug == "dfs"`, `last_code is None`.
- `test_hint_ladder_and_reference_reveal` — `POST .../hints/2` → 409; reveal 1 → `{"level":1,"text":...}`; reveal 1 again → same text; reveal 2→3→4; reveal 4 again idempotent; `POST .../hints/5` → text equals `reference_code`; `GET` stage now has 4 hints, `reference_revealed is True`, `reference_code` non-null; `POST .../hints/6` → 422; `POST .../hints/0` → 422.
- `test_run_visible_only_and_submit_redacts_hidden` — post `starter_code` with `mode="run"` → 2 cases, both visible, status failed; response JSON for `mode="submit"` with `starter_code` → 8 cases; for each hidden case `expected is None`, `actual is None`, `error_message is None`; visible cases show values. Post `reference_code` `mode="submit"` → passed, `progress.completed is True`; `GET /api/profile` `total_xp == 0`; `GET /api/dashboard` `recent_attempts == []`; `GET /api/playground/projects` shows `stages_completed == 1`, `started is True`.
- `test_trace_with_scenario_returns_events_and_graph` — post reference code with `{"scenario_id": "city-center"}` → `status == "ok"`, `events` non-empty with `step == 1` first, `visualization.type == "graph"`, graph nodes include `"A"`, `"B"`, edges nonempty; `progress.completed is False`.
- `test_trace_defaults_custom_and_validation` — no scenario/args returns ok using first visible case; custom `args: [{"A":["B"],"B":["A"]}, "A"]` returns ok; both sent → 422; unknown scenario → 404; wrong arity → 422; `{"args": "x"}` type error → 422; `event_limit: 2` → `len(events) == 2`, `truncated is True`; `event_limit: 0` → 422; oversized code → 413.
- `test_unknown_project_or_stage_returns_404` — `/projects/nope`, `/projects/route-planner/stages/nope` → 404; and `GET` trace/run on unknown → 404.
- `test_startup_fails_on_missing_playground_content` — copy `content`, remove `playground/route-planner/project.yaml`; `create_app(...)` startup raises `PlaygroundContentError` (import from `app.playground.loader`).

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd backend && .venv/bin/pytest tests/test_api_playground.py -q`
Expected: FAIL (404s / import errors).

- [ ] **Step 3: Implement schemas and router**

Build endpoints:

- `GET /projects` → `service.projects()` mapped to `PlaygroundProjectSummaryOut`.
- `GET /projects/{project}` → `service.project_summary` mapped to `PlaygroundProjectDetailOut` with stages from `service.stage_progress_map`.
- `GET /projects/{project}/stages/{stage}` → resolve project/stage; reveal hints filtered `level <= max_hint_level` and `level <= 4`; `reference_code = stage.reference_code if max_hint_level >= 5 else None`; `last_code` from progress row (`None` if no row); `examples` from visible tests; `scenarios`; `prev_stage_slug`/`next_stage_slug` from project stages order.
- `POST .../hints/{level}` → catch `PlaygroundHintOrderError` → 409, `ValueError` → 422, `KeyError` → 404.
- `POST .../run` → reject `len(code.encode()) > 65536` → 413; call `run_stage`; catch `KeyError` → 404; map `RunOutcome` with `redact_for_client(result.cases)` and `run_error(result)`.
- `POST .../trace` → reject oversized code → 413; call `trace_stage`; catch `ScenarioNotFoundError` → 404, `PlaygroundInputError` / `ValueError` → 422, `KeyError` → 404. Build `TraceEventOut` for each event, `PlaygroundVisualizationOut` from `outcome.visualization`, and `RunErrorOut(type=result.error_type or "Error", message=result.error_message or "Trace failed.")` only when `status == "error"`.

Resolve project/stage via `service.playground` at the start of each route so unknown paths return 404 before any work.

- [ ] **Step 4: Wire app startup and dependencies**

Add `get_playground`/`get_playground_service` in `deps.py`; in `main.py` lifespan load `PlaygroundRegistry(load_playground(settings.content_dir / "playground"))` and store on `app.state.playground`; `app.include_router(playground.router)`.

- [ ] **Step 5: Run tests and full backend suite**

Run: `cd backend && .venv/bin/pytest tests/test_api_playground.py -q` then `.venv/bin/pytest -q`.
Expected: all PASS. Then `.venv/bin/ruff check . && .venv/bin/mypy app`.

- [ ] **Step 6: Commit**

```bash
git add backend/app/schemas/playground.py backend/app/api/playground.py backend/app/api/deps.py backend/app/main.py backend/tests/test_api_playground.py
git commit -m "feat: expose algorithm playground API"
```

## Task 7: Frontend types, Playground hooks, and optional mistake picker

**Files:**
- Modify: `frontend/src/api/types.ts`
- Create: `frontend/src/hooks/playground.ts`
- Modify: `frontend/src/components/ResultsPanel.tsx`
- Test: `frontend/src/components/ResultsPanel.test.tsx`

**Interfaces:**
- Types: `PlaygroundStageProgress {completed, completed_at, independent_completed, max_hint_level, reference_revealed}`, `PlaygroundProjectSummary {slug, title, domain, short_description, difficulty, estimated_minutes, related_patterns, algorithms, stages_total, stages_completed, started, completed, resume_stage_slug}`, `PlaygroundStageSummary {slug, title, order, progress}`, `PlaygroundProjectDetail {slug, title, domain, short_description, difficulty, estimated_minutes, objectives, related_patterns, algorithms, prerequisites, overview, stages}`, `PlaygroundScenario {id, title, description, args}`, `PlaygroundStageDetail {...}` (all fields of design §8.1, including `prev_stage_slug`, `next_stage_slug`, `last_code`), `TraceEvent`, `PlaygroundGraph`, `PlaygroundVisualization`, `PlaygroundRunResponse`, `PlaygroundTraceResponse`.
- Hooks in `hooks/playground.ts`:
  - `usePlaygroundProjects()`, `usePlaygroundProject(slug)`, `usePlaygroundStage(projectSlug, stageSlug)`
  - `useRevealPlaygroundHint(projectSlug, stageSlug)` → `mutate(level: number)` (POST `/api/playground/projects/${project}/stages/${stage}/hints/${level}`, body `{}`)
  - `useRunPlaygroundStage(projectSlug, stageSlug)` → `mutateAsync({code, mode})`
  - `useTracePlaygroundStage(projectSlug, stageSlug)` → `mutateAsync({code, scenarioId?, args?, eventLimit?})` sends `{code, scenario_id: scenarioId ?? null, args: args ?? null, event_limit: eventLimit ?? null}`.
  - All mutations invalidate `["playground-stage", project, stage]`, `["playground-project", project]`, `["playground-projects"]`.
- `ResultsPanel`: `mistakeType?: string | null` and `onClassify?: (type: string) => void`; render `MistakePicker` only when `onClassify` is provided and `status !== "passed"`.

- [ ] **Step 1: Add a failing ResultsPanel test**

In `ResultsPanel.test.tsx` add: render `ResultsPanel` with `status="failed"`, `cases=[]`, `summary={{total:0, passed:0, failed:0, duration_ms:0}}`, `mistakeType={null}` and **no** `onClassify`; assert `screen.queryByText(/classify the mistake/i)` is absent. Existing tests that pass `onClassify` still see the picker.

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd frontend && npm run test -- src/components/ResultsPanel.test.tsx`
Expected: FAIL (TypeScript/required prop error, or picker missing check).

- [ ] **Step 3: Implement types, hooks, and ResultsPanel change**

Add the TypeScript interfaces and hooks using `apiGet`/`apiPost` like `hooks/queries.ts`. Update `ResultsPanel.tsx` props to optional and guard the picker render. Keep problem-page callers unchanged.

- [ ] **Step 4: Run tests and typecheck**

Run: `cd frontend && npm run test -- src/components/ResultsPanel.test.tsx && npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/api/types.ts frontend/src/hooks/playground.ts frontend/src/components/ResultsPanel.tsx frontend/src/components/ResultsPanel.test.tsx
git commit -m "feat: add playground client hooks and optional mistake picker"
```

## Task 8: Playground catalog, project view, routes, and navigation

**Files:**
- Create: `frontend/src/components/playground/PlaygroundCatalog.tsx`
- Create: `frontend/src/components/playground/PlaygroundProjectView.tsx`
- Create: `frontend/src/pages/Playground.tsx`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/AppShell.tsx`
- Test: `frontend/src/pages/Playground.test.tsx`, `frontend/src/App.test.tsx`

**Interfaces:**
- `Playground` page reads `useParams<{ project?: string; stage?: string }>()`; renders `<PlaygroundCatalog />` with no project, `<PlaygroundProjectView projectSlug={project} />` with project only, and (Task 9) `<PlaygroundWorkspace projectSlug={project} stageSlug={stage} />` with both. In Task 8, render a minimal placeholder `<p data-testid="workspace-placeholder">Experiment workspace coming soon.</p>` for the stage route until Task 9 replaces it.
- Routes: `playground`, `playground/:project`, `playground/:project/stages/:stage`. `AppShell` nav adds `<Link to="/playground">Playground</Link>`.
- `PlaygroundCatalog` groups projects by `domain`, shows a card per project with title, short description, difficulty, estimated minutes, algorithms, `stages_completed/stages_total`, completed/resume badge, and a link to `/playground/${slug}` (label `Open project` or `Resume`).
- `PlaygroundProjectView` renders back link to `/playground`, title, domain/difficulty/time, overview Markdown (`react-markdown` + `remark-gfm`), objectives list, related patterns/algorithms/prerequisites chips, ordered stage cards with status (`Completed`/`Independent` badges when applicable, else `Not started`), each linking to `/playground/${project}/stages/${stage.slug}`, and a Resume link to `${project}/stages/${resume_stage_slug}` when not complete.

- [ ] **Step 1: Write failing page tests**

In `frontend/src/pages/Playground.test.tsx`, mock `apiGet` like `Problem.test.tsx`; define fixtures `PROJECT_SUMMARY`, `PROJECT_DETAIL` (two/three stages with progress), and render with `renderWithQuery(<Routes>…` matching `Playground` path routes.

- `test_catalog_lists_projects_by_domain_with_progress` — at `/playground`: finds `Graphs and Pathfinding`, `Route Planner`, description, `0/3` progress text, and a link to `/playground/route-planner`.
- `test_project_view_shows_overview_stages_and_resume` — at `/playground/route-planner`: overview Markdown text, objective, stage titles in order, and `Resume` link to `/playground/route-planner/stages/graph-representation`; when stage 1 is complete, resume targets `bfs`; when all complete, no Resume link and a completed badge shows.
- `test_workspace_route_is_rendered_for_stage` — at `/playground/route-planner/stages/bfs` (can be added after Task 9; at this task assert the route exists and renders a loading/placeholder state).
- Extend `App.test.tsx` to assert the `Playground` nav link is present.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd frontend && npm run test -- src/pages/Playground.test.tsx src/App.test.tsx`
Expected: FAIL (unknown routes / missing elements).

- [ ] **Step 3: Implement catalog, project view, routes, nav**

Use existing Tailwind patterns (`rounded-xl border border-white/10 bg-panel p-4/p-5`, `text-muted`, `text-gold`, `text-emerald`, `text-rose`), loading (`Loading playground…`) and `EmptyState` for failures. Import `usePlaygroundProjects`/`usePlaygroundProject` from `hooks/playground`. Update `App.tsx` and `AppShell.tsx`.

- [ ] **Step 4: Run tests and typecheck**

Run: `cd frontend && npm run test -- src/pages/Playground.test.tsx src/App.test.tsx && npm run typecheck`
Expected: PASS (workspace placeholder test allowed until Task 9).

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/Playground.tsx frontend/src/pages/Playground.test.tsx frontend/src/components/playground/PlaygroundCatalog.tsx frontend/src/components/playground/PlaygroundProjectView.tsx frontend/src/App.tsx frontend/src/components/AppShell.tsx frontend/src/App.test.tsx
git commit -m "feat: add playground catalog, project page, and navigation"
```

## Task 9: Experiment workspace — editor, run/submit, hints, reset

**Files:**
- Create: `frontend/src/components/playground/StageBrief.tsx`
- Create: `frontend/src/components/playground/PlaygroundWorkspace.tsx`
- Modify: `frontend/src/pages/Playground.tsx`
- Test: `frontend/src/components/playground/PlaygroundWorkspace.test.tsx`, extend `frontend/src/pages/Playground.test.tsx`

**Interfaces:**
- `StageBrief({ stage })` renders objective, statement Markdown, constraints list, exploration questions list, completion criteria list, and signature (`function_name`, parameters, return type, complexity).
- `PlaygroundWorkspace({ projectSlug, stageSlug })`:
  - Queries `usePlaygroundStage`. Initializes local `code` once per `stageSlug` to `last_code` when non-empty, else `starter_code`; local `progress` state synced from `stage.progress` and updated from run responses; local `result: PlaygroundRunResponse | null`.
  - Header: back link to `/playground/${projectSlug}`, title, prev/next stage links when present (`aria-label`/text `Previous stage` / `Next stage`), completion badge (`Completed` / `Independent` / `In progress`).
  - Layout: brief column (`StageBrief` + reused `HintLadder` with stage hints/reference and `useRevealPlaygroundHint`) and workspace column containing reused `CodeEditor`, reused `RunControls` (`Run visible tests` → `mode: "run"`, `Submit` → `mode: "submit"`), a `Reset template` button, optional restore notice, safety copy line, error message, and `ResultsPanel` (without `onClassify`/mistake picker).
  - `Reset template` sets `code = stage.starter_code`, clears `result` and any trace state (prop/hook added in Task 10), and resets a trace key/counter so playback clears.
  - After a run/submit response: set `result`, set `progress = response.progress`; catch errors into a local error string.
  - After hint reveal: mutation invalidates stage; keep local code untouched.

- [ ] **Step 1: Write failing workspace tests**

`PlaygroundWorkspace.test.tsx` mocks `../CodeEditor` like `Problem.test.tsx` to expose `data-testid="code-editor-value"` and mocks `apiGet` for `/api/playground/projects/route-planner/stages/bfs` returning `STAGE` (fields from design §8.1, `starter_code` containing `raise NotImplementedError`, `last_code: null`, `progress` default, `hints: []`, `scenarios: [CITY]`, `visualization: "graph"`). Mock `apiPost` as `vi.fn()`.

- `test_restores_last_code_else_starter` — with `last_code: "def bfs(...): ..."` editor shows it; with `last_code: null` editor shows starter.
- `test_run_and_submit_post_code_and_render_results` — click `Run visible tests`; assert POST `/api/playground/projects/route-planner/stages/bfs/run` with `{code, mode: "run"}`; resolve with failed response (2 visible cases) and assert `ResultsPanel` shows `failed`, `0/2 passed`, and case names; then Submit posts `mode: "submit"` returning `passed` + `progress.completed = true` and header shows `Completed`. No mistake picker is rendered.
- `test_hint_ladder_reveals_in_order` — `vi.spyOn(window, "confirm").mockReturnValue(true)`; hints empty initially, `Hint 1` enabled, click → POST hints/1; after mocked refetch with hint 1, its text appears and `Hint 2` enables; reveal-reference button disabled until 4 hints then calls `POST .../hints/5`.
- `test_reset_template_restores_starter_and_clears_results` — edit code via `onChange`? (editor mock can expose a button or use `fireEvent.change` on a textarea in mock), run, click `Reset template`; editor shows starter and results disappear.
- `test_stage_navigation_links` — prev/next links point to `/playground/route-planner/stages/{slug}`.
- In `pages/Playground.test.tsx`, update the workspace route test to assert the workspace title renders after data loads.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd frontend && npm run test -- src/components/playground/PlaygroundWorkspace.test.tsx src/pages/Playground.test.tsx`
Expected: FAIL (missing component).

- [ ] **Step 3: Implement `StageBrief` and `PlaygroundWorkspace`**

Use `ReactMarkdown` + `remarkGfm`, existing `CodeEditor`, `RunControls`, `ResultsPanel`, `HintLadder`, and hooks. Keep `data-testid` hooks for tests (`stage-progress-badge`, `restore-notice` optional). TypeScript strict: type all response states.

- [ ] **Step 4: Run tests and typecheck**

Run: `cd frontend && npm run test -- src/components/playground/PlaygroundWorkspace.test.tsx src/pages/Playground.test.tsx && npm run typecheck && npm run lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/playground/StageBrief.tsx frontend/src/components/playground/PlaygroundWorkspace.tsx frontend/src/pages/Playground.tsx frontend/src/components/playground/PlaygroundWorkspace.test.tsx frontend/src/pages/Playground.test.tsx
git commit -m "feat: add playground stage workspace with editor, tests, and hints"
```

## Task 10: Trace panel, graph visualizer, and playback controls

**Files:**
- Create: `frontend/src/components/playground/GraphVisualizer.tsx`
- Create: `frontend/src/components/playground/TracePlayer.tsx`
- Create: `frontend/src/components/playground/TracePanel.tsx`
- Modify: `frontend/src/components/playground/PlaygroundWorkspace.tsx`
- Test: `frontend/src/components/playground/GraphVisualizer.test.tsx`, `TracePlayer.test.tsx`, `PlaygroundWorkspace.test.tsx`

**Interfaces:**
- `GraphVisualizer({ graph, event }: { graph: PlaygroundGraph; event: TraceEvent | null })`:
  - SVG `viewBox="0 0 400 300"`, deterministic circular layout: node `i` at angle `-90° + i * 360°/n`, center `(200, 150)`, radius `110` (single node at center).
  - Reads `state.visited`, `state.frontier`, `state.current`, `state.edge` (fallback `event.ids` when `event.type === "edge_examined"` and two ids). Coerce lists with `Array.isArray`.
  - Each node is a `<g data-testid="node-{id}" data-status="current|frontier|visited|unvisited">` with a `<circle>` (fill via CSS var: gold/current, gold/amber frontier, emerald visited, panel/muted unvisited) and label `<text>`; edges are `<line data-testid="edge-{u}-{v}" data-active="true|false">` (active when examined edge matches either direction); legend labels for Current, Frontier, Visited, Unvisited. Render nothing harmful for empty nodes.
- `TracePlayer({ events, truncated, eventLimit, renderAt }: { events: TraceEvent[]; truncated: boolean; eventLimit: number; renderAt: (event: TraceEvent | null) => ReactNode })`:
  - State: `index` (0-based; starts 0), `playing` (false), `speed` (`"0.5" | "1" | "2"`, default `"1"`). Interval ms: 2x→400, 1x→800, 0.5x→1600.
  - Resets to index 0 / paused whenever `events` identity changes.
  - Controls: `Previous` (idx-1), `Play`/`Pause`, `Next` (idx+1), `Reset` (idx 0, pause), speed `<select aria-label="Playback speed">`, step label `Step {index+1} / {events.length}`, current event `type` and `explanation`, collapsible state snapshot `<pre>`, clickable timeline list of events (button per step, current highlighted), `renderAt(events[index] ?? null)`.
  - Play advances every interval; stops at last step. Cleanup interval on unmount/pause. Empty events: show `No trace events were recorded. Call emit_event(...) in your implementation to record steps.` and skip step label. Truncated: show `Trace truncated at {eventLimit} events.`
- `TracePanel({ stage, code, resetKey, onProgress }: { stage: PlaygroundStageDetail; code: string; resetKey: number; onProgress: (progress: PlaygroundStageProgress) => void })`:
  - Guard: render `null` when `stage.visualization === null`.
  - Uses `useTracePlaygroundStage(stage.project_slug, stage.slug)`.
  - Scenario `<select aria-label="Scenario">` with one option per `stage.scenarios` plus `Custom JSON`. Default to first scenario id, or `custom` when no scenarios. When custom is selected, show `<textarea aria-label="Custom input (JSON array)">` prefilled with `JSON.stringify(selectedScenario.args ?? stage.examples[0]?.args ?? [], null, 2)` when switching to custom.
  - `Trace` button sends `{code, scenarioId}` for a scenario or `{code, args: JSON.parse(customArgs)}` for custom; invalid JSON or non-array shows `<p role="alert">Input must be a JSON array of arguments.</p>` and does not POST. On response: store it, call `onProgress(response.progress)`, clear error. On request failure show `<p role="alert">` with the message. Status `error`/`timeout` shows a message (and error details for error).
  - On success render `TracePlayer` with `renderAt={(event) => response.visualization?.type === "graph" && response.visualization.graph ? <GraphVisualizer graph={response.visualization.graph} event={event} /> : null}`.
  - Reset from workspace: pass a `resetKey: number` prop (incremented by `Reset template` and by each new stage) so `TracePanel` clears its response/error/selection and `TracePlayer` resets.

- [ ] **Step 1: Write failing unit tests**

`GraphVisualizer.test.tsx`:
- `test_marks_node_statuses_from_state` — graph nodes `["A","B","C"]`, edges `[["A","B"],["B","C"]]`; event state `{visited:["A"], frontier:["B"], current:"C"}` → `node-A` status visited, `node-B` frontier, `node-C` current.
- `test_highlights_examined_edge_and_handles_missing_state` — event `{type:"edge_examined", ids:["A","B"], state:{}}` → `edge-A-B` active true, others false; `event=null` → all `unvisited` and no active edges.

`TracePlayer.test.tsx` (use `vi.useFakeTimers()` and `vi.advanceTimersByTime`):
- `test_step_controls_and_explanation` — 3 events; shows `Step 1 / 3`, first explanation; Next → step 2; Previous → step 1; Reset → step 1; `renderAt` receives the current event.
- `test_play_advances_and_stops_at_end` — click Play; advance 1600ms → step 3; further time stays at 3 and button shows Play again.
- `test_speed_changes_interval` — select 2x; play; advance 400ms → advances one step.
- `test_timeline_click_selects_step` — click timeline button for step 2.
- `test_truncated_and_empty_messages` — empty events shows the emit_event hint; truncated shows `Trace truncated at 5 events.`

Extend `PlaygroundWorkspace.test.tsx`:
- `test_trace_scenario_renders_graph_and_playback` — mock POST trace response `{status:"ok", result:["A","B"], error:null, events:[{step:1,type:"enqueue",ids:["A"],changes:{},state:{frontier:["A"],current:null,visited:[]},explanation:"Start at A"},{step:2,type:"node_visited",ids:["A"],changes:{},state:{visited:["A"],frontier:[],current:"A"},explanation:"Visited A"}], truncated:false, event_limit:500, visualization:{type:"graph",graph:{nodes:["A","B"],edges:[["A","B"]]}}, progress: STAGE.progress}`; select `city-center` (default); click `Trace`; assert POST body `{code, scenario_id:"city-center", args:null, event_limit:null}`; graph renders `node-A` and `node-B`; click `Next` → `node-A` becomes visited.
- `test_custom_input_validates_json` — choose `Custom JSON`; enter `not json`; click Trace → alert text, no POST; enter `[{"A":["B"],"B":["A"]},"A"]` → POST body includes `args` array and `scenario_id: null`.
- `test_reset_template_clears_trace` — trace then click `Reset template`; trace graph/step UI disappears and code resets to starter.
- `test_stage_without_visualization_hides_trace_panel` — stage `graph-representation` (`visualization: null`) renders no `Trace` button.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd frontend && npm run test -- src/components/playground/GraphVisualizer.test.tsx src/components/playground/TracePlayer.test.tsx src/components/playground/PlaygroundWorkspace.test.tsx`
Expected: FAIL (missing components / trace UI).

- [ ] **Step 3: Implement GraphVisualizer, TracePlayer, TracePanel; integrate into workspace**

Add the trace panel to the workspace's right/trace column when `stage.visualization !== null` (`xl:grid-cols-2` inside the workspace area so editor and visualization sit side by side; stack otherwise). Maintain `resetKey` in `PlaygroundWorkspace`; increment on `Reset template` and stage slug change. Keep `onProgress={(progress) => setProgress(progress)}`. Ensure importing new deterministic components does not break existing tests.

- [ ] **Step 4: Run frontend tests, typecheck, lint**

Run: `cd frontend && npm run test && npm run typecheck && npm run lint`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/playground frontend/src/pages/Playground.tsx
git commit -m "feat: add trace playback and graph visualization to playground"
```

## Task 11: Documentation and full verification

**Files:**
- Modify: `README.md`, `CLAUDE.md`

**Interfaces:**
- README "What is included" gains Algorithm Playground (Route Planner, catalog/stages, tests, trace playback, scenarios/custom input, hints; milestones 1–2); a short "Playground" section explains routes, how to add projects/stages under `content/playground/`, `make validate-content`, trace `emit_event` usage, and that Playground progress is separate from XP/mastery.
- CLAUDE.md updates: repository layout includes `content/playground/`; architecture adds `app/playground/`, `services/playground.py`, `services/playground_traces.py`, `api/playground.py`, `playground_*` tables; domain rules add Playground completion/independence/refusal-to-affect-XP rules; routes list adds Playground. Keep `CLAUDE-algorithm-playground.md` unchanged.

- [ ] **Step 1: Update the two docs**

Edit the sections above concisely; do not change unrelated guidance or the existing domain rules.

- [ ] **Step 2: Run the complete gate**

Run:
```bash
make validate-content
make check
```
Expected: `validated 38 reference solutions and 3 playground stages`; ruff, mypy, pytest, oxlint, tsc, and vitest all pass.

- [ ] **Step 3: Manual smoke check (optional, recommended)**

Run `make dev-backend` and `make dev-frontend`; open `/playground`, open Route Planner, run starter and reference code on BFS, reveal hints in order, run a trace on `city-center`, step through playback, vary speed, switch to custom JSON, reset the template, and reload to confirm progress and `last_code` persist. Verify no console errors.

- [ ] **Step 4: Commit**

```bash
git add README.md CLAUDE.md
git commit -m "docs: document the algorithm playground"
```

## Plan self-review notes

- Spec coverage: content model/loader (Tasks 1–2), trace model/harness (Tasks 3, 5, 10), API contracts (Task 6), persistence/progress rules (Task 4), UI workflow/reuse (Tasks 7–10), validation/safety/tests (Tasks 1–6, 10), docs (Task 11). Milestones 3–6 are explicitly out of scope and outlined in the design.
- Review Focus items are pinned to tests: no-event/non-JSON trace (Task 3), custom input/timeout validation (Tasks 3, 5, 6), independent-completion/hint attribution and no XP/Attempt leakage (Task 4), hidden redaction (Task 6), reset/restore/resume (Tasks 8–10).
- If a check fails during execution, fix it in the task that introduced it before committing.
