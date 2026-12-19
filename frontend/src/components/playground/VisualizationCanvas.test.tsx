import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import type {
  PlaygroundStageDetail,
  PlaygroundVisualization,
  TraceEvent,
} from "../../api/types";
import { VisualizationCanvas } from "./VisualizationCanvas";

function makeStage(visualization: string): PlaygroundStageDetail {
  return { visualization } as unknown as PlaygroundStageDetail;
}

function makeEvent(
  explanation: string,
  state: Record<string, unknown> = {},
): TraceEvent {
  return {
    step: 1,
    type: "node_visited",
    ids: [],
    changes: {},
    state,
    explanation,
  };
}

test("dispatches graph payload to GraphVisualizer", () => {
  const payload: PlaygroundVisualization = {
    type: "graph",
    graph: { nodes: ["A", "B"], edges: [["A", "B"]] },
    tree: null,
    items: null,
  };
  render(
    <VisualizationCanvas
      stage={makeStage("graph")}
      payload={payload}
      event={null}
    />,
  );

  expect(screen.getByTestId("node-A")).toBeInTheDocument();
  expect(screen.getByTestId("node-B")).toBeInTheDocument();
});

test("dispatches list payload to ListVisualizer", () => {
  const payload: PlaygroundVisualization = {
    type: "list",
    graph: null,
    tree: null,
    items: [{ id: "d1", label: "red fox" }],
  };
  render(
    <VisualizationCanvas
      stage={makeStage("list")}
      payload={payload}
      event={makeEvent("Check d1")}
    />,
  );

  expect(screen.getByTestId("item-d1")).toBeInTheDocument();
  expect(screen.getByTestId("item-d1")).toHaveTextContent("red fox");
});

test("visualization_fallback_for_unknown_type", () => {
  render(
    <VisualizationCanvas
      stage={makeStage("spreadsheet")}
      payload={null}
      event={makeEvent("Examined edge A-B")}
    />,
  );

  expect(screen.getByTestId("visualization-fallback")).toHaveTextContent(
    "No visualization for this step. Examined edge A-B",
  );
});

test("dispatches stack stage to StackVisualizer", () => {
  render(
    <VisualizationCanvas
      stage={makeStage("stack")}
      payload={null}
      event={makeEvent("Push [", { stack: ["(", "["], current: "[" })}
    />,
  );

  expect(screen.getByTestId("stack-item-1")).toHaveTextContent("[");
  expect(screen.getByTestId("stack-item-1")).toHaveAttribute(
    "data-current",
    "true",
  );
  expect(screen.queryByTestId("visualization-fallback")).not.toBeInTheDocument();
});

test("dispatches queue stage to QueueVisualizer", () => {
  render(
    <VisualizationCanvas
      stage={makeStage("queue")}
      payload={null}
      event={makeEvent("Examine front", { queue: ["a", "b"], current: "a" })}
    />,
  );

  expect(screen.getByTestId("queue-item-0")).toHaveTextContent("a");
  expect(screen.getByTestId("queue-item-0")).toHaveAttribute("data-front", "true");
  expect(screen.queryByTestId("visualization-fallback")).not.toBeInTheDocument();
});

test("dispatches dp_table stage to DpTableVisualizer", () => {
  render(
    <VisualizationCanvas
      stage={makeStage("dp_table")}
      payload={null}
      event={makeEvent("Fill cell", {
        table: [
          [0, 1],
          [1, 2],
        ],
        current: [1, 1],
        deps: [[0, 1]],
      })}
    />,
  );

  expect(
    screen.getByRole("table", { name: "Dynamic programming table" }),
  ).toBeInTheDocument();
  expect(screen.getByTestId("dp-cell-1-1")).toHaveTextContent("2");
  expect(screen.getByTestId("dp-cell-1-1")).toHaveAttribute(
    "data-status",
    "current",
  );
  expect(screen.queryByTestId("visualization-fallback")).not.toBeInTheDocument();
});

test("renders stack and queue empty states through the canvas", () => {
  const { container, rerender } = render(
    <VisualizationCanvas
      stage={makeStage("stack")}
      payload={null}
      event={makeEvent("Idle")}
    />,
  );
  expect(screen.getByTestId("stack-empty")).toBeInTheDocument();

  rerender(
    <VisualizationCanvas
      stage={makeStage("queue")}
      payload={null}
      event={makeEvent("Idle")}
    />,
  );
  expect(screen.getByTestId("queue-empty")).toBeInTheDocument();
  expect(container.querySelector("[data-testid='visualization-fallback']")).toBeNull();
});

test("fallback when graph payload missing", () => {
  render(
    <VisualizationCanvas
      stage={makeStage("graph")}
      payload={null}
      event={makeEvent("Start at A")}
    />,
  );

  expect(screen.getByTestId("visualization-fallback")).toHaveTextContent(
    "No visualization for this step. Start at A",
  );
});

test("dispatches backtracking stage to BacktrackingVisualizer", () => {
  const payload: PlaygroundVisualization = {
    type: "tree",
    graph: null,
    tree: {
      nodes: [
        ["n1", "root"],
        ["n2", "a"],
      ],
      edges: [["n1", "n2", "a"]],
    },
    items: null,
  };
  render(
    <VisualizationCanvas
      stage={makeStage("backtracking")}
      payload={payload}
      event={makeEvent("Choose a", { path: ["n1", "n2"] })}
    />,
  );

  expect(screen.getByTestId("bt-node-n1")).toBeInTheDocument();
  expect(screen.getByTestId("bt-node-n2")).toHaveAttribute(
    "data-in-path",
    "true",
  );
  expect(screen.queryByTestId("visualization-fallback")).not.toBeInTheDocument();
});

test("fallback when backtracking tree payload missing", () => {
  render(
    <VisualizationCanvas
      stage={makeStage("backtracking")}
      payload={null}
      event={makeEvent("Explore branch")}
    />,
  );

  expect(screen.getByTestId("visualization-fallback")).toHaveTextContent(
    "No visualization for this step. Explore branch",
  );
});
