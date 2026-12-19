import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import type { TraceEvent } from "../../api/types";
import { HeapVisualizer } from "./HeapVisualizer";

function makeEvent(state: Record<string, unknown>): TraceEvent {
  return {
    step: 1,
    type: "heap_push",
    ids: [],
    changes: {},
    state,
    explanation: "",
  };
}

test("renders heap array as tree and slots", () => {
  render(
    <HeapVisualizer
      event={makeEvent({ heap: [[-3, "backup"], [-1, "email"]] })}
    />,
  );

  expect(screen.getByTestId("heap-node-0")).toBeInTheDocument();
  expect(screen.getByTestId("heap-node-1")).toBeInTheDocument();
  expect(screen.getByTestId("heap-slot-0")).toHaveTextContent("backup");
  expect(screen.getByTestId("heap-slot-1")).toHaveTextContent("email");
});

test("highlights popped entry", () => {
  render(
    <HeapVisualizer
      event={makeEvent({ heap: [[-1, "email"]], popped: "email" })}
    />,
  );

  expect(screen.getByTestId("heap-node-0")).toHaveAttribute(
    "data-status",
    "current",
  );
  expect(screen.queryByTestId("heap-popped")).not.toBeInTheDocument();
});

test("explains missing heap state", () => {
  const { rerender } = render(<HeapVisualizer event={makeEvent({})} />);
  expect(screen.getByTestId("heap-empty")).toHaveTextContent(
    "No heap state recorded. Emit state.heap snapshots with emit_event.",
  );

  rerender(<HeapVisualizer event={null} />);
  expect(screen.getByTestId("heap-empty")).toBeInTheDocument();
});

test("tolerates scalar entries", () => {
  render(<HeapVisualizer event={makeEvent({ heap: [5, "task"] })} />);

  expect(screen.getByTestId("heap-slot-0")).toHaveTextContent("5");
  expect(screen.getByTestId("heap-slot-1")).toHaveTextContent("task");
});

test("renders empty heap area and popped item when heap is recorded empty", () => {
  render(<HeapVisualizer event={makeEvent({ heap: [], popped: "x" })} />);

  expect(screen.queryByTestId("heap-empty")).not.toBeInTheDocument();
  expect(screen.queryAllByTestId(/^heap-node-/)).toHaveLength(0);
  expect(screen.getByTestId("heap-popped")).toHaveAttribute(
    "data-status",
    "current",
  );
  expect(screen.getByTestId("heap-popped")).toHaveTextContent("x");
});

test("shows popped item that is no longer in the remaining heap", () => {
  render(
    <HeapVisualizer
      event={makeEvent({ heap: [["-1", "other"]], popped: "x" })}
    />,
  );

  expect(screen.getByTestId("heap-node-0")).toHaveAttribute(
    "data-status",
    "unvisited",
  );
  expect(screen.getByTestId("heap-popped")).toHaveAttribute(
    "data-status",
    "current",
  );
  expect(screen.getByTestId("heap-popped")).toHaveTextContent("x");
});
