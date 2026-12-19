import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import type { PlaygroundTree, TraceEvent } from "../../api/types";
import { BacktrackingVisualizer } from "./BacktrackingVisualizer";

const TREE: PlaygroundTree = {
  nodes: [
    ["n1", "root"],
    ["n2", "a"],
    ["n3", "b"],
  ],
  edges: [
    ["n1", "n2", "a"],
    ["n1", "n3", "b"],
  ],
};

function makeEvent(state: Record<string, unknown>): TraceEvent {
  return {
    step: 1,
    type: "decide",
    ids: [],
    changes: {},
    state,
    explanation: "",
  };
}

test("renders the decision tree with path and pruned highlights", () => {
  render(
    <BacktrackingVisualizer
      tree={TREE}
      event={makeEvent({
        path: ["n1", "n2"],
        pruned: ["n3"],
        solutions: ["[a]"],
      })}
    />,
  );

  expect(screen.getByTestId("bt-node-n1")).toBeInTheDocument();
  expect(screen.getByTestId("bt-node-n2")).toBeInTheDocument();
  expect(screen.getByTestId("bt-node-n3")).toBeInTheDocument();

  expect(screen.getByTestId("bt-node-n2")).toHaveAttribute(
    "data-in-path",
    "true",
  );
  expect(screen.getByTestId("bt-node-n3")).toHaveAttribute(
    "data-status",
    "pruned",
  );
  expect(screen.getByTestId("bt-node-n1")).toHaveAttribute(
    "data-in-path",
    "true",
  );
  expect(screen.getByTestId("bt-edge-n1-n2")).toHaveAttribute(
    "data-in-path",
    "true",
  );
  expect(screen.getByTestId("bt-edge-n1-n3")).toHaveAttribute(
    "data-in-path",
    "false",
  );
  expect(screen.getByTestId("bt-solutions")).toHaveTextContent("[a]");
});

test("renders unvisited nodes and no solutions line without an event", () => {
  render(<BacktrackingVisualizer tree={TREE} event={null} />);

  for (const id of ["n1", "n2", "n3"]) {
    expect(screen.getByTestId(`bt-node-${id}`)).toHaveAttribute(
      "data-status",
      "unvisited",
    );
    expect(screen.getByTestId(`bt-node-${id}`)).toHaveAttribute(
      "data-in-path",
      "false",
    );
  }
  expect(screen.queryByTestId("bt-solutions")).not.toBeInTheDocument();
  expect(screen.getByTestId("bt-edge-n1-n2")).toHaveAttribute(
    "data-in-path",
    "false",
  );
});

test("joins multiple solutions and shows edge labels", () => {
  render(
    <BacktrackingVisualizer
      tree={TREE}
      event={makeEvent({ solutions: ["[a]", "[a, b]"] })}
    />,
  );

  expect(screen.getByTestId("bt-solutions")).toHaveTextContent("[a], [a, b]");
  expect(screen.getByTestId("bt-edge-n1-n2")).toHaveTextContent("a");
  expect(screen.getByTestId("bt-edge-n1-n3")).toHaveTextContent("b");
});

test("renders the empty message for an empty tree", () => {
  render(
    <BacktrackingVisualizer
      tree={{ nodes: [], edges: [] }}
      event={makeEvent({ path: ["n1"], solutions: ["[a]"] })}
    />,
  );

  expect(screen.getByTestId("bt-empty")).toHaveTextContent(
    "No decision tree recorded. Emit tree_nodes and tree_edges snapshots with emit_event.",
  );
  expect(screen.queryByTestId("bt-solutions")).not.toBeInTheDocument();
});

test("tolerates malformed state and tree entries", () => {
  const { rerender } = render(
    <BacktrackingVisualizer
      tree={
        {
          nodes: [["n1", "root"], null, ["n2"], ["n1", "dup"], ["n3", "b"]],
          edges: [["n1", "n2", "a"], ["n1"], ["n1", "missing"], ["n1", "n3", 7]],
        } as unknown as PlaygroundTree
      }
      event={makeEvent({
        path: "n1",
        pruned: [1, "n3"],
        solutions: "nope",
      })}
    />,
  );

  expect(screen.getByTestId("bt-node-n1")).toHaveAttribute(
    "data-in-path",
    "false",
  );
  expect(screen.getByTestId("bt-node-n3")).toHaveAttribute(
    "data-status",
    "pruned",
  );
  expect(screen.queryByTestId("bt-solutions")).not.toBeInTheDocument();
  expect(screen.queryByTestId("bt-edge-n1-missing")).not.toBeInTheDocument();

  rerender(
    <BacktrackingVisualizer
      tree={null as unknown as PlaygroundTree}
      event={null}
    />,
  );
  expect(screen.getByTestId("bt-empty")).toBeInTheDocument();
});

test("presents an accessible name and legend", () => {
  render(<BacktrackingVisualizer tree={TREE} event={null} />);

  expect(
    screen.getByRole("img", { name: "Backtracking decision tree" }),
  ).toBeInTheDocument();
  const legend = screen.getByTestId("bt-legend");
  expect(legend).toHaveTextContent("Path");
  expect(legend).toHaveTextContent("Pruned");
});
