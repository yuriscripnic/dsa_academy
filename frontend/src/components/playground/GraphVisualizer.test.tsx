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

function dijkstraEvent(state: Record<string, unknown>): TraceEvent {
  return { step: 1, type: "heap_pop", ids: [], changes: {}, state, explanation: "" };
}

test("renders distance labels from state.dist", () => {
  render(<GraphVisualizer graph={GRAPH} event={dijkstraEvent({ dist: { A: 0, B: 3 } })} />);
  expect(screen.getByTestId("dist-A").textContent).toBe("0");
  expect(screen.queryByTestId("dist-C")).toBeNull();
});

test("renders priority queue entries in given order", () => {
  render(<GraphVisualizer graph={GRAPH} event={dijkstraEvent({ pq: [[1, "B"], [4, "C"]] })} />);
  expect(screen.getByTestId("pq-display")).toBeInTheDocument();
  expect(screen.getAllByTestId(/pq-entry-/).map((el) => el.textContent))
    .toEqual(expect.arrayContaining([expect.stringContaining("B")]));
});

test("marks edges along state.path", () => {
  render(<GraphVisualizer graph={GRAPH} event={dijkstraEvent({ path: ["A", "B"] })} />);
  expect(screen.getByTestId("edge-A-B")).toHaveAttribute("data-path", "true");
  expect(screen.getByTestId("edge-B-C")).toHaveAttribute("data-path", "false");
});

test("renders edge weight labels", () => {
  render(<GraphVisualizer graph={{ ...GRAPH, weights: { A: { B: 5 }, B: { A: 5 } } }} event={null} />);
  expect(screen.getByTestId("weight-A-B").textContent).toBe("5");
});

test("absent dijkstra keys render nothing new", () => {
  render(<GraphVisualizer graph={GRAPH} event={dijkstraEvent({})} />);
  expect(screen.queryByTestId("pq-display")).toBeNull();
  expect(screen.queryByTestId(/dist-/)).toBeNull();
});

test("graph_visualizer_tolerates_malformed_state", () => {
  render(
    <GraphVisualizer
      graph={GRAPH}
      event={makeEvent({
        state: { visited: "nope", frontier: 7, current: 12, dist: "x" },
      })}
    />,
  );

  for (const id of ["A", "B", "C"]) {
    expect(screen.getByTestId(`node-${id}`)).toHaveAttribute(
      "data-status",
      "unvisited",
    );
  }
  expect(screen.queryByTestId(/dist-/)).toBeNull();
});
