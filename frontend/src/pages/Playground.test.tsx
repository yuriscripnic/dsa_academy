import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { expect, test, vi } from "vitest";

import * as api from "../api/client";
import type {
  PlaygroundProgress,
  PlaygroundProjectDetail,
  PlaygroundProjectSummary,
  PlaygroundStageDetail,
  PlaygroundStageProgress,
} from "../api/types";
import { renderWithQuery } from "../test/utils";
import { Playground } from "./Playground";

vi.mock("../components/CodeEditor", () => ({
  CodeEditor: ({ value }: { value: string }) => (
    <div data-testid="code-editor-value">{value}</div>
  ),
}));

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
  constraints: [],
  exploration_questions: [],
  completion_criteria: [],
  function_name: "bfs",
  parameters: [],
  return_type: "list[str]",
  time_complexity: "O(V + E)",
  space_complexity: "O(V)",
  visualization: "graph",
  starter_code: "def bfs(graph, start):\n    raise NotImplementedError\n",
  examples: [],
  hints: [],
  reference_revealed: false,
  reference_code: null,
  progress: NO_PROGRESS,
  last_code: null,
  scenarios: [],
  comparison: [],
  prev_stage_slug: null,
  next_stage_slug: null,
};

const PROJECT_SUMMARY: PlaygroundProjectSummary = {
  slug: "route-planner",
  title: "Route Planner",
  domain: "Graphs and Pathfinding",
  short_description: "Model a road network and find the fastest routes.",
  difficulty: "intermediate",
  estimated_minutes: 90,
  related_patterns: ["graphs-bfs-dfs"],
  algorithms: ["BFS", "Dijkstra"],
  stages_total: 3,
  stages_completed: 0,
  started: false,
  completed: false,
  resume_stage_slug: "graph-representation",
};

const PROGRESS: PlaygroundProgress = {
  projects_started: 1,
  projects_completed: 0,
  stages_completed: 3,
  stages_total: 24,
  independent_completions: 1,
  experiments_executed: 4,
  comparisons_performed: 2,
  hints_used: 5,
  reference_views: 1,
  total_attempts: 7,
  projects: [
    {
      slug: "route-planner",
      title: "Route Planner",
      stages_total: 3,
      stages_completed: 2,
      started: true,
      completed: false,
    },
  ],
};

const PROJECT_DETAIL: PlaygroundProjectDetail = {
  ...PROJECT_SUMMARY,
  objectives: [
    "Represent a weighted road network",
    "Find the fastest route between two cities",
  ],
  prerequisites: ["Graph basics", "Python dictionaries"],
  overview:
    "Build a **route planner** step by step.\n\nEach stage adds one capability.",
  stages: [
    {
      slug: "graph-representation",
      title: "Graph Representation",
      order: 1,
      progress: NO_PROGRESS,
    },
    {
      slug: "bfs",
      title: "Breadth-First Search",
      order: 2,
      progress: NO_PROGRESS,
    },
    {
      slug: "shortest-route",
      title: "Shortest Route",
      order: 3,
      progress: NO_PROGRESS,
    },
  ],
};

function mockApi({
  projects = [PROJECT_SUMMARY],
  detail = PROJECT_DETAIL,
  stage = STAGE,
  progress = PROGRESS,
}: {
  projects?: PlaygroundProjectSummary[];
  detail?: PlaygroundProjectDetail;
  stage?: PlaygroundStageDetail;
  progress?: PlaygroundProgress;
} = {}) {
  vi.restoreAllMocks();
  vi.spyOn(api, "apiGet").mockImplementation(async (path: string) => {
    if (path === "/api/playground/projects") {
      return projects;
    }
    if (path === "/api/playground/progress") {
      return progress;
    }
    if (path === "/api/playground/projects/route-planner") {
      return detail;
    }
    if (path === "/api/playground/projects/route-planner/stages/bfs") {
      return stage;
    }
    throw new Error(`unexpected path ${path}`);
  });
}

function renderPlayground(path: string) {
  return renderWithQuery(
    <Routes>
      <Route path="/playground" element={<Playground />} />
      <Route path="/playground/:project" element={<Playground />} />
      <Route
        path="/playground/:project/stages/:stage"
        element={<Playground />}
      />
    </Routes>,
    path,
  );
}

test("test_catalog_lists_projects_by_domain_with_progress", async () => {
  mockApi();
  renderPlayground("/playground");

  expect(await screen.findByText("Graphs and Pathfinding")).toBeInTheDocument();
  expect(screen.getByText("Route Planner")).toBeInTheDocument();
  expect(
    screen.getByText("Model a road network and find the fastest routes."),
  ).toBeInTheDocument();
  expect(screen.getByText("0/3")).toBeInTheDocument();
  const link = screen.getByRole("link", { name: "Open project" });
  expect(link).toHaveAttribute("href", "/playground/route-planner");

  const summary = await screen.findByTestId("playground-progress-summary");
  expect(screen.getByTestId("progress-stages")).toHaveTextContent(
    "3/24 stages",
  );
  const domainHeading = screen.getByRole("heading", {
    name: "Graphs and Pathfinding",
  });
  expect(
    summary.compareDocumentPosition(domainHeading) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

test("test_project_view_shows_overview_stages_and_resume", async () => {
  mockApi();
  const first = renderPlayground("/playground/route-planner");

  const bold = await screen.findByText("route planner");
  expect(bold.tagName).toBe("STRONG");
  expect(
    screen.getByText("Represent a weighted road network"),
  ).toBeInTheDocument();
  const stageCards = screen.getAllByTestId("stage-card");
  expect(stageCards).toHaveLength(3);
  expect(stageCards[0]).toHaveTextContent("Graph Representation");
  expect(stageCards[1]).toHaveTextContent("Breadth-First Search");
  expect(stageCards[2]).toHaveTextContent("Shortest Route");
  expect(stageCards[0]).toHaveTextContent("Not started");
  expect(
    screen.getByRole("link", { name: /Graph Representation/ }),
  ).toHaveAttribute(
    "href",
    "/playground/route-planner/stages/graph-representation",
  );
  expect(screen.getByRole("link", { name: "Resume" })).toHaveAttribute(
    "href",
    "/playground/route-planner/stages/graph-representation",
  );
  first.unmount();

  const stageOneComplete: PlaygroundProjectDetail = {
    ...PROJECT_DETAIL,
    stages_completed: 1,
    started: true,
    resume_stage_slug: "bfs",
    stages: PROJECT_DETAIL.stages.map((stage) =>
      stage.slug === "graph-representation"
        ? {
            ...stage,
            progress: {
              ...stage.progress,
              completed: true,
              completed_at: "2026-12-19T10:00:00Z",
            },
          }
        : stage,
    ),
  };
  mockApi({ detail: stageOneComplete });
  const second = renderPlayground("/playground/route-planner");

  expect(
    await screen.findByRole("link", { name: "Resume" }),
  ).toHaveAttribute("href", "/playground/route-planner/stages/bfs");
  expect(screen.getByText("Completed")).toBeInTheDocument();
  second.unmount();

  const allComplete: PlaygroundProjectDetail = {
    ...PROJECT_DETAIL,
    stages_completed: 3,
    started: true,
    completed: true,
    resume_stage_slug: null,
    stages: PROJECT_DETAIL.stages.map((stage) => ({
      ...stage,
      progress: {
        ...stage.progress,
        completed: true,
        completed_at: "2026-12-19T10:00:00Z",
      },
    })),
  };
  mockApi({ detail: allComplete });
  renderPlayground("/playground/route-planner");

  expect(
    await screen.findByRole("heading", { name: "Route Planner" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Resume" })).not.toBeInTheDocument();
  expect(screen.getAllByText("Completed").length).toBeGreaterThan(0);
});

test("test_project_view_marks_independent_stage", async () => {
  mockApi({
    detail: {
      ...PROJECT_DETAIL,
      stages_completed: 1,
      started: true,
      resume_stage_slug: "graph-representation",
      stages: PROJECT_DETAIL.stages.map((stage) =>
        stage.slug === "bfs"
          ? {
              ...stage,
              progress: {
                ...stage.progress,
                completed: true,
                independent_completed: true,
              },
            }
          : stage,
      ),
    },
  });
  renderPlayground("/playground/route-planner");

  expect(await screen.findByText("Independent")).toBeInTheDocument();
});

test("test_workspace_route_is_rendered_for_stage", async () => {
  mockApi();
  renderPlayground("/playground/route-planner/stages/bfs");

  expect(
    await screen.findByRole("heading", { name: "Breadth-First Search" }),
  ).toBeInTheDocument();
  expect(screen.queryByTestId("workspace-placeholder")).not.toBeInTheDocument();
});

test("shows a friendly error when the catalog fails to load", async () => {
  mockApi();
  vi.spyOn(api, "apiGet").mockRejectedValue(new Error("down"));
  renderPlayground("/playground");

  expect(await screen.findByText("Playground unavailable")).toBeInTheDocument();
});
