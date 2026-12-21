import type { ReactNode } from "react";
import {
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import * as api from "../../api/client";
import type {
  PlaygroundRunResponse,
  PlaygroundStageDetail,
  PlaygroundStageProgress,
} from "../../api/types";
import { installMatchMedia } from "../../test/media";
import { renderWithQuery } from "../../test/utils";
import { PlaygroundWorkspace } from "./PlaygroundWorkspace";

vi.mock("../../lib/sse", () => ({ streamSse: vi.fn() }));

interface MockCodeEditorProps {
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

vi.mock("../CodeEditor", () => ({
  CodeEditor: ({
    value,
    onChange,
    disabled,
    title,
    focused = false,
    onFocusedChange,
    onRun,
    onSubmit,
    pending = false,
    results,
    resultsKey,
  }: MockCodeEditorProps) => (
    <div
      data-testid="code-editor"
      data-focused={focused ? "true" : "false"}
      data-results-key={resultsKey == null ? "" : String(resultsKey)}
    >
      {title ? <span data-testid="code-editor-title">{title}</span> : null}
      <div data-testid="code-editor-value">{value}</div>
      <textarea
        aria-label="Code editor input"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      {focused ? (
        <>
          <button type="button" aria-label="Done" onClick={() => onFocusedChange?.(false)}>
            Done
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => onRun?.()}
          >
            Run visible tests
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => onSubmit?.()}
          >
            Submit
          </button>
          {results != null ? (
            <div data-testid="focused-results-sheet">{results}</div>
          ) : null}
        </>
      ) : (
        <button type="button" onClick={() => onFocusedChange?.(true)}>
          Expand editor
        </button>
      )}
    </div>
  ),
}));

const phoneMatcher = (query: string) => query.includes("max-width: 767px");

afterEach(() => {
  vi.restoreAllMocks();
  delete (window as { matchMedia?: unknown }).matchMedia;
  window.localStorage.clear();
});

const STAGE_PATH = "/api/playground/projects/route-planner/stages/bfs";
const STARTER = "def bfs(graph, start):\n    raise NotImplementedError\n";

const NO_PROGRESS: PlaygroundStageProgress = {
  completed: false,
  completed_at: null,
  independent_completed: false,
  max_hint_level: 0,
  reference_revealed: false,
};

const STAGE: PlaygroundStageDetail = {
  project_slug: "route-planner",
  project_title: "Route Planner",
  slug: "bfs",
  title: "Breadth-First Search",
  order: 2,
  objective: "Visit every reachable location in increasing distance from the start.",
  statement: "Implement **BFS** on an adjacency dictionary.",
  constraints: ["Explore neighbors in listed order."],
  exploration_questions: ["Why does a queue produce level order?"],
  completion_criteria: ["All visible and hidden tests pass on Submit."],
  function_name: "bfs",
  parameters: [
    { name: "graph", type: "dict[str, list[str]]" },
    { name: "start", type: "str" },
  ],
  return_type: "list[str]",
  time_complexity: "O(V + E)",
  space_complexity: "O(V)",
  visualization: "graph",
  starter_code: STARTER,
  examples: [],
  hints: [],
  reference_revealed: false,
  reference_code: null,
  progress: NO_PROGRESS,
  last_code: null,
  scenarios: [
    {
      id: "city-center",
      title: "City center",
      description: "A small connected street network.",
      args: [{ A: ["B"], B: ["A"] }, "A"],
    },
  ],
  comparison: [],
  prev_stage_slug: "graph-representation",
  next_stage_slug: "dfs",
};

const FAILED_RUN: PlaygroundRunResponse = {
  status: "failed",
  cases: [
    {
      name: "visible-basic",
      visible: true,
      passed: false,
      duration_ms: 1,
      error_type: "NotImplementedError",
      error_message: "not implemented",
      expected: ["A"],
      actual: null,
    },
  ],
  summary: { total: 1, passed: 0, failed: 1, duration_ms: 1 },
  error: null,
  progress: NO_PROGRESS,
};

function mockStage(
  initial: PlaygroundStageDetail = STAGE,
  path: string = STAGE_PATH,
) {
  vi.restoreAllMocks();
  let current = initial;
  const get = vi.spyOn(api, "apiGet").mockImplementation(async (getPath: string) => {
    if (getPath === path) {
      return current;
    }
    throw new Error(`unexpected GET ${getPath}`);
  });
  const post = vi.spyOn(api, "apiPost");
  post.mockRejectedValue(new Error("unexpected POST"));
  return {
    get,
    post,
    setStage(stage: PlaygroundStageDetail) {
      current = stage;
    },
  };
}

function renderWorkspace(stageSlug = "bfs") {
  return renderWithQuery(
    <PlaygroundWorkspace projectSlug="route-planner" stageSlug={stageSlug} />,
    `/playground/route-planner/stages/${stageSlug}`,
  );
}

async function waitForEditor() {
  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
}

test("phone shows tabs and preserves editor code across tab switches", async () => {
  installMatchMedia(phoneMatcher);
  mockStage({
    ...STAGE,
    comparison: [
      {
        id: "dijkstra",
        title: "Dijkstra (heapq)",
        time_complexity: "O((V + E) log V)",
        space_complexity: "O(V)",
      },
      {
        id: "bfs-hops",
        title: "BFS hop count",
        time_complexity: "O(V + E)",
        space_complexity: "O(V)",
      },
    ],
  });
  renderWorkspace();
  await waitForEditor();

  expect(screen.getByRole("tablist", { name: "Stage workspace" })).toBeVisible();
  for (const [id, label] of [
    ["learn", "Learn"],
    ["code", "Code"],
    ["visualize", "Visualize"],
    ["compare", "Compare"],
  ] as const) {
    expect(screen.getByTestId(`view-tab-${id}`)).toHaveTextContent(label);
  }

  // Default tab is Learn and shows the stage brief.
  expect(screen.getByTestId("view-tab-learn")).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(screen.getByTestId("stage-brief")).toBeVisible();
  expect(screen.getByTestId("trace-panel")).not.toBeVisible();

  // Visualize tab shows the trace panel.
  fireEvent.click(screen.getByTestId("view-tab-visualize"));
  expect(screen.getByTestId("trace-panel")).toBeVisible();
  expect(screen.getByTestId("stage-brief")).not.toBeVisible();

  // Edit code, switch tabs, and verify the value persists.
  fireEvent.click(screen.getByTestId("view-tab-code"));
  expect(screen.getByTestId("code-editor")).toBeVisible();
  const edited = "def bfs(graph, start):\n    return ['edited']\n";
  fireEvent.change(screen.getByLabelText("Code editor input"), {
    target: { value: edited },
  });
  fireEvent.click(screen.getByTestId("view-tab-visualize"));
  expect(screen.getByTestId("trace-panel")).toBeVisible();
  fireEvent.click(screen.getByTestId("view-tab-code"));
  expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
    "return ['edited']",
  );
});

test("phone focused editor runs code and shows results once in the sheet", async () => {
  installMatchMedia(phoneMatcher);
  const setup = mockStage();
  setup.post.mockReset();
  setup.post.mockResolvedValue(FAILED_RUN);
  renderWorkspace();
  await waitForEditor();

  fireEvent.click(screen.getByTestId("view-tab-code"));
  const editor = screen.getByTestId("code-editor");
  fireEvent.click(within(editor).getByRole("button", { name: "Expand editor" }));
  expect(editor).toHaveAttribute("data-focused", "true");

  fireEvent.click(
    within(editor).getByRole("button", { name: "Run visible tests" }),
  );

  await waitFor(() =>
    expect(setup.post).toHaveBeenCalledWith(`${STAGE_PATH}/run`, {
      code: STARTER,
      mode: "run",
    }),
  );

  const sheet = await screen.findByTestId("focused-results-sheet");
  expect(within(sheet).getByText("failed")).toBeInTheDocument();
  expect(within(sheet).getByText("visible-basic")).toBeInTheDocument();
  expect(editor).toHaveAttribute("data-results-key", expect.any(String));
  expect(editor.getAttribute("data-results-key")).not.toBe("");
  // Inline results are not duplicated while the editor is focused.
  expect(screen.getAllByText("failed")).toHaveLength(1);

  fireEvent.click(within(editor).getByRole("button", { name: "Done" }));
  expect(editor).toHaveAttribute("data-focused", "false");
  expect(screen.queryByTestId("focused-results-sheet")).not.toBeInTheDocument();
  expect(screen.getByText("failed")).toBeVisible();
});

test("phone reset template restores starter code and clears results", async () => {
  installMatchMedia(phoneMatcher);
  const setup = mockStage();
  setup.post.mockReset();
  setup.post.mockResolvedValue(FAILED_RUN);
  renderWorkspace();
  await waitForEditor();

  fireEvent.click(screen.getByTestId("view-tab-code"));
  const edited = "def bfs(graph, start):\n    return 'edited'\n";
  fireEvent.change(screen.getByLabelText("Code editor input"), {
    target: { value: edited },
  });
  fireEvent.click(screen.getByRole("button", { name: "Run visible tests" }));
  await waitFor(() =>
    expect(setup.post).toHaveBeenCalledWith(`${STAGE_PATH}/run`, {
      code: edited,
      mode: "run",
    }),
  );
  expect(await screen.findByText("failed")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Reset template" }));
  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  expect(screen.queryByText("failed")).not.toBeInTheDocument();
  expect(screen.queryByTestId("case-visible-basic")).not.toBeInTheDocument();
});

test("phone hides Visualize and Compare tabs when unsupported", async () => {
  installMatchMedia(phoneMatcher);
  mockStage(
    {
      ...STAGE,
      slug: "graph-representation",
      visualization: null,
    },
    "/api/playground/projects/route-planner/stages/graph-representation",
  );
  renderWorkspace("graph-representation");
  await waitForEditor();

  expect(screen.getByTestId("view-tab-learn")).toBeInTheDocument();
  expect(screen.getByTestId("view-tab-code")).toBeInTheDocument();
  expect(screen.queryByTestId("view-tab-visualize")).not.toBeInTheDocument();
  expect(screen.queryByTestId("view-tab-compare")).not.toBeInTheDocument();
  expect(screen.queryByTestId("trace-panel")).not.toBeInTheDocument();
  expect(screen.queryByTestId("comparison-panel")).not.toBeInTheDocument();
});

test("desktop layout renders brief, editor, and trace without tabs", async () => {
  mockStage();
  renderWorkspace();
  await waitForEditor();

  expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  expect(screen.getByTestId("stage-brief")).toBeVisible();
  expect(screen.getByTestId("code-editor")).toBeVisible();
  expect(screen.getByTestId("trace-panel")).toBeVisible();
});
