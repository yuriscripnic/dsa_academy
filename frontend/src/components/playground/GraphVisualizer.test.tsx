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
