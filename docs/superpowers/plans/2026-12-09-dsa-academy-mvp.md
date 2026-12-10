# DSA Academy MVP Implementation Plan

> **Historical record (2026-12-10):** This plan built the MVP vertical slice and is kept as the record of that work. Current product priorities live in `docs/product-spec.md` §1a and `CLAUDE.md`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the approved vertical slice of DSA Academy: two pattern branches, 14 authored problems, guided hints, sandboxed Python execution, XP/level/streak/mastery, a dashboard, and an optional Claude tutor.

**Architecture:** A FastAPI + async SQLAlchemy/SQLite backend serves a React/TypeScript SPA. Problem content lives in YAML/Markdown files validated at startup. A subprocess runner grades submissions outside the API process, and a provider-abstracted tutor streams Socratic replies when configured.

**Tech Stack:** Python 3.12, uv, FastAPI, Pydantic v2, SQLAlchemy 2 async, aiosqlite, PyYAML, Anthropic SDK; React, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query, CodeMirror 6, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-09-dsa-academy-design.md`

## Global Constraints

- Python 3.12+; Node 20+; `uv` and `npm` are the only package managers.
- Single user; bind `127.0.0.1`; no authentication.
- SQLite at `<repo>/data/dsa-academy.db`; override with `DSA_DB_PATH`; WAL mode.
- Content at `<repo>/content`; override with `DSA_CONTENT_DIR`; content files are the source of truth.
- No Docker. The runner is a `python -I` subprocess with POSIX limits: CPU 4 s, address space 512 MiB, 64 open files, 1 MiB file size, wall timeout 8 s (configurable `DSA_RUNNER_TIMEOUT_S`), code cap 64 KiB, stdout/stderr caps 16 KiB, concurrency 2.
- Hidden test inputs, expected values, and actual values never appear in API responses or tutor context.
- XP: base 100; multipliers by attributed hint level (0→1.0, 1→0.8, 2→0.6, 3→0.4, 4→0.25, 5→0.0); first passing submit only. Level thresholds `250 × (L-1)²`.
- Tutor default model string is exactly `claude-opus-5-5`, effort `medium`, `max_tokens` 2048. Missing credentials disable the tutor; the rest of the app must work.
- Original exercises only; never claim official LeetCode status.
- Every reference solution must pass every case through the production runner before content is accepted.

## Review Focus

These are the failure modes most likely to bite a real user; each named test owns one.

1. **Runaway submission:** an infinite loop, memory blowup, or output flood must be killed within about 10 s, leave the API responsive, and preserve any completed case results.
2. **Hidden-case leakage:** a hidden failure must return pass/fail only — never inputs, expected, or actual — in the run API or tutor context.
3. **Hint timing:** revealing a hint after a solve must not change that solve's XP or demote mastery; an independent re-solve must upgrade mastery and award no additional XP.
4. **No tutor credentials:** the app must start and remain fully usable, with the chat disabled and a clear message; provider failures must surface as an SSE error, not a crash.
5. **Malformed content:** an invalid or missing content file must fail startup with the offending path, never leave a half-loaded registry.

---

## Task 1: Backend scaffold and health endpoint

**Files:**
- Create: `.gitignore`, `.env.example`, `Makefile`, `backend/pyproject.toml`, `backend/app/__init__.py`, `backend/app/config.py`, `backend/app/main.py`, `backend/tests/test_health.py`

**Interfaces:**
- Consumes: nothing.
- Produces: `Settings` (`app_version="0.1.0"`, `db_path`, `content_dir`, `timezone`, `tutor_provider`, `tutor_model`, `openai_model`, `tutor_max_context_tokens`, `cors_origin`, `runner_timeout_s=8.0`); `create_app(settings: Settings | None = None) -> FastAPI`; `GET /api/health`.

- [ ] **Step 1: Write the failing test**

```python
from fastapi.testclient import TestClient
from app.config import Settings
from app.main import create_app

def test_health(tmp_path):
    app = create_app(Settings(db_path=tmp_path / "db.sqlite", content_dir=tmp_path / "content"))
    with TestClient(app) as client:
        response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "version": "0.1.0"}
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd backend && uv run pytest tests/test_health.py -v`
Expected: FAIL with `ModuleNotFoundError` / no `app` package.

- [ ] **Step 3: Scaffold the backend**

Create `pyproject.toml` with dependencies `fastapi`, `uvicorn[standard]`, `pydantic-settings`, `sqlalchemy[asyncio]>=2`, `aiosqlite`, `pyyaml`, `anthropic`; dev extra `pytest`, `pytest-asyncio`, `httpx`, `asgi-lifespan`, `ruff`, `mypy`. In `Settings`, default `db_path` and `content_dir` from `Path(__file__).resolve().parents[2]`; keep secrets out of this class. Add the Makefile targets `install`, `dev-backend`, `test`, and a `.env.example` listing `ANTHROPIC_API_KEY`, `DSA_DB_PATH`, `DSA_CONTENT_DIR`, `DSA_TIMEZONE`, `DSA_TUTOR_PROVIDER`, `DSA_TUTOR_MODEL`. `.gitignore` excludes `data/`, `.env`, `node_modules/`, `dist/`, `__pycache__/`, `.venv/`.

- [ ] **Step 4: Run test, lint, and type check**

Run: `cd backend && uv run pytest tests/test_health.py -v && uv run ruff check . && uv run mypy app`
Expected: one passing test, no lint or type errors.

- [ ] **Step 5: Initialize git and commit**

```bash
cd /home/yss/workspace/dsa_academy
git init -b main
git add -A
git commit -m "chore: scaffold backend and health endpoint"
git switch -c feat/vertical-slice
```

## Task 2: Frontend scaffold, routing shell, and API client

**Files:**
- Create: `frontend/package.json`, `frontend/vite.config.ts`, `frontend/tsconfig.json`, `frontend/index.html`, `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/src/index.css`, `frontend/src/api/client.ts`, `frontend/src/lib/queryClient.ts`, `frontend/src/pages/NotFound.tsx`, `frontend/src/App.test.tsx`, `frontend/src/test/setup.ts`

**Interfaces:**
- Consumes: `GET /api/health` from Task 1.
- Produces: `App` with routes `/`, `/patterns`, `/problems/:slug`, `*`; `apiGet<T>(path)`, `apiPost<T>(path, body)`, `apiDelete(path)`; Vite dev proxy `/api → http://127.0.0.1:8000`.

- [ ] **Step 1: Write the failing test**

```tsx
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";

test("renders the app shell and the 404 route", () => {
  render(<MemoryRouter initialEntries={["/missing"]}><App /></MemoryRouter>);
  expect(screen.getByText("DSA Academy")).toBeInTheDocument();
  expect(screen.getByText(/not found/i)).toBeInTheDocument();
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd frontend && npm run test`
Expected: FAIL — the frontend does not exist yet.

- [ ] **Step 3: Scaffold the frontend**

Create the app with Vite React-TS, then install `react-router-dom`, `@tanstack/react-query`, `tailwindcss`, `@tailwindcss/vite`; dev: `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `prettier`. Run `npx shadcn@latest init -d` and add `button`, `card`, `badge`, `progress`, `tabs`, `dialog`, `scroll-area`, `tooltip`. Add scripts `dev`, `build`, `test`, `lint`, `typecheck`, `api:types`. Configure the Vitest jsdom setup, ESLint config, and the `/api` proxy. Build the shell with a top nav linking Dashboard and Patterns, an `<Outlet />`, and the NotFound page.

- [ ] **Step 4: Run test, type check, and build**

Run: `cd frontend && npm run test && npm run typecheck && npm run build`
Expected: test passes; type check and production build succeed.

- [ ] **Step 5: Commit**

```bash
git add frontend
git commit -m "feat: scaffold frontend shell and API client"
```

## Task 3: Content schema, registry, and two seed problems

**Files:**
- Create: `backend/app/content/__init__.py`, `backend/app/content/schema.py`, `backend/app/content/registry.py`
- Create: `content/patterns/arrays-hash-maps.yaml`, `content/patterns/two-pointers.yaml`
- Create: `content/problems/arrays-hash-maps/pair-sum-indices/{meta.yaml,statement.md,hints.yaml,tests.yaml,reference.py,starter.py}`
- Create: `content/problems/two-pointers/sorted-pair-sum/{meta.yaml,statement.md,hints.yaml,tests.yaml,reference.py,starter.py}`
- Test: `backend/tests/test_content.py`

**Interfaces:**
- Consumes: nothing.
- Produces: `ContentError`; Pydantic models `PatternContent`, `ParameterSpec`, `ProblemMeta`, `Hint`, `ArgCheck`, `TestCase`, `Problem`, `ContentBundle`; `load_content(content_dir: Path) -> ContentBundle`.

- [ ] **Step 1: Write the failing tests**

```python
import shutil
from pathlib import Path
import pytest
import yaml
from app.content.registry import ContentError, load_content

ROOT = Path(__file__).resolve().parents[2]

def test_loads_seed_content():
    bundle = load_content(ROOT / "content")
    assert set(bundle.patterns) == {"arrays-hash-maps", "two-pointers"}
    assert set(bundle.problems) == {"pair-sum-indices", "sorted-pair-sum"}
    problem = bundle.problems["pair-sum-indices"]
    assert problem.meta.function_name == "pair_sum_indices"
    assert [hint.level for hint in problem.hints] == [1, 2, 3, 4]
    assert sum(case.visible for case in problem.tests) == 2
    assert sum(not case.visible for case in problem.tests) >= 4

def test_rejects_missing_hint_level(tmp_path):
    content = tmp_path / "content"
    shutil.copytree(ROOT / "content", content)
    (content / "problems/arrays-hash-maps/pair-sum-indices/hints.yaml").write_text(
        "hints:\n  - level: 1\n    text: only one hint\n"
    )
    with pytest.raises(ContentError, match="pair-sum-indices"):
        load_content(content)

def test_rejects_case_arity_mismatch(tmp_path):
    content = tmp_path / "content"
    shutil.copytree(ROOT / "content", content)
    path = content / "problems/arrays-hash-maps/pair-sum-indices/tests.yaml"
    data = yaml.safe_load(path.read_text())
    data["cases"][0]["args"] = data["cases"][0]["args"][:1]
    path.write_text(yaml.safe_dump(data))
    with pytest.raises(ContentError, match="arity"):
        load_content(content)
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `cd backend && uv run pytest tests/test_content.py -v`
Expected: FAIL — `app.content` does not exist.

- [ ] **Step 3: Implement the schema, loader, and seed content**

Define the Pydantic models from spec §9. `load_content` walks `patterns/*.yaml` and `problems/<pattern>/<slug>/`, reads YAML/Markdown/Python, and raises `ContentError(f"{path}: {message} (problem {slug})")` on any violation. Validate: unique slugs, existing pattern, hint levels exactly `{1,2,3,4}`, at least 2 visible and 4 hidden cases, parameter count equals every case's `args` length, `arg_index` in range, and a valid `function_name`. Author the two seed problems from spec §7.1/§9 with four hints, validated tests, an original statement, and a working reference; both visible examples come from `tests.yaml`.

- [ ] **Step 4: Run tests and lint**

Run: `cd backend && uv run pytest tests/test_content.py -v && uv run ruff check .`
Expected: three passing tests.

- [ ] **Step 5: Commit**

```bash
git add backend/app/content backend/tests/test_content.py content
git commit -m "feat: add validated content schema and two seed problems"
```

## Task 4: Subprocess runner and content reference validation

**Files:**
- Create: `backend/app/services/__init__.py`, `backend/app/services/runner.py`, `backend/app/services/grading.py`, `backend/app/content/validate.py`, `backend/tests/test_runner.py`, `backend/tests/test_content_references.py`
- Modify: `Makefile` (add `validate-content`)
- Test: `backend/tests/test_runner.py`, `backend/tests/test_content_references.py`

**Interfaces:**
- Consumes: `Problem` from Task 3.
- Produces: `ArgCheckSpec(arg_index, compare, expected)`, `CaseSpec(name, args, expected, visible, check_args_after=())`, `CaseResult(name, visible, passed, duration_ms, error_type, error_message, expected, actual)`, `RunResult(status, cases, duration_ms, stdout, stderr)`, `CodeRunner.run(code, cases, timeout_s=8.0)`, `SubprocessRunner`, `case_specs(problem, visible_only=False)`, `python -m app.content.validate`.

- [ ] **Step 1: Write the failing runner tests**

```python
import pytest
from app.services.runner import ArgCheckSpec, CaseSpec, SubprocessRunner

@pytest.mark.asyncio
async def test_passing_submission():
    result = await SubprocessRunner().run(
        "def add(a, b):\n    return a + b\n", [CaseSpec("one", [1, 2], 3, True)]
    )
    assert result.status == "passed"
    assert result.cases[0].passed is True

@pytest.mark.asyncio
async def test_error_and_wrong_answer_are_distinct():
    error = await SubprocessRunner().run(
        "def f():\n    raise RuntimeError('boom')\n", [CaseSpec("boom", [], None, True)]
    )
    assert error.status == "error"
    wrong = await SubprocessRunner().run("def f():\n    return 1\n", [CaseSpec("x", [], 2, True)])
    assert wrong.status == "failed"

@pytest.mark.asyncio
async def test_timeout_kills_and_keeps_partial_results():
    code = "def f(n):\n    if n == 0:\n        return 1\n    while True:\n        pass\n"
    result = await SubprocessRunner().run(
        code, [CaseSpec("ok", [0], 1, True), CaseSpec("loop", [1], None, True)], timeout_s=0.5
    )
    assert result.status == "timeout"
    assert result.duration_ms < 3000
    assert result.cases[0].passed is True

@pytest.mark.asyncio
async def test_prefix_check_accepts_arbitrary_tail():
    code = (
        "def dedupe(a):\n"
        "    write = 1\n"
        "    for read in range(1, len(a)):\n"
        "        if a[read] != a[write - 1]:\n"
        "            a[write] = a[read]\n"
        "            write += 1\n"
        "    return write\n"
    )
    case = CaseSpec("dup", [[1, 1, 2, 3, 3]], 3, True,
                    (ArgCheckSpec(0, "prefix_using_result", [1, 2, 3]),))
    result = await SubprocessRunner().run(code, [case])
    assert result.status == "passed"

@pytest.mark.asyncio
async def test_output_flood_is_capped():
    result = await SubprocessRunner().run("print('x' * 1_000_000)\n", [])
    assert len(result.stdout.encode()) <= 16 * 1024
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `cd backend && uv run pytest tests/test_runner.py -v`
Expected: FAIL — `app.services.runner` does not exist.

- [ ] **Step 3: Implement the runner and validation command**

`SubprocessRunner.run` writes `solution.py`, `cases.json`, and a generated `harness.py` into a fresh temp dir, then runs `sys.executable -I harness.py` with a scrubbed env, `start_new_session=True`, and a `preexec_fn` setting RLIMIT_CPU 4, RLIMIT_AS 512 MiB, RLIMIT_NOFILE 64, RLIMIT_FSIZE 1 MiB, RLIMIT_CORE 0. The harness imports the student module by path, deep-copies each case's args, times the call, evaluates `exact` or `prefix_using_result`, and appends one JSON object per case to `results.jsonl`, flushing after each. On wall timeout, kill the process group with `SIGKILL` and read the partial JSONL. Cap stdout/stderr at 16 KiB, clean the temp dir in `finally`, and use a module-level `asyncio.Semaphore(2)`. `case_specs` maps content tests to `CaseSpec` and honors `visible_only`. `validate.py` loads content, runs each reference through `SubprocessRunner`, and exits non-zero listing failing slugs. Add the `validate-content` Makefile target.

- [ ] **Step 4: Run the runner tests and the reference validation**

Run: `cd backend && uv run pytest tests/test_runner.py tests/test_content_references.py -v && cd .. && make validate-content`
Expected: all runner tests pass; every seed reference passes.

- [ ] **Step 5: Commit**

```bash
git add backend/app/services backend/app/content/validate.py backend/tests/test_runner.py backend/tests/test_content_references.py Makefile
git commit -m "feat: add sandboxed subprocess runner and content validation"
```

## Task 5: Database models and session

**Files:**
- Create: `backend/app/db/__init__.py`, `backend/app/db/base.py`, `backend/app/db/models.py`, `backend/app/db/session.py`, `backend/tests/test_db.py`

**Interfaces:**
- Consumes: nothing.
- Produces: `Base`; ORM models `ProblemProgress`, `Attempt`, `HintReveal`, `Mistake`, `XpEvent`, `TutorMessage`, `AppMeta` with the columns in spec §10; `async def init_db(db_path: Path) -> None`; `def session_factory(db_path: Path) -> async_sessionmaker[AsyncSession]`.

- [ ] **Step 1: Write the failing tests**

```python
import pytest
from sqlalchemy.exc import IntegrityError
from app.db.models import Mistake, ProblemProgress
from app.db.session import init_db, session_factory

@pytest.mark.asyncio
async def test_models_round_trip(tmp_path):
    db = tmp_path / "test.sqlite"
    await init_db(db)
    async with session_factory(db)() as session:
        session.add(ProblemProgress(
            problem_slug="pair-sum-indices", max_hint_level=0, mastery_state="in_progress"
        ))
        await session.commit()
        row = await session.get(ProblemProgress, "pair-sum-indices")
    assert row is not None and row.mastery_state == "in_progress"

@pytest.mark.asyncio
async def test_mistake_attempt_id_is_unique(tmp_path):
    db = tmp_path / "test.sqlite"
    await init_db(db)
    async with session_factory(db)() as session:
        session.add_all([
            Mistake(problem_slug="p", attempt_id=1, type="implementation", source="auto"),
            Mistake(problem_slug="p", attempt_id=1, type="boundary", source="manual"),
        ])
        with pytest.raises(IntegrityError):
            await session.commit()
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `cd backend && uv run pytest tests/test_db.py -v`
Expected: FAIL — `app.db` does not exist.

- [ ] **Step 3: Implement the models and session**

Use SQLAlchemy 2 typed `Mapped`/`mapped_column`. Strings for enums; UTC timestamps; `Mistake.attempt_id` nullable with a unique constraint. `init_db` creates the parent directory, opens an async engine for `sqlite+aiosqlite:///{path}`, enables `PRAGMA journal_mode=WAL` and `PRAGMA foreign_keys=ON` on connect, and runs `Base.metadata.create_all` via `run_sync`. `session_factory` returns an `async_sessionmaker` bound to the engine.

- [ ] **Step 4: Run tests and lint**

Run: `cd backend && uv run pytest tests/test_db.py -v && uv run ruff check .`
Expected: two passing tests.

- [ ] **Step 5: Commit**

```bash
git add backend/app/db backend/tests/test_db.py
git commit -m "feat: add SQLite models and async session"
```

## Task 6: XP, level, streak, and mastery core rules

**Files:**
- Create: `backend/app/core/__init__.py`, `backend/app/core/xp.py`, `backend/app/core/streaks.py`, `backend/app/core/mastery.py`, `backend/tests/test_xp.py`, `backend/tests/test_streaks.py`, `backend/tests/test_mastery.py`

**Interfaces:**
- Consumes: nothing.
- Produces: `xp_for_hint_level(level: int) -> int`; `LevelInfo(level, xp_into_level, xp_for_next, next_level_at)`; `level_info(total_xp: int) -> LevelInfo`; `active_dates(times: Iterable[datetime], tz: ZoneInfo) -> set[date]`; `current_streak(dates: set[date], today: date) -> int`; `longest_streak(dates: set[date]) -> int`; `attributed_hint_level(hints: Sequence[tuple[datetime, int]], last_pass_at: datetime | None) -> int`; `mastery_state(best_solve_hint_level: int | None, has_pass: bool) -> Literal["in_progress","solved_with_hints","mastered"]`.

- [ ] **Step 1: Write the failing tests**

```python
from datetime import date, datetime, timezone
import pytest
from app.core.xp import level_info, xp_for_hint_level
from app.core.streaks import current_streak, longest_streak
from app.core.mastery import attributed_hint_level, mastery_state

@pytest.mark.parametrize("level,xp", [(0, 100), (1, 80), (2, 60), (3, 40), (4, 25), (5, 0)])
def test_xp_for_hint_level(level, xp):
    assert xp_for_hint_level(level) == xp

@pytest.mark.parametrize("total,level,into,next_at", [
    (0, 1, 0, 250), (249, 1, 249, 250), (250, 2, 0, 1000),
    (999, 2, 749, 1000), (1000, 3, 0, 2250), (2250, 4, 0, 4000),
])
def test_level_info(total, level, into, next_at):
    info = level_info(total)
    assert (info.level, info.xp_into_level, info.next_level_at) == (level, into, next_at)

def test_streaks():
    dates = {date(2026, 12, 1), date(2026, 12, 2), date(2026, 12, 4)}
    assert current_streak(dates, date(2026, 12, 4)) == 1
    assert current_streak({date(2026, 12, 3)}, date(2026, 12, 4)) == 1
    assert current_streak({date(2026, 12, 1)}, date(2026, 12, 4)) == 0
    assert longest_streak(dates) == 2

def test_attributed_hint_level_uses_the_window_since_the_last_pass():
    t1 = datetime(2026, 12, 1, tzinfo=timezone.utc)
    t2 = datetime(2026, 12, 2, tzinfo=timezone.utc)
    hints = [(t1, 1), (t2, 3)]
    assert attributed_hint_level(hints, None) == 3
    assert attributed_hint_level(hints, t1) == 3
    assert attributed_hint_level(hints, t2) == 0

def test_mastery_state():
    assert mastery_state(None, False) == "in_progress"
    assert mastery_state(3, True) == "solved_with_hints"
    assert mastery_state(0, True) == "mastered"
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `cd backend && uv run pytest tests/test_xp.py tests/test_streaks.py tests/test_mastery.py -v`
Expected: FAIL — modules do not exist.

- [ ] **Step 3: Implement the pure functions**

Use `math.isqrt`: `level = 1 + isqrt(total_xp // 250)`, `xp_into_level = total_xp - 250 * (level - 1) ** 2`, `next_level_at = 250 * level ** 2`, `xp_for_next = next_level_at - total_xp`. `current_streak` anchors on today when active, otherwise yesterday, then counts backward. `attributed_hint_level` returns the maximum level among hints strictly after `last_pass_at`, or all hints when it is `None`, defaulting to 0. No database imports in this module.

- [ ] **Step 4: Run tests and lint**

Run: `cd backend && uv run pytest tests/test_xp.py tests/test_streaks.py tests/test_mastery.py -v && uv run ruff check .`
Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add backend/app/core backend/tests/test_xp.py backend/tests/test_streaks.py backend/tests/test_mastery.py
git commit -m "feat: add XP, level, streak, and mastery rules"
```

## Task 7: Progress service

**Files:**
- Create: `backend/app/services/progress.py`, `backend/tests/test_progress.py`

**Interfaces:**
- Consumes: Task 3 content, Task 5 DB, Task 6 rules.
- Produces: `HintOrderError`; `ProgressView(problem_slug, mastery_state, best_solve_hint_level, max_hint_level, solve_count, first_solved_at)`; `ProfileView(total_xp, level, xp_into_level, xp_for_next, current_streak, longest_streak, solved_count, mastered_count)`; `SubmissionOutcome(attempt_id, xp_awarded, mastery_state, mistake_type, profile)`; `ProgressService(session, content, timezone)` with `reveal_hint(slug, level)`, `record_submission(problem, code, mode, result)`, `add_manual_mistake(slug, attempt_id, type, note)`, `progress_for(slug)`, `profile()`, `dashboard()`, `pattern_summaries()`.

- [ ] **Step 1: Write the failing tests**

```python
from pathlib import Path
from zoneinfo import ZoneInfo
import pytest
from app.content.registry import load_content
from app.db.session import init_db, session_factory
from app.services.progress import ProgressService
from app.services.runner import CaseResult, RunResult

ROOT = Path(__file__).resolve().parents[2]

def passed():
    return RunResult("passed", [CaseResult("c", True, True, 1, None, None, None, None)], 1, "", "")

@pytest.fixture
async def ctx(tmp_path):
    db = tmp_path / "db.sqlite"
    await init_db(db)
    content = load_content(ROOT / "content")
    async with session_factory(db)() as session:
        yield ProgressService(session, content, ZoneInfo("UTC")), content

@pytest.mark.asyncio
async def test_first_independent_pass_awards_100(ctx):
    service, content = ctx
    outcome = await service.record_submission(content.problem("pair-sum-indices"), "code", "submit", passed())
    assert outcome.xp_awarded == 100
    assert outcome.mastery_state == "mastered"
    assert (await service.profile()).total_xp == 100

@pytest.mark.asyncio
async def test_hints_before_a_pass_reduce_the_award(ctx):
    service, content = ctx
    await service.reveal_hint("pair-sum-indices", 1)
    await service.reveal_hint("pair-sum-indices", 2)
    outcome = await service.record_submission(content.problem("pair-sum-indices"), "code", "submit", passed())
    assert outcome.xp_awarded == 60
    assert outcome.mastery_state == "solved_with_hints"

@pytest.mark.asyncio
async def test_later_hint_does_not_change_a_past_award(ctx):
    service, content = ctx
    await service.record_submission(content.problem("pair-sum-indices"), "code", "submit", passed())
    await service.reveal_hint("pair-sum-indices", 3)
    assert (await service.profile()).total_xp == 100
    assert (await service.progress_for("pair-sum-indices")).mastery_state == "mastered"

@pytest.mark.asyncio
async def test_independent_resolve_upgrades_mastery_without_xp(ctx):
    service, content = ctx
    await service.reveal_hint("pair-sum-indices", 2)
    first = await service.record_submission(content.problem("pair-sum-indices"), "code", "submit", passed())
    second = await service.record_submission(content.problem("pair-sum-indices"), "code2", "submit", passed())
    assert (first.xp_awarded, first.mastery_state) == (60, "solved_with_hints")
    assert (second.xp_awarded, second.mastery_state) == (0, "mastered")
    assert (await service.profile()).total_xp == 60
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `cd backend && uv run pytest tests/test_progress.py -v`
Expected: FAIL — `app.services.progress` does not exist.

- [ ] **Step 3: Implement the service**

Ensure `[tool.pytest.ini_options] asyncio_mode = "auto"` is set. `reveal_hint` creates the progress row, requires level 1 or `max_hint_level + 1`, records a `HintReveal`, updates `max_hint_level`, and returns the hint text or `reference_code` for level 5. `record_submission` computes the attributed level from hints since `last_pass_at`, writes an `Attempt` with that snapshot, updates `last_attempt_at`, and for a passing `submit`: awards XP only on the first pass, updates `solve_count`, `best_solve_hint_level`, `independent_solve_count`, `mastery_state`, `first_solved_at`, and `last_pass_at`. Failed attempts auto-classify a mistake (timeout → efficiency, exception/visible failure → implementation, only-hidden failure → boundary). `add_manual_mistake` upserts by `attempt_id` with `source="manual"`. `profile` sums XP events and derives streaks from attempt timestamps; `dashboard` adds pattern summaries, recent attempts, a continue target, and the weakest pattern.

- [ ] **Step 4: Run tests and lint**

Run: `cd backend && uv run pytest tests/test_progress.py -v && uv run ruff check .`
Expected: four passing tests.

- [ ] **Step 5: Commit**

```bash
git add backend/app/services/progress.py backend/tests/test_progress.py
git commit -m "feat: add progress, XP, mastery, and streak service"
```

## Task 8: API catalog, profile, dashboard, and hint reveal

**Files:**
- Create: `backend/app/schemas/__init__.py`, `backend/app/schemas/common.py`, `backend/app/schemas/catalog.py`, `backend/app/schemas/profile.py`
- Create: `backend/app/api/__init__.py`, `backend/app/api/deps.py`, `backend/app/api/meta.py`, `backend/app/api/catalog.py`, `backend/app/api/profile.py`, `backend/app/api/problems.py`
- Modify: `backend/app/main.py` (lifespan, CORS, routers)
- Test: `backend/tests/conftest.py`, `backend/tests/test_api_meta.py`, `backend/tests/test_api_catalog.py`

**Interfaces:**
- Consumes: Tasks 3, 5, 7.
- Produces: `GET /api/health`, `/api/config`, `/api/profile`, `/api/dashboard`, `/api/patterns`, `/api/problems`, `/api/problems/{slug}`, `POST /api/problems/{slug}/hints/{level}`; response models `HealthOut`, `ConfigOut`, `ProfileOut`, `DashboardOut`, `PatternOut`, `ProblemSummaryOut`, `ExampleOut`, `HintOut`, `ProblemDetailOut`; dependencies `get_settings`, `get_content`, `get_session`.

- [ ] **Step 1: Write the failing tests**

```python
# tests/conftest.py
from pathlib import Path
import pytest
from asgi_lifespan import LifespanManager
from httpx import ASGITransport, AsyncClient
from app.config import Settings
from app.main import create_app

ROOT = Path(__file__).resolve().parents[2]

@pytest.fixture
async def app(tmp_path):
    app = create_app(Settings(
        db_path=tmp_path / "db.sqlite", content_dir=ROOT / "content",
        timezone="UTC", tutor_provider="none", runner_timeout_s=0.5,
    ))
    async with LifespanManager(app):
        yield app

@pytest.fixture
async def client(app):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c

# tests/test_api_meta.py
async def test_health_and_config(client):
    assert (await client.get("/api/health")).json() == {"status": "ok", "version": "0.1.0"}
    config = (await client.get("/api/config")).json()
    assert config["tutor_enabled"] is False
    assert config["tutor_model"] == "claude-opus-5-5"

async def test_dashboard_starts_empty(client):
    body = (await client.get("/api/dashboard")).json()
    assert body["profile"]["total_xp"] == 0
    assert len(body["patterns"]) == 2
    assert "continue_problem" in body and "weakest_pattern" in body

# tests/test_api_catalog.py
from app.db.models import ProblemProgress
from app.db.session import session_factory

async def test_catalog_lists_patterns_and_problems(client):
    patterns = (await client.get("/api/patterns")).json()
    assert {pattern["slug"] for pattern in patterns} == {"arrays-hash-maps", "two-pointers"}
    problems = (await client.get("/api/problems")).json()
    assert {problem["slug"] for problem in problems} == {"pair-sum-indices", "sorted-pair-sum"}

async def test_detail_hides_unrevealed_hints_and_reference(client):
    body = (await client.get("/api/problems/pair-sum-indices")).json()
    assert body["hints"] == [] and body["reference_revealed"] is False
    assert (await client.post("/api/problems/pair-sum-indices/hints/1")).status_code == 200
    body = (await client.get("/api/problems/pair-sum-indices")).json()
    assert [hint["level"] for hint in body["hints"]] == [1]

async def test_hint_order_is_enforced(client):
    assert (await client.post("/api/problems/pair-sum-indices/hints/2")).status_code == 409

async def test_read_does_not_create_progress(client, app):
    await client.get("/api/problems/pair-sum-indices")
    async with session_factory(app.state.settings.db_path)() as session:
        assert await session.get(ProblemProgress, "pair-sum-indices") is None

async def test_level_five_returns_reference(client):
    for level in range(1, 5):
        assert (await client.post(f"/api/problems/pair-sum-indices/hints/{level}")).status_code == 200
    body = (await client.post("/api/problems/pair-sum-indices/hints/5")).json()
    assert "def " in body["text"]
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `cd backend && uv run pytest tests/test_api_meta.py tests/test_api_catalog.py -v`
Expected: FAIL — routers and lifespan do not exist.

- [ ] **Step 3: Implement the app lifespan and routers**

`create_app` stores settings, session factory, and a `ContentRegistry` on `app.state` inside an async lifespan that calls `init_db` and `load_content`. Add CORS for `settings.cors_origin`. Response models mirror the spec; problem detail returns `examples` from visible tests, `hints` only for revealed levels, `starter_code`, signature fields, and `reference_revealed = max_hint_level == 5`. The hint endpoint maps `HintOrderError` to HTTP 409 and returns `{level, text}`. Reads must not touch `problem_progress`.

- [ ] **Step 4: Run tests, lint, and type check**

Run: `cd backend && uv run pytest tests/test_api_meta.py tests/test_api_catalog.py -v && uv run ruff check . && uv run mypy app`
Expected: all tests pass; no lint or type errors.

- [ ] **Step 5: Commit**

```bash
git add backend/app/api backend/app/schemas backend/app/main.py backend/tests/conftest.py backend/tests/test_api_meta.py backend/tests/test_api_catalog.py
git commit -m "feat: add catalog, profile, dashboard, and hint APIs"
```

## Task 9: Run/submit API, hidden redaction, and mistake correction

**Files:**
- Modify: `backend/app/services/grading.py` (add `redact_for_client`), `backend/app/api/problems.py` (add run and mistakes endpoints)
- Create: `backend/app/schemas/run.py`, `backend/tests/test_api_run.py`

**Interfaces:**
- Consumes: Tasks 4, 7, 8.
- Produces: `RunRequest(code, mode)`, `CaseOut`, `RunSummaryOut`, `RunResponse(attempt_id, status, cases, summary, xp_awarded, mistake_type, profile, progress)`, `MistakeRequest(attempt_id, type, note)`; `redact_for_client(results: list[CaseResult]) -> list[CaseOut]`; `POST /api/problems/{slug}/run`, `POST /api/problems/{slug}/mistakes`.

- [ ] **Step 1: Write the failing tests**

```python
import pytest
from app.db.models import Mistake
from app.db.session import session_factory

CORRECT = """
def pair_sum_indices(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i
    return []
"""
WRONG = "def pair_sum_indices(nums, target):\n    return []\n"

async def test_visible_run_excludes_hidden_cases(client):
    body = (await client.post(
        "/api/problems/pair-sum-indices/run", json={"code": CORRECT, "mode": "run"}
    )).json()
    assert body["status"] == "passed"
    assert {case["visible"] for case in body["cases"]} == {True}

async def test_submit_redacts_hidden_details(client):
    body = (await client.post(
        "/api/problems/pair-sum-indices/run", json={"code": WRONG, "mode": "submit"}
    )).json()
    hidden = [case for case in body["cases"] if not case["visible"]]
    assert hidden and all(case["expected"] is None and case["actual"] is None for case in hidden)
    assert body["mistake_type"] == "implementation"

async def test_first_submit_awards_100_and_resolve_awards_zero(client):
    payload = {"code": CORRECT, "mode": "submit"}
    first = (await client.post("/api/problems/pair-sum-indices/run", json=payload)).json()
    second = (await client.post("/api/problems/pair-sum-indices/run", json=payload)).json()
    assert first["xp_awarded"] == 100
    assert second["xp_awarded"] == 0

async def test_timeout_is_reported_without_hanging(client):
    body = (await client.post(
        "/api/problems/pair-sum-indices/run",
        json={"code": "def pair_sum_indices(nums, target):\n    while True:\n        pass\n", "mode": "submit"},
    )).json()
    assert body["status"] == "timeout"
    assert body["mistake_type"] == "efficiency"

async def test_manual_mistake_upserts(client, app):
    run = (await client.post(
        "/api/problems/pair-sum-indices/run", json={"code": WRONG, "mode": "submit"}
    )).json()
    attempt_id = run["attempt_id"]
    for mistake_type in ("boundary", "complexity"):
        response = await client.post(
            "/api/problems/pair-sum-indices/mistakes",
            json={"attempt_id": attempt_id, "type": mistake_type, "note": "manual"},
        )
        assert response.status_code == 200
    async with session_factory(app.state.settings.db_path)() as session:
        rows = (await session.execute(
            Mistake.__table__.select().where(Mistake.attempt_id == attempt_id)
        )).all()
    assert len(rows) == 1 and rows[0].type == "complexity"
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `cd backend && uv run pytest tests/test_api_run.py -v`
Expected: FAIL — the run and mistakes routes return 404.

- [ ] **Step 3: Implement grading and the endpoints**

The run endpoint validates `len(code) <= 65536`, selects cases with `visible_only=(mode == "run")`, calls `SubprocessRunner().run(..., timeout_s=settings.runner_timeout_s)`, then `ProgressService.record_submission`. `redact_for_client` sets `expected` and `actual` to `None` for hidden cases. The response includes `attempt_id`, status, redacted cases, summary totals, `xp_awarded`, `mistake_type`, the updated profile, and progress. The mistakes endpoint calls `add_manual_mistake` and returns the row. Use HTTP 413 for oversized code and 404 for unknown slugs.

- [ ] **Step 4: Run tests, lint, and type check**

Run: `cd backend && uv run pytest tests/test_api_run.py -v && uv run ruff check . && uv run mypy app`
Expected: five passing tests.

- [ ] **Step 5: Commit**

```bash
git add backend/app/api/problems.py backend/app/services/grading.py backend/app/schemas/run.py backend/tests/test_api_run.py
git commit -m "feat: add run/submit grading and mistake APIs"
```

## Task 10: Frontend data layer, dashboard, and patterns page

**Files:**
- Create: `frontend/src/api/types.ts`, `frontend/src/hooks/queries.ts`, `frontend/src/components/AppShell.tsx`, `LevelBadge.tsx`, `XPBar.tsx`, `StreakPill.tsx`, `PatternCard.tsx`, `RecentActivity.tsx`, `ContinueCard.tsx`, `EmptyState.tsx`, `frontend/src/pages/Dashboard.tsx`, `frontend/src/pages/Patterns.tsx`, `frontend/src/lib/format.ts`, `frontend/src/test/utils.tsx`, tests `XPBar.test.tsx`, `Dashboard.test.tsx`, `Patterns.test.tsx`
- Modify: `frontend/src/App.tsx`, `frontend/src/index.css`, `frontend/src/api/client.ts`

**Interfaces:**
- Consumes: catalog/profile/dashboard endpoints from Task 8.
- Produces: TS types `Profile`, `PatternSummary`, `ProblemSummary`, `DashboardData`, `ProblemDetail`, `RunResponse`; hooks `useProfile`, `useDashboard`, `usePatterns`, `useProblems(pattern?)`; `XPBar({ level, xpIntoLevel, xpForNext })`; `renderWithQuery(ui)` test helper.

- [ ] **Step 1: Write the failing tests**

```tsx
// XPBar.test.tsx
import { render, screen } from "@testing-library/react";
import { XPBar } from "./XPBar";

test("reports the percentage into the current level", () => {
  render(<XPBar level={2} xpIntoLevel={250} xpForNext={750} />);
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "25");
});

// Dashboard.test.tsx
import { vi, test, expect } from "vitest";
import * as api from "../api/client";
import { renderWithQuery } from "../test/utils";
import { Dashboard } from "./Dashboard";

test("renders level, streak, and pattern cards", async () => {
  vi.spyOn(api, "apiGet").mockImplementation(async (path: string) => {
    if (path === "/api/dashboard") return {
      profile: { total_xp: 250, level: 2, xp_into_level: 0, xp_for_next: 750,
                 current_streak: 3, longest_streak: 5, solved_count: 2, mastered_count: 1 },
      patterns: [{ slug: "arrays-hash-maps", title: "Arrays & Hash Maps", total_problems: 8,
                   mastered: 1, solved_with_hints: 0, in_progress: 1, average_hint_level: 0.5 }],
      recent_attempts: [], continue_problem: null, weakest_pattern: null,
    };
    throw new Error(`unexpected path ${path}`);
  });
  renderWithQuery(<Dashboard />);
  expect(await screen.findByText("Level 2")).toBeInTheDocument();
  expect(screen.getByText("3-day streak")).toBeInTheDocument();
  expect(screen.getByText("Arrays & Hash Maps")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `cd frontend && npm run test`
Expected: FAIL — components do not exist.

- [ ] **Step 3: Implement the data layer and pages**

Define TS types matching the API field names exactly. With the backend running, run `npm run api:types` to generate `src/api/schema.d.ts` and re-export the generated types from `types.ts`; commit the generated file. Build the dark palette tokens in `index.css` (ink background, parchment text, gold/amber, emerald, rose) and use shadcn cards, badges, and progress. `XPBar` computes `Math.round(100 * xpIntoLevel / (xpIntoLevel + xpForNext))`, guarding division by zero. Dashboard renders the level badge, XP bar, streak pill, pattern cards, continue card, recent activity, and weakest pattern; include loading, error, and empty states. Patterns renders the two branch cards and their problem lists with mastery badges.

- [ ] **Step 4: Run tests, type check, and build**

Run: `cd frontend && npm run test && npm run typecheck && npm run build`
Expected: tests pass; type check and build succeed.

- [ ] **Step 5: Commit**

```bash
git add frontend/src
git commit -m "feat: add dashboard and patterns pages"
```

## Task 11: Problem workspace — statement, hints, editor, results, mistakes

**Files:**
- Create: `frontend/src/pages/Problem.tsx`, `frontend/src/components/ProblemStatement.tsx`, `HintLadder.tsx`, `CodeEditor.tsx`, `RunControls.tsx`, `ResultsPanel.tsx`, `MistakePicker.tsx`, `WorkspaceLayout.tsx`, tests `HintLadder.test.tsx`, `ResultsPanel.test.tsx`, `MistakePicker.test.tsx`, `ProblemStatement.test.tsx`
- Modify: `frontend/src/hooks/queries.ts`, `frontend/src/api/client.ts`, `frontend/src/App.tsx`

**Interfaces:**
- Consumes: Task 9 run/mistakes endpoints, Task 8 detail/hints.
- Produces: `HintLadder({ hints, referenceRevealed, onReveal, onRevealReference })`; `ResultsPanel({ status, cases, summary, mistakeType, onClassify })`; `MistakePicker({ selected, onSelect })`; `ProblemStatement({ statement, examples, meta: Pick<ProblemMeta, "title" | "difficulty" | "estimated_minutes" | "function_name"> })`; `CodeEditor({ value, onChange })`; hooks `useProblem`, `useRevealHint`, `useRunProblem`, `useAddMistake`.

- [ ] **Step 1: Write the failing tests**

```tsx
// HintLadder.test.tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { vi, test, expect } from "vitest";
import { HintLadder } from "./HintLadder";

test("only the next hint level is enabled", () => {
  const onReveal = vi.fn();
  render(<HintLadder hints={[{ level: 1, text: "first" }]} referenceRevealed={false}
                      onReveal={onReveal} onRevealReference={vi.fn()} />);
  expect(screen.getByRole("button", { name: /hint 2/i })).toBeEnabled();
  expect(screen.getByRole("button", { name: /hint 3/i })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /hint 2/i }));
  expect(onReveal).toHaveBeenCalledWith(2);
});

// ResultsPanel.test.tsx
import { render, screen } from "@testing-library/react";
import { ResultsPanel } from "./ResultsPanel";

test("hidden cases render no expected or actual values", () => {
  render(<ResultsPanel status="failed" mistakeType="implementation" onClassify={() => {}}
    summary={{ total: 2, passed: 1, failed: 1, duration_ms: 3 }}
    cases={[
      { name: "visible", visible: true, passed: true, duration_ms: 1, expected: [0, 1], actual: [0, 1], error_type: null, error_message: null },
      { name: "hidden", visible: false, passed: false, duration_ms: 1, expected: null, actual: null, error_type: null, error_message: null },
    ]} />);
  expect(screen.getByTestId("case-visible")).toHaveTextContent("Expected");
  expect(screen.getByTestId("case-hidden")).not.toHaveTextContent("Expected");
  expect(screen.getByTestId("case-hidden")).not.toHaveTextContent("Actual");
});

// MistakePicker.test.tsx
import { render, screen } from "@testing-library/react";
import { MistakePicker } from "./MistakePicker";

test("offers all nine classifications", () => {
  render(<MistakePicker selected={null} onSelect={() => {}} />);
  expect(screen.getAllByRole("button")).toHaveLength(9);
});

// ProblemStatement.test.tsx
import { render, screen } from "@testing-library/react";
import { ProblemStatement } from "./ProblemStatement";

test("renders the statement and visible examples", () => {
  render(<ProblemStatement statement="Find a pair." meta={{ title: "Pair Sum", difficulty: "beginner",
    estimated_minutes: 20, function_name: "pair_sum_indices" }}
    examples={[{ args: [[1, 2], 3], expected: [0, 1] }]} />);
  expect(screen.getByText("Find a pair.")).toBeInTheDocument();
  expect(screen.getByText("Example 1")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `cd frontend && npm run test`
Expected: FAIL — workspace components do not exist.

- [ ] **Step 3: Implement the workspace**

`Problem` reads `:slug`, fetches detail, and lays out statement/hints, editor/results, and a tutor placeholder (Task 13 replaces it). The page shows a client-side elapsed timer that resets when the problem changes. `HintLadder` shows revealed hints, enables exactly level `hints.length + 1`, and enables the reference action only after level 4, behind a confirmation dialog. `CodeEditor` wraps `@uiw/react-codemirror` with `python()` and the starter code. `RunControls` disables while a mutation is pending. `ResultsPanel` renders per-case rows with `data-testid="case-{name}"`; hidden rows show only name, pass/fail, duration, and error type. `MistakePicker` lists the nine types from spec §11.4 and posts the selected one. Wire hooks to `/api/problems/{slug}`, `/hints/{level}`, `/run`, and `/mistakes`; invalidate profile, dashboard, and problem queries after a mutation.

- [ ] **Step 4: Run tests, type check, and build**

Run: `cd frontend && npm run test && npm run typecheck && npm run build`
Expected: all tests pass; build succeeds.

- [ ] **Step 5: Commit**

```bash
git add frontend/src
git commit -m "feat: add problem workspace with hints, editor, and results"
```

## Task 12: Tutor backend — provider, context, guardrails, SSE

**Files:**
- Create: `backend/app/services/tutor_prompts.py`, `backend/app/services/tutor_providers.py`, `backend/app/services/tutor.py`, `backend/app/schemas/tutor.py`, `backend/app/api/tutor.py`, `backend/tests/test_tutor.py`, `backend/tests/test_api_tutor.py`
- Modify: `backend/app/main.py`, `backend/app/api/deps.py`

**Interfaces:**
- Consumes: Tasks 8–9 problem/hint/attempt data.
- Produces: `TutorContext(system, messages)`; `TutorProvider.stream(system, messages) -> AsyncIterator[str]`; `AnthropicProvider`, `DisabledProvider`; `build_context(problem, revealed_hints, max_hint_level, code, last_attempt, messages, max_tokens) -> TutorContext`; `TutorService(session, content, provider, max_context_tokens)` with `stream(slug, code, message)` and `clear(slug)`; `POST /api/tutor/chat`, `DELETE /api/tutor/{slug}/messages`; SSE events `{type: "delta"|"done"|"error", ...}`.

- [ ] **Step 1: Write the failing tests**

```python
# tests/test_tutor.py
from pathlib import Path
import pytest
from app.content.registry import load_content
from app.services.tutor import build_context
from app.services.tutor_providers import DisabledProvider

ROOT = Path(__file__).resolve().parents[2]

def test_prompt_hides_unrevealed_hints_and_reference():
    problem = load_content(ROOT / "content").problem("pair-sum-indices")
    context = build_context(problem, [], 0, "code", None, [], 6000)
    assert problem.reference_code not in context.system
    assert "Never provide a complete solution" in context.system
    assert "one meaningful question" in context.system.lower()

def test_level_five_context_includes_the_reference():
    problem = load_content(ROOT / "content").problem("pair-sum-indices")
    context = build_context(problem, list(problem.hints), 5, "code", None, [], 6000)
    assert problem.reference_code in context.system

def test_context_drops_hidden_test_details():
    problem = load_content(ROOT / "content").problem("pair-sum-indices")
    context = build_context(problem, [], 0, "code",
        {"status": "failed", "hidden": {"input": "SECRET-INPUT", "expected": "SECRET-EXPECTED"}}, [], 6000)
    assert "SECRET-INPUT" not in context.system
    assert "SECRET-EXPECTED" not in context.system

@pytest.mark.asyncio
async def test_disabled_provider_yields_error():
    provider = DisabledProvider()
    chunks = [chunk async for chunk in provider.stream("system", [])]
    assert chunks == []
```

```python
# tests/test_api_tutor.py
from app.db.models import TutorMessage
from app.db.session import session_factory

class FakeProvider:
    async def stream(self, system, messages):
        yield "hello"
        yield " world"

async def test_tutor_disabled_returns_503(client):
    body = (await client.get("/api/config")).json()
    assert body["tutor_enabled"] is False
    response = await client.post("/api/tutor/chat",
        json={"problem_slug": "pair-sum-indices", "message": "why?", "code": "x"})
    assert response.status_code == 503

async def test_chat_streams_persists_and_clears(app, client):
    app.state.tutor_provider = FakeProvider()
    response = await client.post("/api/tutor/chat",
        json={"problem_slug": "pair-sum-indices", "message": "why?", "code": "x"})
    assert response.status_code == 200
    assert '"type": "delta"' in response.text and "hello" in response.text
    async with session_factory(app.state.settings.db_path)() as session:
        rows = (await session.execute(TutorMessage.__table__.select())).all()
    assert len(rows) == 2
    assert (await client.delete("/api/tutor/pair-sum-indices/messages")).status_code == 204
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `cd backend && uv run pytest tests/test_tutor.py tests/test_api_tutor.py -v`
Expected: FAIL — tutor modules and routes do not exist.

- [ ] **Step 3: Implement the tutor layer**

`build_context` includes the statement, constraints, signature, revealed hint text only, current code, a last-attempt summary without hidden inputs or expectations, the last 12 messages, and the reference only when `max_hint_level == 5`. It truncates to `max_tokens * 4` characters. The system prompt carries the guardrails verbatim from spec §13.3. `AnthropicProvider` uses `AsyncAnthropic().messages.stream(model="claude-opus-5-5", max_tokens=2048, system=..., messages=..., output_config={"effort": "medium"})` and yields `text_stream` chunks. `DisabledProvider` yields nothing. The chat route reads `request.app.state.tutor_provider` per request so tests can inject a fake. The SSE route persists the user message, streams deltas, persists the assistant text at completion, and emits an `error` event on provider failure. `clear` deletes the problem's messages. `OpenAICompatibleProvider` is optional and not required for acceptance; the protocol leaves room for it.

- [ ] **Step 4: Run tests, lint, and type check**

Run: `cd backend && uv run pytest tests/test_tutor.py tests/test_api_tutor.py -v && uv run ruff check . && uv run mypy app`
Expected: all six tutor tests pass.

- [ ] **Step 5: Commit**

```bash
git add backend/app/services backend/app/schemas/tutor.py backend/app/api backend/app/main.py backend/tests/test_tutor.py backend/tests/test_api_tutor.py
git commit -m "feat: add optional streaming tutor with hint guardrails"
```

## Task 13: Tutor chat panel

**Files:**
- Create: `frontend/src/components/TutorPanel.tsx`, `frontend/src/hooks/useTutorStream.ts`, `frontend/src/components/TutorPanel.test.tsx`
- Modify: `frontend/src/pages/Problem.tsx`

**Interfaces:**
- Consumes: `POST /api/tutor/chat`, `DELETE /api/tutor/{slug}/messages`.
- Produces: `TutorPanel({ problemSlug, code, enabled })`; `useTutorStream(problemSlug)` returning `{ messages, send, clear, streaming, error }`.

- [ ] **Step 1: Write the failing tests**

```tsx
import { fireEvent, render, screen } from "@testing-library/react";
import { vi, test, expect } from "vitest";
import { TutorPanel } from "./TutorPanel";

test("shows a configuration message when disabled", () => {
  render(<TutorPanel problemSlug="pair-sum-indices" code="" enabled={false} />);
  expect(screen.getByText(/not configured/i)).toBeInTheDocument();
});

test("renders streamed deltas", async () => {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('data: {"type":"delta","text":"hello"}\n\n'));
      controller.enqueue(new TextEncoder().encode('data: {"type":"done"}\n\n'));
      controller.close();
    },
  });
  vi.stubGlobal("fetch", vi.fn(async () => new Response(stream, { status: 200 })));
  render(<TutorPanel problemSlug="pair-sum-indices" code="x" enabled />);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "why?" } });
  fireEvent.click(screen.getByRole("button", { name: /send/i }));
  expect(await screen.findByText("hello")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `cd frontend && npm run test`
Expected: FAIL — `TutorPanel` does not exist.

- [ ] **Step 3: Implement streaming chat**

`useTutorStream` posts JSON to `/api/tutor/chat`, reads `response.body` with a `TextDecoder`, splits on blank lines, parses `data:` JSON, appends `delta` text to the last assistant message, stops on `done`, and surfaces `error` as a visible message. `TutorPanel` disables the input when `enabled` is false, shows a setup hint, renders user/assistant messages, and exposes a clear action that calls `DELETE`. Wire it into the workspace's right column with the editor code and the `tutor_enabled` value from `/api/config`.

- [ ] **Step 4: Run tests, type check, and build**

Run: `cd frontend && npm run test && npm run typecheck && npm run build`
Expected: all tests pass; build succeeds.

- [ ] **Step 5: Commit**

```bash
git add frontend/src
git commit -m "feat: add streaming tutor chat panel"
```

## Task 14: Author the remaining twelve problems

**Files:**
- Create: the remaining problem directories under `content/problems/arrays-hash-maps/` and `content/problems/two-pointers/` for the slugs in spec §7.1
- Test: `backend/tests/test_content_inventory.py`

**Interfaces:**
- Consumes: the content schema and runner from Tasks 3–4.
- Produces: 14 total problems, 2 patterns, each with 4 hints, at least 2 visible and 4 hidden cases, and a validated reference.

- [ ] **Step 1: Write the failing inventory test**

```python
from pathlib import Path
from app.content.registry import load_content

ROOT = Path(__file__).resolve().parents[2]
EXPECTED = {
    "pair-sum-indices", "first-unique-char", "can-construct-ransom-note", "group-anagrams",
    "longest-consecutive-sequence", "count-subarrays-sum-k", "majority-element", "top-k-frequent",
    "sorted-pair-sum", "remove-duplicates-sorted", "merge-sorted-arrays", "three-sum-zero",
    "container-most-water", "trap-rain-water",
}

def test_inventory_and_completeness():
    bundle = load_content(ROOT / "content")
    assert set(bundle.problems) == EXPECTED
    for problem in bundle.problems.values():
        assert len(problem.hints) == 4, problem.meta.slug
        assert sum(case.visible for case in problem.tests) >= 2, problem.meta.slug
        assert sum(not case.visible for case in problem.tests) >= 4, problem.meta.slug
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd backend && uv run pytest tests/test_content_inventory.py -v`
Expected: FAIL — twelve slugs are missing.

- [ ] **Step 3: Author the content**

Use the §7.1 signatures and difficulty spread: 5 beginner, 6 intermediate, 3 advanced. Every statement is original and states any deterministic ordering (`group-anagrams`, `top-k-frequent`, `three-sum-zero`). `remove-duplicates-sorted` uses `expected` for the new length plus `check_args_after` with `prefix_using_result`. Each problem has four progressive hints (directional, pattern, algorithm, pseudocode), two visible examples, at least four hidden cases, a working reference, and starter code with the exact signature.

- [ ] **Step 4: Validate inventory, schema, and every reference**

Run: `cd backend && uv run pytest tests/test_content_inventory.py -v && uv run pytest tests/test_content.py -v && cd .. && make validate-content`
Expected: 14 problems load; every reference passes every case.

- [ ] **Step 5: Commit**

```bash
git add content backend/tests/test_content_inventory.py
git commit -m "content: author the remaining twelve problems"
```

## Task 15: Packaged serving, quality gate, README, and acceptance

**Files:**
- Modify: `backend/app/main.py`, `backend/app/config.py`, `Makefile`, `README.md`, frontend page loading/error/empty states
- Create: `backend/tests/test_static.py`

**Interfaces:**
- Consumes: everything above.
- Produces: `Settings.frontend_dist: Path | None`; FastAPI serves `frontend/dist` at `/` when present; `make build`, `make check`; a README covering quickstart, tutor setup, security posture, and content authoring.

- [ ] **Step 1: Write the failing static-serving test**

```python
from pathlib import Path
from fastapi.testclient import TestClient
from app.config import Settings
from app.main import create_app

ROOT = Path(__file__).resolve().parents[2]

def test_serves_built_frontend(tmp_path):
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text("<html><body>DSA Academy</body></html>")
    app = create_app(Settings(
        db_path=tmp_path / "db.sqlite", content_dir=ROOT / "content",
        frontend_dist=dist, tutor_provider="none", timezone="UTC",
    ))
    with TestClient(app) as client:
        response = client.get("/")
    assert response.status_code == 200 and "DSA Academy" in response.text
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd backend && uv run pytest tests/test_static.py -v`
Expected: FAIL — `frontend_dist` is not a setting and `/` returns 404.

- [ ] **Step 3: Implement packaging, polish, and documentation**

Add `frontend_dist` to `Settings` (default: repo-root `frontend/dist` if it exists). After the API routers, mount `StaticFiles(html=True)` and add a catch-all that returns `index.html` for non-API paths. Add `make build` and `make check` (ruff, mypy, pytest, ESLint, `tsc --noEmit`, Vitest). Write the README: prerequisites, `make install`, two dev servers, `make build`, tutor setup (`ANTHROPIC_API_KEY` or `ant auth login`), the offline behavior, the localhost-only warning, the subprocess-is-not-a-sandbox note, and how to add a problem. Tighten loading, error, and empty states; keep focus states visible and respect reduced motion.

- [ ] **Step 4: Run the full quality gate and acceptance**

Run: `make check && make validate-content && make build`
Expected: every command exits zero. Then walk spec §20 acceptance criteria one by one (dashboard, hints, run/submit, timeout, XP, mistakes, disabled tutor, enabled tutor if a key is available, content validation, checks, no execution in the API process, no secrets).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: package the app, document it, and pass acceptance"
```
