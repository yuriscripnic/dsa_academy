import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import * as api from "../../api/client";
import type {
  Hint,
  PlaygroundRunResponse,
  PlaygroundStageDetail,
  PlaygroundStageProgress,
  PlaygroundTraceResponse,
} from "../../api/types";
import { streamSse } from "../../lib/sse";
import { renderWithQuery } from "../../test/utils";
import { PlaygroundWorkspace } from "./PlaygroundWorkspace";

vi.mock("../../lib/sse", () => ({ streamSse: vi.fn() }));

const streamMock = vi.mocked(streamSse);

vi.mock("../CodeEditor", () => ({
  CodeEditor: ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (value: string) => void;
  }) => (
    <div>
      <div data-testid="code-editor-value">{value}</div>
      <textarea
        aria-label="Code editor input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  ),
}));

const STAGE_PATH = "/api/playground/projects/route-planner/stages/bfs";
const STARTER =
  "def bfs(graph, start):\n    raise NotImplementedError\n";
const REFERENCE =
  "def bfs(graph, start):\n    return []\n";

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
    {
      name: "visible-disconnected",
      visible: true,
      passed: false,
      duration_ms: 2,
      error_type: "NotImplementedError",
      error_message: "not implemented",
      expected: [],
      actual: null,
    },
  ],
  summary: { total: 2, passed: 0, failed: 2, duration_ms: 3 },
  error: null,
  progress: NO_PROGRESS,
};

const PASSED_RUN: PlaygroundRunResponse = {
  status: "passed",
  cases: [
    {
      name: "visible-basic",
      visible: true,
      passed: true,
      duration_ms: 1,
      error_type: null,
      error_message: null,
      expected: ["A"],
      actual: ["A"],
    },
    {
      name: "visible-disconnected",
      visible: true,
      passed: true,
      duration_ms: 2,
      error_type: null,
      error_message: null,
      expected: [],
      actual: [],
    },
  ],
  summary: { total: 2, passed: 2, failed: 0, duration_ms: 3 },
  error: null,
  progress: {
    ...NO_PROGRESS,
    completed: true,
    completed_at: "2026-12-19T10:00:00Z",
  },
};

const TRACE_RESPONSE: PlaygroundTraceResponse = {
  status: "ok",
  result: ["A", "B"],
  error: null,
  events: [
    {
      step: 1,
      type: "enqueue",
      ids: ["A"],
      changes: {},
      state: { frontier: ["A"], current: null, visited: [] },
      explanation: "Start at A",
    },
    {
      step: 2,
      type: "node_visited",
      ids: ["A"],
      changes: {},
      state: { visited: ["A"], frontier: [], current: "A" },
      explanation: "Visited A",
    },
  ],
  truncated: false,
  event_limit: 500,
  visualization: {
    type: "graph",
    graph: { nodes: ["A", "B"], edges: [["A", "B"]] },
    tree: null,
    items: null,
  },
  progress: STAGE.progress,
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

test("test_restores_last_code_else_starter", async () => {
  mockStage({
    ...STAGE,
    last_code: "def bfs(graph, start):\n    return ['restored']\n",
  });
  const first = renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "return ['restored']",
    ),
  );
  expect(screen.getByTestId("restore-notice")).toBeInTheDocument();
  first.unmount();

  mockStage(STAGE);
  renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  expect(screen.queryByTestId("restore-notice")).not.toBeInTheDocument();
});

test("test_run_and_submit_post_code_and_render_results", async () => {
  const setup = mockStage();
  setup.post.mockReset();
  setup.post
    .mockResolvedValueOnce(FAILED_RUN)
    .mockResolvedValueOnce(PASSED_RUN);
  renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );

  fireEvent.click(screen.getByRole("button", { name: "Run visible tests" }));

  await waitFor(() =>
    expect(setup.post).toHaveBeenCalledWith(`${STAGE_PATH}/run`, {
      code: STARTER,
      mode: "run",
    }),
  );
  expect(await screen.findByText("failed")).toBeInTheDocument();
  expect(screen.getByText(/0\/2 passed/)).toBeInTheDocument();
  expect(screen.getByText("visible-basic")).toBeInTheDocument();
  expect(screen.getByText("visible-disconnected")).toBeInTheDocument();
  expect(screen.queryByText("Classify the mistake")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Submit" }));

  await waitFor(() =>
    expect(setup.post).toHaveBeenCalledWith(`${STAGE_PATH}/run`, {
      code: STARTER,
      mode: "submit",
    }),
  );
  expect(await screen.findByText("passed")).toBeInTheDocument();
  expect(screen.getByTestId("stage-progress-badge")).toHaveTextContent(
    "Completed",
  );
  expect(screen.queryByText("Classify the mistake")).not.toBeInTheDocument();
});

test("test_hint_ladder_reveals_in_order", async () => {
  const setup = mockStage();
  const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
  let hints: Hint[] = [];
  setup.post.mockReset();
  setup.post.mockImplementation(async (path: string) => {
    const match = /\/hints\/(\d+)$/.exec(path);
    if (!match) {
      throw new Error(`unexpected POST ${path}`);
    }
    const level = Number(match[1]);
    if (level === 5) {
      setup.setStage({
        ...STAGE,
        hints,
        reference_revealed: true,
        reference_code: REFERENCE,
      });
      return { level: 5, text: REFERENCE };
    }
    const text = `Hint ${level} text`;
    hints = [...hints, { level, text }];
    setup.setStage({ ...STAGE, hints });
    return { level, text };
  });
  renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  expect(screen.getByRole("button", { name: "Hint 1" })).toBeEnabled();
  expect(screen.getByRole("button", { name: "Hint 2" })).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Reveal reference solution" }),
  ).toBeDisabled();

  fireEvent.click(screen.getByRole("button", { name: "Hint 1" }));
  await waitFor(() =>
    expect(setup.post).toHaveBeenCalledWith(`${STAGE_PATH}/hints/1`, {}),
  );
  expect(await screen.findByText("Hint 1 text")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Hint 2" })).toBeEnabled();

  for (const level of [2, 3, 4]) {
    fireEvent.click(screen.getByRole("button", { name: `Hint ${level}` }));
    await waitFor(() =>
      expect(setup.post).toHaveBeenCalledWith(
        `${STAGE_PATH}/hints/${level}`,
        {},
      ),
    );
    expect(await screen.findByText(`Hint ${level} text`)).toBeInTheDocument();
  }

  const revealReference = screen.getByRole("button", {
    name: "Reveal reference solution",
  });
  expect(revealReference).toBeEnabled();
  fireEvent.click(revealReference);

  await waitFor(() =>
    expect(setup.post).toHaveBeenCalledWith(`${STAGE_PATH}/hints/5`, {}),
  );
  expect(confirmSpy).toHaveBeenCalled();
  expect(await screen.findByTestId("reference-code")).toHaveTextContent(
    "return []",
  );
});

test("test_hint_reveal_error_is_shown", async () => {
  const setup = mockStage();
  setup.post.mockReset();
  setup.post.mockRejectedValue(new Error("Hint 1 is locked"));
  renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Hint 1" }));
  await waitFor(() =>
    expect(setup.post).toHaveBeenCalledWith(`${STAGE_PATH}/hints/1`, {}),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Hint 1 is locked",
  );
});

test("test_invalid_custom_input_clears_previous_trace", async () => {
  const setup = mockStage();
  setup.post.mockReset();
  setup.post.mockResolvedValue(TRACE_RESPONSE);
  renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Trace" }));
  expect(await screen.findByTestId("node-A")).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Scenario"), {
    target: { value: "custom" },
  });
  fireEvent.change(screen.getByLabelText("Custom input (JSON array)"), {
    target: { value: "not json" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Trace" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Input must be a JSON array of arguments.",
  );
  expect(screen.queryByTestId("node-A")).not.toBeInTheDocument();
});

test("test_new_trace_attempt_clears_previous_response", async () => {
  const setup = mockStage();
  setup.post.mockReset();
  setup.post.mockResolvedValueOnce(TRACE_RESPONSE);
  let rejectTrace: ((error: Error) => void) | null = null;
  setup.post.mockImplementationOnce(
    () =>
      new Promise<PlaygroundTraceResponse>((_, reject) => {
        rejectTrace = reject;
      }),
  );
  renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Trace" }));
  expect(await screen.findByTestId("node-A")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Trace" }));
  expect(screen.queryByTestId("node-A")).not.toBeInTheDocument();

  await waitFor(() => expect(rejectTrace).not.toBeNull());
  await act(async () => {
    rejectTrace?.(new Error("Trace crashed"));
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("Trace crashed");
});

test("test_reset_template_restores_starter_and_clears_results", async () => {
  const setup = mockStage();
  setup.post.mockReset();
  setup.post.mockResolvedValue(FAILED_RUN);
  renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  const edited = "def bfs(graph, start):\n    return 'edited'\n";
  fireEvent.change(screen.getByLabelText("Code editor input"), {
    target: { value: edited },
  });
  expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
    "return 'edited'",
  );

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

test("test_stage_navigation_links", async () => {
  mockStage();
  renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  expect(screen.getByRole("link", { name: /Route Planner/ })).toHaveAttribute(
    "href",
    "/playground/route-planner",
  );
  expect(
    screen.getByRole("link", { name: "Previous stage" }),
  ).toHaveAttribute(
    "href",
    "/playground/route-planner/stages/graph-representation",
  );
  expect(screen.getByRole("link", { name: "Next stage" })).toHaveAttribute(
    "href",
    "/playground/route-planner/stages/dfs",
  );
});

test("test_stale_run_response_after_reset_is_ignored", async () => {
  const setup = mockStage();
  let resolveRun: ((response: PlaygroundRunResponse) => void) | null = null;
  setup.post.mockReset();
  setup.post.mockImplementation(
    () =>
      new Promise<PlaygroundRunResponse>((resolve) => {
        resolveRun = resolve;
      }),
  );
  renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  const edited = "def bfs(graph, start):\n    return 'edited'\n";
  fireEvent.change(screen.getByLabelText("Code editor input"), {
    target: { value: edited },
  });
  fireEvent.click(screen.getByRole("button", { name: "Run visible tests" }));
  await waitFor(() => expect(setup.post).toHaveBeenCalledTimes(1));

  fireEvent.click(screen.getByRole("button", { name: "Reset template" }));
  expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
    "raise NotImplementedError",
  );

  expect(resolveRun).not.toBeNull();
  await act(async () => {
    resolveRun?.(FAILED_RUN);
  });

  expect(screen.queryByText("failed")).not.toBeInTheDocument();
  expect(screen.queryByTestId("case-visible-basic")).not.toBeInTheDocument();
  expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
    "raise NotImplementedError",
  );
});

test("test_trace_scenario_renders_graph_and_playback", async () => {
  const setup = mockStage();
  setup.post.mockReset();
  setup.post.mockResolvedValue(TRACE_RESPONSE);
  renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  fireEvent.change(screen.getByLabelText("Scenario"), {
    target: { value: "city-center" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Trace" }));

  await waitFor(() =>
    expect(setup.post).toHaveBeenCalledWith(`${STAGE_PATH}/trace`, {
      code: STARTER,
      scenario_id: "city-center",
      args: null,
      event_limit: null,
    }),
  );
  expect(await screen.findByTestId("node-A")).toBeInTheDocument();
  expect(screen.getByTestId("node-B")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByTestId("node-A")).toHaveAttribute("data-status", "current");
});

test("test_custom_input_validates_json", async () => {
  const setup = mockStage();
  setup.post.mockReset();
  setup.post.mockResolvedValue(TRACE_RESPONSE);
  renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  fireEvent.change(screen.getByLabelText("Scenario"), {
    target: { value: "custom" },
  });
  const textarea = screen.getByLabelText("Custom input (JSON array)");
  fireEvent.change(textarea, { target: { value: "not json" } });
  fireEvent.click(screen.getByRole("button", { name: "Trace" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Input must be a JSON array of arguments.",
  );
  expect(setup.post).not.toHaveBeenCalled();

  fireEvent.change(textarea, {
    target: { value: '[{"A":["B"],"B":["A"]},"A"]' },
  });
  fireEvent.click(screen.getByRole("button", { name: "Trace" }));
  await waitFor(() =>
    expect(setup.post).toHaveBeenCalledWith(`${STAGE_PATH}/trace`, {
      code: STARTER,
      scenario_id: null,
      args: [{ A: ["B"], B: ["A"] }, "A"],
      event_limit: null,
    }),
  );
});

test("test_reset_template_clears_trace", async () => {
  const setup = mockStage();
  setup.post.mockReset();
  setup.post.mockResolvedValue(TRACE_RESPONSE);
  renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Trace" }));
  expect(await screen.findByTestId("node-A")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Reset template" }));
  expect(screen.queryByTestId("node-A")).not.toBeInTheDocument();
  expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
    "raise NotImplementedError",
  );
});

test("test_trace_error_shows_message_and_traceback", async () => {
  const setup = mockStage();
  setup.post.mockReset();
  setup.post.mockResolvedValue({
    ...TRACE_RESPONSE,
    status: "error",
    result: null,
    events: [],
    error: {
      type: "ValueError",
      message: "boom",
      traceback: 'File "solution.py", line 2\nValueError: boom',
    },
  } satisfies PlaygroundTraceResponse);
  renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Trace" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Trace failed: ValueError: boom",
  );
  expect(screen.getByTestId("trace-traceback")).toHaveTextContent(
    'File "solution.py", line 2',
  );
});

test("test_workspace_renders_comparison_panel_when_available", async () => {
  mockStage({
    ...STAGE,
    slug: "dijkstra",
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
  const first = renderWorkspace();
  expect(await screen.findByTestId("comparison-panel")).toBeInTheDocument();
  first.unmount();

  mockStage(STAGE);
  renderWorkspace();
  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  expect(
    screen.queryByTestId("comparison-panel"),
  ).not.toBeInTheDocument();
});

test("test_stage_without_visualization_hides_trace_panel", async () => {
  mockStage(
    {
      ...STAGE,
      slug: "graph-representation",
      visualization: null,
    },
    "/api/playground/projects/route-planner/stages/graph-representation",
  );
  renderWorkspace("graph-representation");

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  expect(
    screen.queryByRole("button", { name: "Trace" }),
  ).not.toBeInTheDocument();
});

test("test_workspace_dispatches_heap_renderer_for_heap_stage", async () => {
  const setup = mockStage(
    {
      ...STAGE,
      slug: "task-queue",
      visualization: "heap",
      scenarios: [],
    },
    "/api/playground/projects/route-planner/stages/task-queue",
  );
  setup.post.mockReset();
  setup.post.mockResolvedValue({
    status: "ok",
    result: ["email"],
    error: null,
    events: [
      {
        step: 1,
        type: "heap_push",
        ids: ["email"],
        changes: {},
        state: { heap: [[-1, "email"]], popped: null },
        explanation: "Push email",
      },
    ],
    truncated: false,
    event_limit: 500,
    visualization: null,
    progress: NO_PROGRESS,
  } satisfies PlaygroundTraceResponse);
  renderWorkspace("task-queue");

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Trace" }));
  expect(await screen.findByTestId("heap-slot-0")).toHaveTextContent("email");
});

test("test_workspace_shows_tutor_panel_and_tracks_scenario", async () => {
  mockStage({
    ...STAGE,
    scenarios: [
      ...STAGE.scenarios,
      {
        id: "two-roads",
        title: "Two roads",
        description: "A second scenario.",
        args: [{ A: ["B"], B: ["A"] }, "A"],
      },
    ],
  });
  streamMock.mockResolvedValue(undefined);
  renderWorkspace();

  await waitFor(() =>
    expect(screen.getByTestId("code-editor-value")).toHaveTextContent(
      "raise NotImplementedError",
    ),
  );
  expect(screen.getByText("Stage coach")).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("Scenario"), {
    target: { value: "two-roads" },
  });
  fireEvent.change(screen.getByPlaceholderText("Ask a question…"), {
    target: { value: "Why?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));

  await waitFor(() =>
    expect(streamMock).toHaveBeenCalledWith(
      `${STAGE_PATH}/chat`,
      {
        message: "Why?",
        code: STARTER,
        scenario_id: "two-roads",
      },
      expect.any(Function),
    ),
  );
});
