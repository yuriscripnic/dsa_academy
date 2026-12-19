import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import type { PlaygroundTree, TraceEvent } from "../../api/types";
import { TreeVisualizer } from "./TreeVisualizer";

const TREE: PlaygroundTree = {
  nodes: [
    ["t", "*"],
    ["t0", "c"],
    ["t1", "a"],
  ],
  edges: [
    ["t", "t0", "c"],
    ["t0", "t1", "a"],
  ],
};

function makeEvent(overrides: Partial<TraceEvent> = {}): TraceEvent {
  return {
    step: 1,
    type: "prefix_step",
    ids: [],
    changes: {},
    state: {},
    explanation: "",
    ...overrides,
  };
}

test("renders trie nodes, edges, and labels", () => {
  render(<TreeVisualizer tree={TREE} event={null} />);

  expect(screen.getByTestId("node-t")).toHaveAttribute(
    "data-status",
    "unvisited",
  );
  expect(screen.getByTestId("node-t0")).toHaveAttribute(
    "data-status",
    "unvisited",
  );
  expect(screen.getByTestId("node-t1")).toHaveAttribute(
    "data-status",
    "unvisited",
  );
  expect(screen.getByTestId("edge-t-t0")).toBeInTheDocument();
  expect(screen.getByTestId("edge-t-t0")).toHaveTextContent("c");
  expect(screen.getByTestId("edge-t0-t1")).toBeInTheDocument();
  expect(screen.getByTestId("edge-t0-t1")).toHaveTextContent("a");
});

test("marks matched nodes visited and current", () => {
  const { rerender } = render(
    <TreeVisualizer
      tree={TREE}
      event={makeEvent({ state: { matches: ["t1"], current: "t1" } })}
    />,
  );

  expect(screen.getByTestId("node-t1")).toHaveAttribute(
    "data-status",
    "current",
  );
  expect(screen.getByTestId("node-t0")).toHaveAttribute(
    "data-status",
    "unvisited",
  );

  rerender(
    <TreeVisualizer
      tree={TREE}
      event={makeEvent({ state: { matches: ["t0"], current: "t1" } })}
    />,
  );

  expect(screen.getByTestId("node-t0")).toHaveAttribute(
    "data-status",
    "visited",
  );
  expect(screen.getByTestId("node-t1")).toHaveAttribute(
    "data-status",
    "current",
  );
});

test("tolerates empty tree", () => {
  render(<TreeVisualizer tree={{ nodes: [], edges: [] }} event={null} />);

  expect(screen.queryAllByTestId(/^node-/)).toHaveLength(0);
  expect(screen.queryAllByTestId(/^edge-/)).toHaveLength(0);
});

test("tolerates malformed tree data", () => {
  render(
    <TreeVisualizer
      tree={
        {
          nodes: [["t", "root"], null, ["bad"], ["t", "dup"]],
          edges: [["t"], ["t", "missing", "x"], ["t", "t", "loop"]],
        } as unknown as PlaygroundTree
      }
      event={null}
    />,
  );

  expect(screen.getByTestId("node-t")).toHaveAttribute(
    "data-status",
    "unvisited",
  );
  expect(screen.queryByTestId("edge-t-missing")).not.toBeInTheDocument();
});
