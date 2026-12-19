import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import type { PlaygroundGraph, TraceEvent } from "../../api/types";
import { GraphVisualizer } from "./GraphVisualizer";

const GRAPH: PlaygroundGraph = {
  nodes: ["A", "B", "C"],
  edges: [
    ["A", "B"],
    ["B", "C"],
  ],
};

function makeEvent(overrides: Partial<TraceEvent> = {}): TraceEvent {
  return {
    step: 1,
    type: "node_visited",
    ids: [],
    changes: {},
    state: {},
    explanation: "",
    ...overrides,
  };
}

test("test_marks_node_statuses_from_state", () => {
  render(
    <GraphVisualizer
      graph={GRAPH}
      event={makeEvent({
        state: { visited: ["A"], frontier: ["B"], current: "C" },
      })}
    />,
  );

  expect(screen.getByTestId("node-A")).toHaveAttribute(
    "data-status",
    "visited",
  );
  expect(screen.getByTestId("node-B")).toHaveAttribute(
    "data-status",
    "frontier",
  );
  expect(screen.getByTestId("node-C")).toHaveAttribute(
    "data-status",
    "current",
  );
});

test("test_highlights_examined_edge_and_handles_missing_state", () => {
  const { rerender } = render(
    <GraphVisualizer
      graph={GRAPH}
      event={makeEvent({
        type: "edge_examined",
        ids: ["A", "B"],
        state: {},
      })}
    />,
  );

  expect(screen.getByTestId("edge-A-B")).toHaveAttribute(
    "data-active",
    "true",
  );
  expect(screen.getByTestId("edge-B-C")).toHaveAttribute(
    "data-active",
    "false",
  );

  rerender(<GraphVisualizer graph={GRAPH} event={null} />);

  for (const id of ["A", "B", "C"]) {
    expect(screen.getByTestId(`node-${id}`)).toHaveAttribute(
      "data-status",
      "unvisited",
    );
  }
  expect(screen.getByTestId("edge-A-B")).toHaveAttribute(
    "data-active",
    "false",
  );
  expect(screen.getByTestId("edge-B-C")).toHaveAttribute(
    "data-active",
    "false",
  );
});

test("test_distinguishes_current_from_frontier_styling", () => {
  render(
    <GraphVisualizer
      graph={GRAPH}
      event={makeEvent({ state: { frontier: ["B"], current: "C" } })}
    />,
  );

  const currentCircle =
    screen.getByTestId("node-C").querySelector("circle");
  const frontierCircle =
    screen.getByTestId("node-B").querySelector("circle");
  expect(currentCircle).toHaveAttribute("r", "26");
  expect(currentCircle).toHaveAttribute("stroke-width", "3");
  expect(currentCircle).not.toHaveAttribute("stroke-dasharray");
  expect(currentCircle).not.toHaveAttribute("fill-opacity");
  expect(frontierCircle).toHaveAttribute("r", "22");
  expect(frontierCircle).toHaveAttribute("fill-opacity", "0.35");
  expect(frontierCircle).toHaveAttribute("stroke-dasharray");
});

test("test_state_precedence_current_then_frontier_then_visited", () => {
  render(
    <GraphVisualizer
      graph={GRAPH}
      event={makeEvent({
        state: {
          visited: ["A", "B", "C"],
          frontier: ["A", "B"],
          current: "A",
        },
      })}
    />,
  );

  expect(screen.getByTestId("node-A")).toHaveAttribute(
    "data-status",
    "current",
  );
  expect(screen.getByTestId("node-B")).toHaveAttribute(
    "data-status",
    "frontier",
  );
  expect(screen.getByTestId("node-C")).toHaveAttribute(
    "data-status",
    "visited",
  );
});
