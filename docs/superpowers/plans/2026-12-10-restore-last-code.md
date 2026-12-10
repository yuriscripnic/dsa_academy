# Restore Last Submitted Code Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reopening a problem initializes the editor with the code from the user's most recent attempt instead of always showing the starter template.

**Architecture:** The problem detail endpoint gains a read-only `last_attempt` object (metadata plus code) selected from `attempts`. The Problem page initializes its editor from that code when present and shows a small restore notice with a reset-to-starter action.

**Tech Stack:** FastAPI, SQLAlchemy 2 async, Pydantic v2, pytest; React 19, TypeScript, TanStack Query, Vitest, Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-10-restore-last-code-design.md`

## Global Constraints

- Single user, local only, bind `127.0.0.1`, no authentication.
- Hidden test inputs, expected values, and actual values never leave the server. The user's own submitted code is not hidden and may be returned.
- Read-only GETs create no progress rows and have no side effects.
- Submission code is capped at 64 KiB; do not add limits or persistence beyond what exists.
- No new dependencies, no database migration; `attempts.code` and `attempts.created_at` already exist.
- Backend commands use the project virtualenv (`backend/.venv/bin/...`), not `uv run`. Frontend uses npm with oxlint, `tsc -b`, and Vitest.
- Preserve existing behavior: hint order, XP, mastery, streaks, tutor context, and hidden-case redaction are unchanged.

## Review Focus

1. An attempt whose stored code is empty or whitespace-only must not blank the editor; starter code appears and no notice is shown.
2. A problem with no attempts must show starter code and no restore notice.
3. When several attempts exist, the most recent one wins, regardless of run vs submit mode.
4. Loading the problem detail must remain side-effect free even when a last attempt exists (no progress rows created).
5. The restore notice must disappear when the user resets to starter code, so it never claims code that is no longer displayed.

---

### Task 1: Backend returns the latest attempt in problem detail

**Files:**
- Modify: `backend/app/services/progress.py`
- Modify: `backend/app/schemas/catalog.py`
- Modify: `backend/app/api/catalog.py`
- Test: `backend/tests/test_api_catalog.py`

**Interfaces:**
- Consumes: existing `Attempt` model and `_aware` helper in `progress.py`.
- Produces: `LastAttemptView` dataclass with `id: int`, `mode: str`, `status: str`, `passed: int`, `total: int`, `created_at: datetime`, `code: str`; `ProgressService.latest_attempt(slug: str) -> LastAttemptView | None`; Pydantic `LastAttemptOut` with the same fields; `ProblemDetailOut.last_attempt: LastAttemptOut | None`.

- [ ] **Step 1: Write the failing tests**

Add to `backend/tests/test_api_catalog.py`:

```python
async def test_detail_reports_no_last_attempt_initially(client):
    body = (await client.get("/api/problems/pair-sum-indices")).json()
    assert body["last_attempt"] is None


async def test_detail_returns_last_attempt_code(client):
    code = "def pair_sum_indices(nums, target):\n    return []\n"
    response = await client.post(
        "/api/problems/pair-sum-indices/run",
        json={"code": code, "mode": "run"},
    )
    assert response.status_code == 200
    summary = response.json()["summary"]

    body = (await client.get("/api/problems/pair-sum-indices")).json()
    last = body["last_attempt"]
    assert last is not None
    assert last["code"] == code
    assert last["mode"] == "run"
    assert last["status"] == "failed"
    assert last["passed"] == summary["passed"]
    assert last["total"] == summary["total"]


async def test_detail_returns_the_latest_attempt(client):
    first = "def pair_sum_indices(nums, target):\n    return []\n"
    second = "def pair_sum_indices(nums, target):\n    return [0, 1]\n"
    await client.post(
        "/api/problems/pair-sum-indices/run",
        json={"code": first, "mode": "run"},
    )
    await client.post(
        "/api/problems/pair-sum-indices/run",
        json={"code": second, "mode": "submit"},
    )

    body = (await client.get("/api/problems/pair-sum-indices")).json()
    assert body["last_attempt"]["code"] == second
    assert body["last_attempt"]["mode"] == "submit"
```

Also extend the existing side-effect test so it covers the new field:

```python
async def test_read_does_not_create_progress(client, app):
    body = (await client.get("/api/problems/pair-sum-indices")).json()
    assert body["last_attempt"] is None
    async with session_factory(app.state.settings.db_path)() as session:
        assert await session.get(ProblemProgress, "pair-sum-indices") is None
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd backend && .venv/bin/pytest tests/test_api_catalog.py -q`

Expected: FAIL — `KeyError: 'last_attempt'` in all three new assertions.

- [ ] **Step 3: Implement the latest-attempt read path**

In `backend/app/services/progress.py`, add below `RecentAttemptView`:

```python
@dataclass
class LastAttemptView:
    id: int
    mode: str
    status: str
    passed: int
    total: int
    created_at: datetime
    code: str
```

Add this method to `ProgressService` (near `progress_for`):

```python
async def latest_attempt(self, slug: str) -> LastAttemptView | None:
    row = (
        await self.session.execute(
            select(Attempt)
            .where(Attempt.problem_slug == slug)
            .order_by(Attempt.created_at.desc(), Attempt.id.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    if row is None:
        return None
    return LastAttemptView(
        id=row.id,
        mode=row.mode,
        status=row.status,
        passed=row.passed,
        total=row.total,
        created_at=_aware(row.created_at),
        code=row.code,
    )
```

In `backend/app/schemas/catalog.py`, import `datetime` and add:

```python
class LastAttemptOut(BaseModel):
    id: int
    mode: str
    status: str
    passed: int
    total: int
    created_at: datetime
    code: str
```

Add the field to `ProblemDetailOut`:

```python
    last_attempt: LastAttemptOut | None = None
```

In `backend/app/api/catalog.py`, import `LastAttemptOut`, fetch it before building the response, and map it:

```python
    last = await service.latest_attempt(slug)
    last_attempt = (
        LastAttemptOut(
            id=last.id,
            mode=last.mode,
            status=last.status,
            passed=last.passed,
            total=last.total,
            created_at=last.created_at,
            code=last.code,
        )
        if last is not None
        else None
    )
```

Pass `last_attempt=last_attempt` to `ProblemDetailOut(...)`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd backend && .venv/bin/pytest tests/test_api_catalog.py -q`

Expected: PASS, including the three new tests and the extended side-effect test.

- [ ] **Step 5: Run the backend suite and linters**

```bash
cd backend && .venv/bin/ruff check . && .venv/bin/mypy app && .venv/bin/pytest -q
```

Expected: ruff and mypy clean, all tests pass.

- [ ] **Step 6: Commit**

```bash
git add backend/app/services/progress.py backend/app/schemas/catalog.py backend/app/api/catalog.py backend/tests/test_api_catalog.py
git commit -m "feat: return the latest attempt with problem detail

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 2: Problem page restores the code and shows a notice

**Files:**
- Modify: `frontend/src/api/types.ts`
- Modify: `frontend/src/pages/Problem.tsx`
- Modify: `frontend/src/test/utils.tsx`
- Modify: `README.md`
- Test: `frontend/src/pages/Problem.test.tsx` (create)

**Interfaces:**
- Consumes: problem detail JSON from Task 1, with `last_attempt: { id, mode, status, passed, total, created_at, code } | null`.
- Produces: `LastAttempt` TypeScript interface; editor initialization and a `data-testid="restore-notice"` element with a button named `Use starter code`.

- [ ] **Step 1: Write the failing tests**

In `frontend/src/test/utils.tsx`, allow a route path:

```tsx
export function renderWithQuery(ui: ReactElement, path = "/") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}
```

Create `frontend/src/pages/Problem.test.tsx`:

```tsx
import { fireEvent, screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { expect, test, vi } from "vitest";

import * as api from "../api/client";
import type { LastAttempt, ProblemDetail } from "../api/types";
import { renderWithQuery } from "../test/utils";
import { Problem } from "./Problem";

vi.mock("../components/CodeEditor", () => ({
  CodeEditor: ({ value }: { value: string }) => (
    <div data-testid="code-editor-value">{value}</div>
  ),
}));

const STARTER =
  "def pair_sum_indices(nums, target):\n    raise NotImplementedError\n";

function detail(overrides: Partial<ProblemDetail> = {}): ProblemDetail {
  return {
    slug: "pair-sum-indices",
    title: "Pair Sum Indices",
    pattern: "arrays-hash-maps",
    difficulty: "beginner",
    estimated_minutes: 20,
    function_name: "pair_sum_indices",
    parameters: [
      { name: "nums", type: "list[int]" },
      { name: "target", type: "int" },
    ],
    return_type: "list[int]",
    time_complexity: "O(n)",
    space_complexity: "O(n)",
    tags: [],
    statement: "# Pair Sum Indices",
    examples: [],
    starter_code: STARTER,
    hints: [],
    reference_revealed: false,
    reference_code: null,
    mastery_state: "unseen",
    max_hint_level: 0,
    last_attempt: null,
    ...overrides,
  };
}

function attempt(overrides: Partial<LastAttempt> = {}): LastAttempt {
  return {
    id: 3,
    mode: "submit",
    status: "passed",
    passed: 7,
    total: 7,
    created_at: "2026-12-10T06:32:48.715031Z",
    code: "def pair_sum_indices(nums, target):\n    return [0, 1]\n",
    ...overrides,
  };
}

function mockDetail(body: ProblemDetail) {
  vi.spyOn(api, "apiGet").mockImplementation(async (path: string) => {
    if (path === "/api/config") {
      return {
        tutor_enabled: false,
        tutor_provider: "none",
        tutor_model: "test",
        app_version: "0.1.0",
      };
    }
    if (path === "/api/problems/pair-sum-indices") {
      return body;
    }
    throw new Error(`unexpected path ${path}`);
  });
}

function renderProblem() {
  return renderWithQuery(
    <Routes>
      <Route path="/problems/:slug" element={<Problem />} />
    </Routes>,
    "/problems/pair-sum-indices",
  );
}
```

Then add the four tests:

```tsx
test("restores the last attempt code and says so", async () => {
  mockDetail(detail({ last_attempt: attempt() }));
  renderProblem();

  expect(await screen.findByTestId("code-editor-value")).toHaveTextContent(
    "return [0, 1]",
  );
  const notice = screen.getByTestId("restore-notice");
  expect(notice).toHaveTextContent(/restored your last submission/i);
  expect(notice).toHaveTextContent("passed 7/7");
});

test("uses starter code when there is no last attempt", async () => {
  mockDetail(detail());
  renderProblem();

  expect(await screen.findByTestId("code-editor-value")).toHaveTextContent(
    "raise NotImplementedError",
  );
  expect(screen.queryByTestId("restore-notice")).not.toBeInTheDocument();
});

test("falls back to starter code when the last attempt is empty", async () => {
  mockDetail(detail({ last_attempt: attempt({ code: "   \n" }) }));
  renderProblem();

  expect(await screen.findByTestId("code-editor-value")).toHaveTextContent(
    "raise NotImplementedError",
  );
  expect(screen.queryByTestId("restore-notice")).not.toBeInTheDocument();
});

test("Use starter code replaces the restored code", async () => {
  mockDetail(detail({ last_attempt: attempt() }));
  renderProblem();

  await screen.findByTestId("restore-notice");
  fireEvent.click(screen.getByRole("button", { name: /use starter code/i }));

  expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
    "raise NotImplementedError",
  );
  expect(screen.queryByTestId("restore-notice")).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd frontend && npm run test -- src/pages/Problem.test.tsx`

Expected: FAIL — `ProblemDetail` has no `last_attempt`, and the page renders starter code with no notice.

- [ ] **Step 3: Implement the restore behavior**

In `frontend/src/api/types.ts`, add near `RecentAttempt`:

```ts
export interface LastAttempt {
  id: number;
  mode: "run" | "submit";
  status: string;
  passed: number;
  total: number;
  created_at: string;
  code: string;
}
```

And add to `ProblemDetail`:

```ts
  last_attempt: LastAttempt | null;
```

In `frontend/src/pages/Problem.tsx`:

1. Import the type: `import type { LastAttempt, RunResponse } from "../api/types";`
2. Add state next to the existing ones: `const [restoredFrom, setRestoredFrom] = useState<LastAttempt | null>(null);`
3. In the slug-reset effect, add `setRestoredFrom(null);`
4. Replace the initialization effect body with:

```tsx
  useEffect(() => {
    if (problem.data && !initialized) {
      const last = problem.data.last_attempt;
      const restored = last && last.code.trim() ? last : null;
      setCode(restored ? restored.code : problem.data.starter_code);
      setRestoredFrom(restored);
      setInitialized(true);
    }
  }, [problem.data, initialized]);
```

5. At the start of `execute`, add `setRestoredFrom(null);`
6. Add a module-level formatter:

```tsx
function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}
```

7. Above `<CodeEditor ... />`, render:

```tsx
            {restoredFrom ? (
              <div
                data-testid="restore-notice"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-panel px-3 py-2 text-xs text-muted"
              >
                <span>
                  Restored your last{" "}
                  {restoredFrom.mode === "submit" ? "submission" : "run"} ·{" "}
                  {restoredFrom.status} {restoredFrom.passed}/{restoredFrom.total} ·{" "}
                  {formatTime(restoredFrom.created_at)}
                </span>
                <button
                  type="button"
                  className="text-gold hover:underline"
                  onClick={() => {
                    setCode(data.starter_code);
                    setRestoredFrom(null);
                  }}
                >
                  Use starter code
                </button>
              </div>
            ) : null}
```

In `README.md`, add to the "What is included" list:

```markdown
- Reopening a problem restores the code from your last run or submission.
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd frontend && npm run test -- src/pages/Problem.test.tsx`

Expected: PASS (4 tests).

- [ ] **Step 5: Run the frontend quality gates**

```bash
cd frontend && npm run lint && npm run typecheck && npm run test && npm run build
```

Expected: all exit zero; the bundle is produced.

- [ ] **Step 6: Run the full project check**

```bash
make check
```

Expected: ruff, mypy, pytest, oxlint, `tsc -b`, and Vitest all exit zero.

- [ ] **Step 7: Commit**

```bash
git add frontend/src/api/types.ts frontend/src/pages/Problem.tsx frontend/src/test/utils.tsx frontend/src/pages/Problem.test.tsx README.md
git commit -m "feat: restore the last attempt's code in the problem workspace

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

## Manual Acceptance

Restart the backend, open Can Construct Ransom Note, and confirm the editor
shows the previously submitted code with the restore notice. Click **Use
starter code** and confirm the template returns; reload and confirm restored
code returns.
