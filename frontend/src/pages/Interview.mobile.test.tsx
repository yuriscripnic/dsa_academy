import type { ReactNode } from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";

import * as api from "../api/client";
import type {
  InterviewSession,
  InterviewSessionSummary,
  RunResponse,
} from "../api/types";
import { installMatchMedia } from "../test/media";
import { renderWithQuery } from "../test/utils";
import { Interview } from "./Interview";

interface MockEditorProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  title?: string;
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
    disabled,
    focused,
    onFocusedChange,
    onRun,
    onSubmit,
    results,
  }: MockEditorProps) => (
    <div data-testid="code-editor">
      <div data-testid="code-editor-value">{value}</div>
      <textarea
        data-testid="code-editor-textarea"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      {!focused ? (
        <button type="button" onClick={() => onFocusedChange?.(true)}>
          Expand editor
        </button>
      ) : (
        <div data-testid="focused-editor">
          <button type="button" onClick={() => onFocusedChange?.(false)}>
            Done
          </button>
          <button type="button" disabled={disabled} onClick={() => onRun?.()}>
            Run visible tests
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSubmit?.()}
          >
            Submit
          </button>
          {results ? <div data-testid="focused-results">{results}</div> : null}
        </div>
      )}
    </div>
  ),
}));

afterEach(() => {
  delete (window as { matchMedia?: unknown }).matchMedia;
  vi.restoreAllMocks();
});

const isPhone = (query: string) => query.includes("max-width: 767px");

const SUMMARY: InterviewSessionSummary = {
  id: 1,
  problem_title: "Pair Sum Indices",
  difficulty: "senior",
  status: "active",
  started_at: new Date().toISOString(),
  finished_at: null,
  verdict: null,
};

const SESSION: InterviewSession = {
  id: 1,
  difficulty: "senior",
  time_limit_s: 2100,
  started_at: new Date(Date.now() - 60_000).toISOString(),
  finished_at: null,
  status: "active",
  problem: {
    slug: "pair-sum-indices",
    title: "Pair Sum Indices",
    difficulty: "beginner",
    estimated_minutes: 20,
    function_name: "pair_sum_indices",
    parameters: [],
    return_type: "list[int]",
    statement: "# Pair Sum Indices\nFind two indices.",
    examples: [],
    starter_code:
      "def pair_sum_indices(nums, target):\n    raise NotImplementedError\n",
  },
  messages: [
    {
      id: 1,
      role: "assistant",
      content: "Walk me through your approach.",
      created_at: new Date().toISOString(),
    },
  ],
  report: null,
  verdict: null,
};

const RUN_RESPONSE: RunResponse = {
  attempt_id: 7,
  status: "passed",
  cases: [
    {
      name: "case_1",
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
    mastery_state: "unseen",
    best_solve_hint_level: null,
    max_hint_level: 0,
    solve_count: 0,
    first_solved_at: null,
  },
  error: null,
};

function mockApi(session: InterviewSession = SESSION) {
  vi.spyOn(api, "apiGet").mockImplementation(async (path: string) => {
    if (path === "/api/config") {
      return {
        tutor_enabled: true,
        tutor_provider: "openai",
        tutor_model: "deepseek-v4.1-flash",
        app_version: "0.1.0",
      };
    }
    if (path === "/api/interview/sessions") {
      return [SUMMARY];
    }
    if (path === "/api/interview/sessions/1") {
      return session;
    }
    throw new Error(`unexpected path ${path}`);
  });
}

function renderInterview(path: string) {
  return renderWithQuery(
    <Routes>
      <Route path="/interview" element={<Interview />} />
      <Route path="/interview/:id" element={<Interview />} />
    </Routes>,
    path,
  );
}

test("phone layout shows workspace tabs and switches panels", async () => {
  installMatchMedia(isPhone);
  mockApi();
  renderInterview("/interview/1");
  const problemTab = await screen.findByRole("tab", { name: "Problem" });
  expect(problemTab).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tab", { name: "Code" })).toBeInTheDocument();
  expect(
    screen.getByRole("tab", { name: "Interviewer" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Results" })).toBeInTheDocument();
  expect(screen.getByText("Find two indices.")).toBeVisible();
  expect(screen.queryByTestId("interview-grid")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("tab", { name: "Interviewer" }));
  expect(
    screen.getByText("Walk me through your approach."),
  ).toBeVisible();
  expect(screen.getByPlaceholderText(/ask or explain/i)).toBeVisible();

  fireEvent.click(screen.getByRole("tab", { name: "Code" }));
  expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
    "raise NotImplementedError",
  );
  expect(screen.getByTestId("code-editor")).toBeVisible();
});

test("mobile tab switches preserve code, draft, and chat message", async () => {
  installMatchMedia(isPhone);
  mockApi();
  renderInterview("/interview/1");
  await screen.findByRole("tablist", { name: "Interview workspace" });
  expect(screen.getByTestId("interview-timer")).toHaveTextContent("left");

  fireEvent.click(screen.getByRole("tab", { name: "Code" }));
  fireEvent.change(screen.getByTestId("code-editor-textarea"), {
    target: {
      value: "def pair_sum_indices(nums, target):\n    return [0, 1]\n",
    },
  });

  fireEvent.click(screen.getByRole("tab", { name: "Interviewer" }));
  expect(
    screen.getByText("Walk me through your approach."),
  ).toBeVisible();
  fireEvent.change(screen.getByPlaceholderText(/ask or explain/i), {
    target: { value: "Hash map" },
  });
  fireEvent.click(screen.getByRole("tab", { name: "Problem" }));
  expect(
    screen.getByText("Walk me through your approach."),
  ).not.toBeVisible();

  fireEvent.click(screen.getByRole("tab", { name: "Code" }));
  expect(screen.getByTestId("code-editor-textarea")).toHaveValue(
    "def pair_sum_indices(nums, target):\n    return [0, 1]\n",
  );
  expect(screen.getByTestId("interview-timer")).toHaveTextContent("left");

  fireEvent.click(screen.getByRole("tab", { name: "Interviewer" }));
  expect(
    screen.getByText("Walk me through your approach."),
  ).toBeVisible();
  expect(screen.getByPlaceholderText(/ask or explain/i)).toHaveValue(
    "Hash map",
  );
});

test("focused editor runs visible tests and shows results once", async () => {
  installMatchMedia(isPhone);
  mockApi();
  const post = vi
    .spyOn(api, "apiPost")
    .mockImplementation(async (path: string) => {
      if (path === "/api/problems/pair-sum-indices/run") {
        return RUN_RESPONSE;
      }
      throw new Error(`unexpected POST ${path}`);
    });
  renderInterview("/interview/1");
  fireEvent.click(await screen.findByRole("tab", { name: "Code" }));
  fireEvent.change(screen.getByTestId("code-editor-textarea"), {
    target: {
      value: "def pair_sum_indices(nums, target):\n    return [0, 1]\n",
    },
  });
  fireEvent.click(screen.getByRole("button", { name: /expand editor/i }));
  const focused = screen.getByTestId("focused-editor");
  fireEvent.click(
    within(focused).getByRole("button", { name: /run visible tests/i }),
  );

  await waitFor(() =>
    expect(screen.getByTestId("case-case_1")).toBeVisible(),
  );
  expect(post).toHaveBeenCalledWith("/api/problems/pair-sum-indices/run", {
    code: "def pair_sum_indices(nums, target):\n    return [0, 1]\n",
    mode: "run",
  });
  expect(screen.getAllByTestId("case-case_1")).toHaveLength(1);

  fireEvent.click(screen.getByRole("tab", { name: "Results" }));
  expect(
    screen.getByText("Results are shown in the editor."),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("tab", { name: "Code" }));
  fireEvent.click(
    within(screen.getByTestId("focused-editor")).getByRole("button", {
      name: /done/i,
    }),
  );
  expect(screen.queryByTestId("focused-editor")).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: /expand editor/i }),
  ).toBeInTheDocument();
});

test("expired session disables run and submit including focused buttons", async () => {
  installMatchMedia(isPhone);
  mockApi({
    ...SESSION,
    started_at: new Date(Date.now() - 36 * 60_000).toISOString(),
  });
  renderInterview("/interview/1");
  expect(await screen.findByText(/time is up/i)).toBeVisible();
  fireEvent.click(screen.getByRole("tab", { name: "Code" }));
  expect(
    screen.getByRole("button", { name: /run visible tests/i }),
  ).toBeDisabled();
  expect(screen.getByRole("button", { name: /submit/i })).toBeDisabled();

  fireEvent.click(screen.getByRole("button", { name: /expand editor/i }));
  const focused = screen.getByTestId("focused-editor");
  expect(
    within(focused).getByRole("button", { name: /run visible tests/i }),
  ).toBeDisabled();
  expect(
    within(focused).getByRole("button", { name: /submit/i }),
  ).toBeDisabled();
});

test("wide layout keeps the desktop grid without workspace tabs", async () => {
  mockApi();
  renderInterview("/interview/1");
  expect(await screen.findByTestId("interview-grid")).toBeInTheDocument();
  expect(screen.getByTestId("code-panel")).toBeInTheDocument();
  expect(screen.getByTestId("interviewer-panel")).toBeInTheDocument();
  expect(
    screen.queryByRole("tablist", { name: "Interview workspace" }),
  ).not.toBeInTheDocument();
  expect(screen.getByText("Find two indices.")).toBeVisible();
});
