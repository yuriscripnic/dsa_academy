import type { ReactNode } from "react";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";

import * as api from "../api/client";
import type { LastAttempt, ProblemDetail, RunResponse } from "../api/types";
import { installMatchMedia } from "../test/media";
import { renderWithQuery } from "../test/utils";
import { Problem } from "./Problem";

interface MockEditorProps {
  value: string;
  onChange: (value: string) => void;
  focused?: boolean;
  onFocusedChange?: (focused: boolean) => void;
  onRun?: () => void;
  onSubmit?: () => void;
  pending?: boolean;
  results?: ReactNode;
  resultsKey?: string | number | null;
}

vi.mock("../components/CodeEditor", () => ({
  CodeEditor: ({
    value,
    onChange,
    focused,
    onFocusedChange,
    onRun,
    onSubmit,
    pending,
    results,
    resultsKey,
  }: MockEditorProps) => (
    <div data-testid="code-editor" data-results-key={resultsKey ?? ""}>
      <div data-testid="code-editor-value">{value}</div>
      <textarea
        aria-label="Code input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {focused ? (
        <div data-testid="focused-results-sheet">
          <button type="button" disabled={pending} onClick={onRun}>
            Run visible tests
          </button>
          <button type="button" disabled={pending} onClick={onSubmit}>
            Submit
          </button>
          <button type="button" onClick={() => onFocusedChange?.(false)}>
            Done
          </button>
          {results}
        </div>
      ) : (
        <button type="button" onClick={() => onFocusedChange?.(true)}>
          Expand editor
        </button>
      )}
    </div>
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

const RUN_RESPONSE: RunResponse = {
  attempt_id: 12,
  status: "passed",
  cases: [
    {
      name: "visible-1",
      visible: true,
      passed: true,
      duration_ms: 2,
      error_type: null,
      error_message: null,
      expected: [0, 1],
      actual: [0, 1],
    },
  ],
  summary: { total: 1, passed: 1, failed: 0, duration_ms: 2 },
  xp_awarded: 0,
  mistake_type: null,
  profile: {
    total_xp: 0,
    level: 1,
    xp_into_level: 0,
    xp_for_next: 100,
    current_streak: 0,
    longest_streak: 0,
    solved_count: 0,
    mastered_count: 0,
  },
  progress: {
    problem_slug: "pair-sum-indices",
    mastery_state: "seen",
    best_solve_hint_level: null,
    max_hint_level: 0,
    solve_count: 1,
    first_solved_at: null,
  },
  error: null,
};

function mockApi(body: ProblemDetail, runResponse: RunResponse = RUN_RESPONSE) {
  const get = vi.spyOn(api, "apiGet").mockImplementation(async (path: string) => {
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
  const post = vi
    .spyOn(api, "apiPost")
    .mockImplementation(async (path: string, payload: unknown) => {
      if (path === "/api/problems/pair-sum-indices/run") {
        return runResponse;
      }
      throw new Error(`unexpected POST ${path} ${JSON.stringify(payload)}`);
    });
  return { get, post };
}

function renderProblem() {
  return renderWithQuery(
    <Routes>
      <Route path="/problems/:slug" element={<Problem />} />
    </Routes>,
    "/problems/pair-sum-indices",
  );
}

function installPhone() {
  installMatchMedia((query) => query.includes("max-width: 767px"));
}

function installTabletLandscape() {
  installMatchMedia((query) => query.includes("orientation: landscape"));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete (window as { matchMedia?: unknown }).matchMedia;
  window.localStorage.clear();
});

test("phone layout shows tabs with all panels mounted", async () => {
  installPhone();
  mockApi(detail());
  renderProblem();

  expect(await screen.findByTestId("code-editor-value")).toBeInTheDocument();
  const tablist = screen.getByRole("tablist", { name: "Problem workspace" });
  for (const label of ["Problem", "Code", "Results", "Mentor"]) {
    expect(within(tablist).getByRole("tab", { name: label })).toBeInTheDocument();
  }
  expect(within(tablist).getByRole("tab", { name: "Problem" })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  const hints = screen.getByRole("heading", { name: "Hints" });
  expect(hints.closest("[hidden]")).toBeNull();
  expect(screen.getAllByText("Pair Sum Indices").length).toBeGreaterThan(0);
  expect(screen.getByTestId("code-editor").closest("[hidden]")).not.toBeNull();

  fireEvent.click(within(tablist).getByRole("tab", { name: "Code" }));
  expect(screen.getByTestId("code-editor").closest("[hidden]")).toBeNull();
  expect(
    screen
      .getByRole("heading", { name: "Hints", hidden: true })
      .closest("[hidden]"),
  ).not.toBeNull();

  fireEvent.click(within(tablist).getByRole("tab", { name: "Mentor" }));
  expect(
    screen.getByRole("heading", { name: "Mentor" }).closest("[hidden]"),
  ).toBeNull();
  expect(
    screen.getByRole("heading", { name: "Hints", hidden: true }),
  ).toBeInTheDocument();
  expect(screen.getByTestId("code-editor-value")).toBeInTheDocument();
});

test("switching tabs preserves edited code", async () => {
  installPhone();
  mockApi(detail());
  renderProblem();

  const input = await screen.findByLabelText("Code input");
  fireEvent.change(input, {
    target: { value: "def pair_sum_indices(nums, target):\n    return [9, 9]\n" },
  });
  fireEvent.click(screen.getByRole("tab", { name: "Problem" }));
  fireEvent.click(screen.getByRole("tab", { name: "Code" }));

  expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
    "return [9, 9]",
  );
  expect((screen.getByLabelText("Code input") as HTMLTextAreaElement).value).toContain(
    "return [9, 9]",
  );
});

test("focused editor runs code and shows results once", async () => {
  installPhone();
  const { post } = mockApi(detail());
  renderProblem();

  await screen.findByTestId("code-editor-value");
  fireEvent.click(screen.getByRole("tab", { name: "Code" }));
  fireEvent.click(screen.getByRole("button", { name: "Expand editor" }));
  const sheet = screen.getByTestId("focused-results-sheet");

  fireEvent.click(within(sheet).getByRole("button", { name: "Run visible tests" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith("/api/problems/pair-sum-indices/run", {
      code: STARTER,
      mode: "run",
    });
  });

  expect(await within(sheet).findByTestId("case-visible-1")).toBeInTheDocument();
  expect(screen.getAllByTestId("case-visible-1")).toHaveLength(1);

  fireEvent.click(screen.getByRole("tab", { name: "Results" }));
  expect(screen.getByText("Results are shown in the editor.")).toBeInTheDocument();
  expect(screen.getAllByTestId("case-visible-1")).toHaveLength(1);

  fireEvent.click(screen.getByRole("tab", { name: "Code" }));
  fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
  expect(screen.queryByTestId("focused-results-sheet")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "Results" }));
  expect(screen.getAllByTestId("case-visible-1")).toHaveLength(1);
  expect(screen.getByTestId("case-visible-1").closest("[hidden]")).toBeNull();
});

test("tablet landscape renders a 2-pane split without tabs", async () => {
  installTabletLandscape();
  mockApi(detail());
  renderProblem();

  await screen.findByTestId("code-editor-value");
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Hints" }).closest("[hidden]"),
  ).toBeNull();
  const editor = screen.getByTestId("code-editor");
  expect(editor.closest("[hidden]")).toBeNull();
  const grid = editor.closest(".grid");
  expect(grid?.className).toContain(
    "lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]",
  );
  expect(screen.getByRole("heading", { name: "Mentor" })).toBeInTheDocument();
});

test("tablet portrait uses the tabbed workspace like a phone", async () => {
  installMatchMedia(
    (query) =>
      query.includes("min-width: 768px") &&
      query.includes("max-width: 1023px"),
  );
  mockApi(detail());
  renderProblem();

  expect(await screen.findByRole("tablist", { name: "Problem workspace" })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Problem" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(screen.getByRole("tab", { name: "Code" })).toBeInTheDocument();
  expect(screen.queryByRole("tablist", { name: /stage/i })).not.toBeInTheDocument();
});

test("desktop default keeps the 3-column workspace and restore behavior", async () => {
  mockApi(detail({ last_attempt: attempt() }));
  renderProblem();

  expect(await screen.findByTestId("code-editor-value")).toHaveTextContent(
    "return [0, 1]",
  );
  expect(screen.getByTestId("restore-notice")).toHaveTextContent(
    /restored your last submission/i,
  );
  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  const grid = screen.getByTestId("code-editor").closest(".grid");
  expect(grid?.className).toContain(
    "lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)_minmax(0,20rem)]",
  );

  fireEvent.click(screen.getByRole("button", { name: /use starter code/i }));
  expect(screen.queryByTestId("restore-notice")).not.toBeInTheDocument();
  expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
    "raise NotImplementedError",
  );
});
