import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import * as api from "../../api/client";
import type {
  PlaygroundComparisonResult,
  PlaygroundStageDetail,
  PlaygroundStageProgress,
} from "../../api/types";
import { renderWithQuery } from "../../test/utils";
import { ComparisonPanel } from "./ComparisonPanel";

const NO_PROGRESS: PlaygroundStageProgress = {
  completed: false,
  completed_at: null,
  independent_completed: false,
  max_hint_level: 0,
  reference_revealed: false,
};

const NOTE =
  "Measured times are end-to-end subprocess times on this dataset; " +
  "treat them as observations, not proof. Theoretical complexity is " +
  "separate. No approach is universally faster.";

const STAGE: PlaygroundStageDetail = {
  project_slug: "route-planner",
  project_title: "Route Planner",
  slug: "dijkstra",
  title: "Shortest Weighted Route",
  order: 4,
  objective: "Find shortest paths in a weighted road network.",
  statement: "Implement **Dijkstra** on a weighted adjacency dictionary.",
  constraints: [],
  exploration_questions: [],
  completion_criteria: [],
  function_name: "dijkstra",
  parameters: [],
  return_type: "dict[str, int]",
  time_complexity: "O((V + E) log V)",
  space_complexity: "O(V)",
  visualization: "graph",
  starter_code: "def dijkstra(graph, start):\n    raise NotImplementedError\n",
  examples: [],
  hints: [],
  reference_revealed: false,
  reference_code: null,
  progress: NO_PROGRESS,
  last_code: null,
  scenarios: [
    {
      id: "weighted-city",
      title: "Weighted city",
      description: "A small weighted street network.",
      args: [{ A: { B: 4, C: 7 } }, "A"],
    },
  ],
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
  prev_stage_slug: "bfs",
  next_stage_slug: null,
};

const COMPARISON: PlaygroundComparisonResult = {
  dataset_id: "weighted-city",
  dataset_title: "Weighted city",
  dataset_args: [{ A: { B: 4, C: 7 } }, "A"],
  approaches: [
    {
      id: "dijkstra",
      title: "Dijkstra (heapq)",
      time_complexity: "O((V + E) log V)",
      space_complexity: "O(V)",
      status: "ok",
      runs: 3,
      median_ms: 12.5,
      median_events: 14,
      median_visited: 11,
      median_memory_kb: 2048.5,
      result: { A: 0, B: 1, C: 3 },
      truncated: false,
    },
    {
      id: "bfs-hops",
      title: "BFS hop count",
      time_complexity: "O(V + E)",
      space_complexity: "O(V)",
      status: "ok",
      runs: 3,
      median_ms: 8.25,
      median_events: 9,
      median_visited: 7,
      median_memory_kb: 1024.25,
      result: { A: 0, B: 1, C: 1 },
      truncated: false,
    },
  ],
  note: NOTE,
};

function mockPost(
  implementation: (path: string, body: unknown) => Promise<unknown>,
) {
  vi.restoreAllMocks();
  return vi.spyOn(api, "apiPost").mockImplementation(implementation);
}

function renderPanel(stage: PlaygroundStageDetail = STAGE) {
  return renderWithQuery(
    <ComparisonPanel stage={stage} />,
    `/playground/route-planner/stages/${stage.slug}`,
  );
}

test("posts compare with selected approaches, dataset, and runs", async () => {
  const post = mockPost(async () => COMPARISON);
  renderPanel();

  fireEvent.change(screen.getByLabelText("Approach B"), {
    target: { value: "bfs-hops" },
  });
  fireEvent.change(screen.getByLabelText("Dataset"), {
    target: { value: "weighted-city" },
  });
  fireEvent.change(screen.getByLabelText("Runs"), {
    target: { value: "3" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Compare" }));

  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      "/api/playground/projects/route-planner/stages/dijkstra/compare",
      {
        approach_a: "dijkstra",
        approach_b: "bfs-hops",
        dataset_id: "weighted-city",
        runs: 3,
      },
    ),
  );
});

test("renders theory and measured columns and verdict", async () => {
  mockPost(async () => COMPARISON);
  renderPanel();

  fireEvent.click(screen.getByRole("button", { name: "Compare" }));

  const dijkstraRow = await screen.findByTestId("comparison-row-dijkstra");
  expect(dijkstraRow).toHaveTextContent("Dijkstra (heapq)");
  expect(dijkstraRow).toHaveTextContent("O((V + E) log V)");
  expect(dijkstraRow).toHaveTextContent("O(V)");
  expect(dijkstraRow).toHaveTextContent("12.5");
  expect(dijkstraRow).toHaveTextContent("14");
  expect(screen.getByText("Visited")).toBeInTheDocument();
  expect(screen.getByText("Memory")).toBeInTheDocument();
  expect(screen.getByTestId("comparison-visited-dijkstra")).toHaveTextContent(
    "11",
  );
  expect(screen.getByTestId("comparison-memory-dijkstra")).toHaveTextContent(
    "2048.5 KB",
  );
  expect(screen.getByText("Theory")).toBeInTheDocument();
  expect(screen.getByText("Measured")).toBeInTheDocument();

  const bfsRow = screen.getByTestId("comparison-row-bfs-hops");
  expect(bfsRow).toHaveTextContent("O(V + E)");
  expect(bfsRow).toHaveTextContent("8.25");
  expect(screen.getByTestId("comparison-visited-bfs-hops")).toHaveTextContent(
    "7",
  );
  expect(screen.getByTestId("comparison-memory-bfs-hops")).toHaveTextContent(
    "1024.25 KB",
  );
  expect(screen.getByTestId("comparison-verdict")).toHaveTextContent(
    "Different results",
  );
});

test("renders non-ok status, truncation, and same-result verdict", async () => {
  const shared = { A: 0, B: 1, C: 3 };
  mockPost(async () => ({
    ...COMPARISON,
    approaches: [
      { ...COMPARISON.approaches[0], result: shared },
      {
        ...COMPARISON.approaches[1],
        status: "timeout",
        truncated: true,
        result: shared,
      },
    ],
  }));
  renderPanel();

  fireEvent.click(screen.getByRole("button", { name: "Compare" }));

  const row = await screen.findByTestId("comparison-row-bfs-hops");
  expect(row).toHaveTextContent("timeout");
  expect(row).toHaveTextContent("(truncated)");
  expect(screen.getByTestId("comparison-verdict")).toHaveTextContent(
    "Same result",
  );
});

test("treats results with different key order as the same result", async () => {
  mockPost(async () => ({
    ...COMPARISON,
    approaches: [
      {
        ...COMPARISON.approaches[0],
        result: { A: 0, B: 1, C: { D: 2, E: 3 } },
      },
      {
        ...COMPARISON.approaches[1],
        result: { C: { E: 3, D: 2 }, B: 1, A: 0 },
      },
    ],
  }));
  renderPanel();

  fireEvent.click(screen.getByRole("button", { name: "Compare" }));

  expect(await screen.findByTestId("comparison-verdict")).toHaveTextContent(
    "Same result",
  );
});

test("renders note and error state", async () => {
  mockPost(async () => COMPARISON);
  const first = renderPanel();
  fireEvent.click(screen.getByRole("button", { name: "Compare" }));
  expect(await screen.findByTestId("comparison-note")).toHaveTextContent(NOTE);
  first.unmount();

  mockPost(async () => {
    throw new Error("compare runs must be between 1 and 10");
  });
  renderPanel();
  fireEvent.click(screen.getByRole("button", { name: "Compare" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "compare runs must be between 1 and 10",
  );
});
