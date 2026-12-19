import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";

import type { TraceEvent } from "../../api/types";
import { StackVisualizer } from "./StackVisualizer";

function makeEvent(state: Record<string, unknown>): TraceEvent {
  return {
    step: 1,
    type: "stack_push",
    ids: [],
    changes: {},
    state,
    explanation: "",
  };
}

test("renders stack top-first with top and current markers", () => {
  render(
    <StackVisualizer
      event={makeEvent({ stack: ["(", "["], current: "[", popped: null })}
    />,
  );

  const superset = screen.getByRole("list", { name: "Stack contents" });
  const entries = within(superset).getAllByRole("listitem");
  expect(entries.map((entry) => entry.getAttribute("data-testid"))).toEqual([
    "stack-item-1",
    "stack-item-0",
  ]);

  const top = screen.getByTestId("stack-item-1");
  expect(top).toHaveTextContent("[");
  expect(top).toHaveAttribute("data-top", "true");
  expect(top).toHaveAttribute("data-current", "true");

  const bottom = screen.getByTestId("stack-item-0");
  expect(bottom).toHaveTextContent("(");
  expect(bottom).toHaveAttribute("data-top", "false");
  expect(bottom).toHaveAttribute("data-current", "false");
  expect(screen.queryByTestId("stack-popped")).not.toBeInTheDocument();
  expect(screen.queryByTestId("stack-empty")).not.toBeInTheDocument();
});

test("shows the popped item and tolerates an empty stack", () => {
  render(<StackVisualizer event={makeEvent({ stack: [], popped: "(" })} />);

  expect(screen.getByTestId("stack-popped")).toHaveTextContent("(");
  expect(screen.queryByTestId("stack-empty")).not.toBeInTheDocument();
  expect(screen.queryAllByTestId(/^stack-item-/)).toHaveLength(0);
});

test("explains missing stack state including null event", () => {
  const { rerender } = render(<StackVisualizer event={makeEvent({})} />);
  expect(screen.getByTestId("stack-empty")).toHaveTextContent(
    "No stack state recorded. Emit state.stack snapshots with emit_event.",
  );

  rerender(<StackVisualizer event={null} />);
  expect(screen.getByTestId("stack-empty")).toBeInTheDocument();
});

test("tolerates malformed stack state and entries", () => {
  const { rerender } = render(
    <StackVisualizer event={makeEvent({ stack: 42 })} />,
  );
  expect(screen.getByTestId("stack-empty")).toBeInTheDocument();

  rerender(<StackVisualizer event={makeEvent({ stack: [{ x: 1 }, null] })} />);
  expect(screen.getByTestId("stack-empty")).toBeInTheDocument();

  rerender(
    <StackVisualizer event={makeEvent({ stack: [1, { x: 1 }, true] })} />,
  );
  expect(screen.getByTestId("stack-item-0")).toHaveTextContent("1");
  expect(screen.getByTestId("stack-item-1")).toHaveTextContent("true");
  expect(screen.queryByTestId("stack-item-2")).not.toBeInTheDocument();
});

test("presents an accessible legend", () => {
  render(<StackVisualizer event={makeEvent({ stack: ["a"] })} />);

  expect(screen.getByTestId("stack-legend")).toHaveTextContent("Top");
  expect(screen.getByTestId("stack-legend")).toHaveTextContent("Current");
});
