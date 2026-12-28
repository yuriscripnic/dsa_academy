# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project state

The vertical-slice MVP of **DSA Academy** is complete on `main` (developed on `feat/vertical-slice`). It is a local, single-user, gamified DSA trainer — explicitly not a LeetCode clone, and primarily a personal self-study tool; a production release is undecided. The original product brief lives at `docs/product-spec.md`; the approved MVP design and plan are:

- `docs/superpowers/specs/2026-12-09-dsa-academy-design.md`
- `docs/superpowers/plans/2026-12-09-dsa-academy-mvp.md`

Read the relevant section of the design before changing behavior it defines. Recent feature work has its own design and plan under the same directories: restoring the last submitted code, the 2026-12-10 content expansion, the pattern quiz, **Algorithm Playground Milestones 1–2** (`docs/superpowers/specs/2026-12-19-algorithm-playground-design.md`, `docs/superpowers/plans/2026-12-19-algorithm-playground-m1-m2.md`), **Milestones 3–6** (`docs/superpowers/plans/2026-12-19-algorithm-playground-m3-m6.md`), and **Milestones 7–9** (`docs/superpowers/specs/2026-12-19-algorithm-playground-advanced-design.md`, `docs/superpowers/plans/2026-12-19-algorithm-playground-advanced.md`).

As of 2026-12-10 the curriculum has six patterns and 38 problems, the app has a Quiz page, and the editor completes document-wide identifiers plus attributes for common built-in types.

As of 2026-12-21 the frontend has a mobile-first responsive experience (`docs/superpowers/specs/2026-12-21-mobile-interface-design.md`): focused mobile CodeMirror editor mode, coding accessory toolbar, keyboard/viewport handling, phone/tablet layouts, touch-friendly Playground visualizations with pan/zoom, and PWA manifest/icons without service workers.

As of 2026-12-19 Algorithm Playground Milestones 1–9 are implemented on `feat/playground-advanced`: the catalog; six projects and 24 stages — Route Planner (7, including `a-star`), Search Engine (4), Task Scheduler (3), Telemetry Lab (4), Budget Planner (3), Puzzle Solver (3); persisted Playground progress plus the catalog progress summary; deterministic tests and traces with measured memory; eight visualization types (`graph`, `tree`, `heap`, `list`, `stack`, `queue`, `dp_table`, `backtracking`); six comparison stages (`dijkstra`, `a-star`, `linear-search`, `autocomplete`, `top-k`, `schedule`) with median visited and memory metrics; and the streaming Playground stage coach with persisted history reload and config-aware disabled state. Use `CLAUDE-algorithm-playground.md` as product guidance without duplicating it here; keep it unchanged.

## Product direction and priorities

Authoritative statement: `docs/product-spec.md` §1a (2026-12-10). Priorities, in order:

1. **Content expansion** — delivered 2026-12-10: six patterns, 38 problems.
2. **Pattern multiple-choice trainer** — delivered 2026-12-10 as the Quiz page; clickable options contrast wrong, brute-force, and interview-level approaches.
3. **Algorithm Playground** — Milestones 1–9 delivered 2026-12-19: catalog,
   six projects (24 stages), deterministic traces, eight visualization types,
   six comparison stages with measured work and memory metrics, persisted
   stage-coach history, and a catalog progress summary.
4. **Mentoring** — grow the tutor into an ongoing mentoring experience; explicit scope is still open.
5. **Interview simulation** — timed, no-hint practice with follow-ups, complexity discussion, and a written report.

Not current priorities: multi-user/auth, the adaptive difficulty engine, reverse-engineering mode, analytics, and a containerized runner. Interview simulation supersedes the matching non-goal in the 2026-12-09 design; that design's §20 remains the MVP gate, not the product limit. The local-only safety rules below stay in force for every new feature.

## Commands

```bash
make install          # uv sync + npm install
make dev-backend      # FastAPI on 127.0.0.1:8000
make dev-frontend     # Vite on localhost:5173
make build            # production frontend build
make test             # pytest + vitest
make validate-content # every problem reference and playground stage through the production runner
make check            # ruff, mypy, pytest, oxlint, tsc, vitest
```

In this environment `uv run ...` can exit 120 silently; use the project virtualenv directly (`backend/.venv/bin/pytest`, `.venv/bin/ruff`, `.venv/bin/mypy`, `.venv/bin/uvicorn`) after `uv sync`. Frontend commands use npm. The Vite template uses **oxlint**, and TypeScript 7 rejects `baseUrl`; path aliases live in `tsconfig.app.json` with `paths` only.

Single examples:

```bash
cd backend && .venv/bin/pytest tests/test_runner.py::test_timeout_kills_and_keeps_partial_results -q
cd frontend && npm run test -- src/components/HintLadder.test.tsx
```

## Architecture

- **Backend**: `backend/app/`. `create_app()` in `main.py` runs a lifespan that initializes SQLite, loads and validates the problem and Playground content, and stores settings, the `ContentRegistry`, the `PlaygroundRegistry` (`app.state.playground`), the engine, and the tutor provider on `app.state`. Routers live in `app/api/`; Pydantic response models in `app/schemas/`.
- **Content**: `content/patterns/*.yaml`, `content/problems/<pattern>/<slug>/`, `content/quizzes/<pattern>.yaml`, and `content/playground/<project>/` (`project.yaml`, `overview.md`, `stages/<stage>/` with `stage.yaml`, `statement.md`, `hints.yaml`, `tests.yaml`, optional `scenarios.yaml`, optional `comparison.yaml` + `compare/<id>.py`, `starter.py`, `reference.py`). Playground `visualization` is `null`, `graph`, `tree`, `heap`, `list`, `stack`, `queue`, `dp_table`, or `backtracking`; scenarios are required for `graph` stages and for stages with comparisons, which need at least two approaches whose files define the stage function. Problem content uses `app/content/registry.py` + `schema.py`; Playground content uses the separate `app/playground/{schema,loader}.py` (`load_playground`, `PlaygroundRegistry`, `PlaygroundContentError`, `PlaygroundVisualization`). Both are the source of truth and are validated at startup.
- **Runner**: `app/services/runner.py` + `harness_source.py`. Each submission runs in a temp dir as `python -I` with POSIX limits and a wall timeout; the harness writes JSONL results per case so partial results survive a kill. `run_isolated` is shared by the problem/trace runners. The normal harness registers a no-op `playground_support` module so stage code importing `emit_event` runs unchanged. `app/services/grading.py` maps content to cases (`case_specs`, `stage_case_specs`) and redacts hidden details (`run_error` also lives there).
- **Playground**: `app/playground/{schema,loader}.py` load and validate projects/stages and the `PlaygroundVisualization` literal; `app/services/playground.py` owns catalog/progress views, hint ladder, run/trace orchestration, trace input validation (arity, compact JSON args ≤16,384 chars, ≤64 graph nodes / tree nodes / list items), visualization payload derivation (`graph_visualization` with weighted `weights`, `tree_visualization` from the last valid `tree_nodes`/`tree_edges` snapshot reused for `tree` and `backtracking`, `list_visualization` from the first docs mapping; `heap`/`stack`/`queue`/`dp_table` return no static payload), comparison orchestration (`PlaygroundService.compare_stage`, `COMPARISON_NOTE`, `ApproachNotFoundError`, `median_visited`/`median_memory_kb` medians), and native progress persistence plus `progress_summary()` aggregation for `GET /api/playground/progress`; `app/services/playground_traces.py` defines `TraceRunner`, trace limits (`DEFAULT_TRACE_EVENT_LIMIT = 500`, `MAX_TRACE_EVENT_LIMIT = 2000`), `TraceResult.memory_kb` (harness `ru_maxrss`) and `visited_count`, JSON-safe coercion, and the tracing harness that provides `playground_support.emit_event`; `app/services/playground_tutor.py` builds the stage-coach context (`build_playground_context`, `PlaygroundTutorService.stream`/`history`/`clear`) and `tutor_prompts.py` holds `PLAYGROUND_GUARDRAILS` and `render_playground_system_prompt`. `app/api/playground.py` exposes `GET /api/playground/progress`, `GET /api/playground/projects`, `GET /api/playground/projects/{project}`, `GET /api/playground/projects/{project}/stages/{stage}`, and under `/api/playground/projects/{project}/stages/{stage}` `GET messages` (persisted history, oldest first, served even when the provider is disabled), `DELETE messages`, and the `POST` endpoints `hints/{level}`, `run`, `trace`, `compare`, `chat` (SSE); request/response models are in `app/schemas/playground.py`. Tables: `playground_stage_progress`, `playground_attempts` (`kind` run/submit/trace/compare), `playground_hint_reveals`, and `playground_tutor_messages` (`PlaygroundTutorMessage`, created by `create_all`).
- **Domain rules**: pure functions in `app/core/` (XP/levels, streaks, hint attribution, mastery). `app/services/progress.py` owns persistence, XP awards, mastery, mistakes, profile, dashboard, and pattern summaries.
- **LLM**: `app/services/tutor.py` builds a bounded mentor context and streams events; `tutor_providers.py` has the default `OpenAICompatibleProvider` (`deepseek-v4.1-flash` on OpenCode Go), the Anthropic provider, and a disabled provider; `tutor_prompts.py` holds the guardrails. Remote OpenAI-compatible endpoints require a key; keyless operation is allowed only for loopback, private, or `.local` URLs. The Anthropic default model string is exactly `claude-opus-5-5`.
- **Interview**: `app/services/interview.py` selects a random problem by difficulty, hides the pattern, streams the interviewer chat and report, and persists sessions. `app/api/interview.py` exposes `/api/interview/sessions`; tables are `interview_sessions` and `interview_messages`.
- **Frontend**: `frontend/src/`. Pages are Dashboard, Patterns, Problem, Quiz, Interview, and Playground. Playground routes are `/playground` (catalog), `/playground/:project` (overview + stages), and `/playground/:project/stages/:stage` (workspace); `pages/Playground.tsx` switches among them, `hooks/playground.ts` holds TanStack Query hooks (`useComparePlaygroundStage` posts comparisons, `usePlaygroundProgress` fetches `/api/playground/progress`), and `hooks/usePlaygroundTutorStream.ts` streams stage-coach chat, loads persisted history on mount and on stage location change, and clears messages. `components/playground/` has the catalog, `PlaygroundProgressPanel`, project view, workspace, `StageBrief`, `TracePanel`, `TracePlayer`, `ComparisonPanel` (including Visited and Memory columns), `PlaygroundTutorPanel` (config-aware unavailable state and four quick prompts), `traceState.ts` (shared state parsing and canonical state-key contract for all eight types), `ZoomableCanvas` (pointer pan/pinch/wheel zoom + reset around SVG visualizers), `VisualizationCanvas` (dispatch on stage visualization type with fallback), and `GraphVisualizer`/`TreeVisualizer`/`HeapVisualizer`/`ListVisualizer`/`StackVisualizer`/`QueueVisualizer`/`DpTableVisualizer`/`BacktrackingVisualizer` (custom SVG/HTML). Other hooks in `hooks/queries.ts`; the mentor, interview, and Playground tutor streams share `lib/sse.ts`. CodeMirror and react-markdown are bundled. Python completion lives in `components/pythonCompletion.ts`; it merges the language package's scope and built-in sources with CodeMirror's document-word source and adds heuristic attribute completion after a dot. `ResultsPanel` accepts an optional mistake picker (`onClassify`) so Playground can reuse it without recording problem mistakes.
- **Mobile/responsive**: `hooks/useDeviceLayout.ts` classifies `phone`/`tablet-portrait`/`tablet-landscape`/`desktop` via `useMediaQuery`; `hooks/useVisualViewport.ts` tracks keyboard-aware visual viewport metrics. `components/CodeEditor.tsx` is the single shared editor: 4-space Python indentation, mobile content attributes, persisted settings (`lib/editorSettings.ts`, `hooks/useEditorSettings.ts`, `components/editor/EditorSettingsMenu.tsx`), a focused full-viewport mode on the same mounted editor instance with results sheet and Run/Submit, and the `MobileCodeToolbar` (`components/editor/editorCommands.ts`) pinned above the keyboard. Problem, Interview, and Playground workspaces use `ViewTabs` (`components/ViewTabs.tsx`) and mounted hidden panels for phone/tablet-portrait, 2-pane splits for tablet landscape, and the unchanged desktop layouts; `AppShell` shows a bottom nav on phones. PWA metadata lives in `frontend/public/manifest.webmanifest` and `frontend/public/icons/` (no service worker). Manual device checklist: `docs/mobile-test-checklist.md`; design: `docs/superpowers/specs/2026-12-21-mobile-interface-design.md`.

## Domain rules to preserve

- Hints reveal strictly in order 1→5. Level 5 returns `reference.py` and makes the problem ineligible for independent mastery.
- XP is awarded only on the first passing `submit`. The multiplier uses the highest hint level revealed **since the previous passing submit** (all hints for the first pass). Later hints never change a past award.
- Mastery is best-solve-ever: a passing submit with attributed hint level 0 is mastered; later hints do not demote; an independent re-solve upgrades a hinted solve and awards no extra XP.
- Hidden test inputs, expected values, actual values, and hidden error messages/tracebacks never leave the server — not in run responses, not in mentor or interview context. Visible cases include a sanitized `traceback`; hidden cases redact it.
- Streaks count any local day with an attempt. Manual mistake classifications upsert by `attempt_id`.
- Every problem has exactly four hints, at least two visible and four hidden cases, and a reference that passes every case through the real runner.
- Quiz content lives in `content/quizzes/<pattern>.yaml`. Each question has exactly one `wrong`, one `brute`, and one `interview` option, and is graded in the browser; quiz answers award no XP and write no database rows.
- Interview sessions omit the pattern, tags, complexity, hints, and reference until finished. In-session attempts are those with `created_at >= started_at`. The report verdict is parsed from its first `Verdict:` line. Interview submissions count as normal attempts. There is no server-side hint lockout; the UI never offers hints.
- Playground stages complete only on a passing `submit` (all tests). `run` executes only visible tests; `trace` never completes a stage or changes independent completion. Hints reveal strictly 1→5; level 5 returns `reference.py`.
- Playground independent completion mirrors best-solve-ever hint attribution: a passing submit with attributed hint level 0 sets `independent_completed`; later passes never demote it, and an independent re-solve upgrades a hinted completion. Reference reveal counts as hint level 5.
- Playground activity writes only `playground_*` tables (progress, attempts, hint reveals, stage-coach messages) and awards no XP; it must never write `Attempt`, `ProblemProgress`, `XpEvent`, `HintReveal`, or `Mistake`, or affect mastery, streaks, or the dashboard. Comparison runs record one `PlaygroundAttempt` per approach with `kind="compare"` and never touch `last_code`, `last_pass_at`, or completion.
- Hidden test inputs, expected values, actual values, and hidden error messages/tracebacks never leave the server for Playground run/trace/compare responses or stage-coach prompts/responses. Trace defaults to the first visible test and never uses hidden tests; `run` returns visible cases only, `submit` returns all cases redacted. Comparison datasets are public stage scenarios only; approach source code is never returned to the client.
- Playground visualization types are `null`, `graph`, `tree`, `heap`, `list`, `stack`, `queue`, `dp_table`, and `backtracking`. The canonical trace-state keys are: graph `visited`, `frontier`, `current`, `edge`, `dist`, `pq`, `parent`, `path`; tree `tree_nodes`, `tree_edges`, `matches`, `current`; heap `heap`, `popped`; list `current`, `matches`, `index`; stack `stack`, `current`, `popped`; queue `queue`, `current`, `dequeued`; dp_table `table`, `current`, `deps`; backtracking `tree_nodes`, `tree_edges`, `path`, `pruned`, `solutions`. `heap`/`stack`/`queue`/`dp_table` stages are event-driven with no static payload; `backtracking` reuses the `tree` payload derivation. Renderers tolerate absent/malformed state and fall back cleanly; the canvas dispatches on the declared stage visualization type.
- Playground comparisons run content-authored approaches (`comparison.yaml` + `compare/<id>.py`) on the identical stage scenario dataset: one unmeasured warm-up run plus `runs` measured runs (1–10, default 5), reporting medians (`median_ms`, `median_events`, `median_visited`, `median_memory_kb`) and per-approach status/truncation without failing the other approach. Comparison approaches in a pair always return identical results on every scenario (the delivered `dijkstra` vs `bfs-hops` pair is the pinned exception, weighted distances vs hop counts); medians never argue wall-clock superiority. Visited counts follow `state.visited` → `state.matches` → unique ids; memory is the trace subprocess `ru_maxrss` observation. Theory columns (authored complexity) stay separate from measured observations, and the response/UI carry the fixed no-universal-claims note; tests assert counts/results, never wall-clock ordering.
- Playground stage-coach guardrails: no complete or pasteable implementation while the highest revealed hint level is below 5; never reveal more than the highest revealed hint; one question at a time (~150 words); not authoritative for correctness (deterministic tests decide); hidden tests are never in the prompt; the reference appears in the prompt only when level 5 was revealed. A disabled provider shows the unavailable state from `/api/config` `tutor_enabled: false` without sending a request; chat returns 503 "playground tutor is not configured" and persists no `playground_tutor_messages` row. Messages are scoped to project + stage; `GET .../messages` serves persisted rows oldest-first even when the provider is disabled, and `DELETE .../messages` clears them.
- The Playground progress summary (`GET /api/playground/progress`) reads only `playground_*` tables (`playground_stage_progress`, `playground_attempts`, `playground_hint_reveals`) and never problem, quiz, or interview tables; each comparison call records one `playground_attempts` row per approach (`comparisons_performed` counts rows).
- Playground limits: code 64 KiB, custom trace args 16,384 characters of compact JSON, graph/tree inputs and list items ≤64, and trace events 1–2000 (default 500 via `playground_trace_limit`). Each stage has 2+ visible and 2+ hidden cases, hints 1–4, scenarios when `visualization: graph` (and when comparisons exist), and a reference passing every test via `make validate-content`; comparisons require at least two approaches whose files define the stage function.

## Local-only safety

- Single user, no auth. Dev servers bind `0.0.0.0` for trusted-LAN access (explicit user decision 2026-12-21 for device testing); never expose the app to the public internet. The Vite proxy still reaches the backend on loopback.
- The subprocess runner contains accidents, not malicious code: it shares the user, filesystem, and network. Use a container if untrusted submissions are ever introduced.
- Secrets come from the environment (or the Anthropic CLI profile) and must never be written to the database, logs, or repository.
- Do not add Docker as an MVP dependency; keep the `CodeRunner` interface for a future containerized runner.
- Problem content must be original or properly attributed; never claim official LeetCode status.

## Repository layout

```text
backend/app/       FastAPI app, content, playground, core rules, services, schemas
backend/tests/     pytest suite (runner, content, domain, API, tutor, playground)
content/           patterns, 38 problems, quizzes, and playground projects
frontend/src/      React SPA, components, hooks, API client
data/              local SQLite database (gitignored)
docs/              product spec, design, plan
```
