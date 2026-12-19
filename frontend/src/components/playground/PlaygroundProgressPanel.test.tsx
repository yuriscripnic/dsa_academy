import { screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import * as api from "../../api/client";
import type { PlaygroundProgress } from "../../api/types";
import { renderWithQuery } from "../../test/utils";
import { PlaygroundProgressPanel } from "./PlaygroundProgressPanel";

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
      stages_total: 12,
      stages_completed: 3,
      started: true,
      completed: false,
    },
    {
      slug: "budget-planner",
      title: "Budget Planner",
      stages_total: 12,
      stages_completed: 0,
      started: false,
      completed: false,
    },
  ],
};

afterEach(() => {
  vi.restoreAllMocks();
});

function mockProgress(progress: PlaygroundProgress) {
  vi.spyOn(api, "apiGet").mockImplementation(async (path: string) => {
    if (path === "/api/playground/progress") {
      return progress;
    }
    throw new Error(`unexpected GET ${path}`);
  });
}

test("test_panel_renders_summary_metrics_and_project_rows", async () => {
  mockProgress(PROGRESS);
  renderWithQuery(<PlaygroundProgressPanel />);

  const summary = await screen.findByTestId("playground-progress-summary");
  expect(summary).toBeInTheDocument();
  expect(screen.getByTestId("progress-stages")).toHaveTextContent(
    "3/24 stages",
  );
  expect(screen.getByTestId("progress-experiments")).toHaveTextContent("4");
  expect(screen.getByTestId("progress-comparisons")).toHaveTextContent("2");
  expect(screen.getByTestId("progress-hints")).toHaveTextContent("5");
  expect(screen.getByTestId("progress-references")).toHaveTextContent("1");
  expect(screen.getByTestId("progress-attempts")).toHaveTextContent("7");
  expect(
    screen.getByTestId("progress-project-route-planner"),
  ).toHaveTextContent("Route Planner: 3/12");
  expect(
    screen.getByTestId("progress-project-budget-planner"),
  ).toHaveTextContent("Budget Planner: 0/12");
});

test("test_panel_renders_nothing_without_activity", async () => {
  mockProgress({
    ...PROGRESS,
    projects_started: 0,
    stages_completed: 0,
    independent_completions: 0,
    experiments_executed: 0,
    comparisons_performed: 0,
    hints_used: 0,
    reference_views: 0,
    total_attempts: 0,
    projects: PROGRESS.projects.map((project) => ({
      ...project,
      stages_completed: 0,
      started: false,
    })),
  });
  renderWithQuery(<PlaygroundProgressPanel />);

  await waitFor(() =>
    expect(screen.queryByTestId("progress-loading")).not.toBeInTheDocument(),
  );
  expect(screen.queryByTestId("playground-progress-summary")).not.toBeInTheDocument();
});

test("test_panel_shows_error_alert_when_request_fails", async () => {
  vi.spyOn(api, "apiGet").mockRejectedValue(
    new Error("progress service down"),
  );
  renderWithQuery(<PlaygroundProgressPanel />);

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("progress service down");
});

test("test_panel_shows_loading_state_while_pending", () => {
  vi.spyOn(api, "apiGet").mockImplementation(
    () => new Promise<PlaygroundProgress>(() => {}),
  );
  renderWithQuery(<PlaygroundProgressPanel />);

  expect(screen.getByTestId("progress-loading")).toHaveTextContent(
    "Loading progress…",
  );
});
