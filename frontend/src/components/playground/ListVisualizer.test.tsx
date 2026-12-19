import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import type { PlaygroundListItem, TraceEvent } from "../../api/types";
import { ListVisualizer } from "./ListVisualizer";

const ITEMS: PlaygroundListItem[] = [
  { id: "d1", label: "red fox" },
  { id: "d2", label: "red car" },
];

function makeEvent(overrides: Partial<TraceEvent> = {}): TraceEvent {
  return {
    step: 1,
    type: "list_step",
    ids: [],
    changes: {},
    state: {},
    explanation: "",
    ...overrides,
  };
}

test("renders items with labels and statuses", () => {
  render(
    <ListVisualizer
      items={ITEMS}
      event={makeEvent({ state: { current: "d1", index: 0 } })}
    />,
  );

  const first = screen.getByTestId("item-d1");
  expect(first).toHaveAttribute("data-status", "current");
  expect(first).toHaveTextContent("red fox");
  const second = screen.getByTestId("item-d2");
  expect(second).toHaveAttribute("data-status", "unvisited");
  expect(second).toHaveTextContent("red car");
  expect(screen.getByTestId("list-index")).toHaveTextContent("0");
});

test("marks matched items", () => {
  render(
    <ListVisualizer
      items={ITEMS}
      event={makeEvent({ state: { matches: ["d2"], index: 1 } })}
    />,
  );

  expect(screen.getByTestId("item-d1")).toHaveAttribute(
    "data-status",
    "unvisited",
  );
  expect(screen.getByTestId("item-d2")).toHaveAttribute(
    "data-status",
    "matched",
  );
  expect(screen.getByTestId("list-index")).toHaveTextContent("1");
});

test("tolerates visited state from M2", () => {
  render(
    <ListVisualizer
      items={ITEMS}
      event={makeEvent({ state: { visited: ["d1"] } })}
    />,
  );

  expect(screen.getByTestId("item-d1")).toHaveAttribute(
    "data-status",
    "matched",
  );
  expect(screen.getByTestId("item-d2")).toHaveAttribute(
    "data-status",
    "unvisited",
  );
  expect(screen.queryByTestId("list-index")).not.toBeInTheDocument();
});

test("renders nothing harmful for empty items or null event", () => {
  const { container, rerender } = render(
    <ListVisualizer items={[]} event={null} />,
  );
  expect(container.querySelectorAll("[data-testid^='item-']")).toHaveLength(0);
  expect(screen.queryByTestId("list-index")).not.toBeInTheDocument();

  rerender(<ListVisualizer items={ITEMS} event={null} />);
  expect(screen.getByTestId("item-d1")).toHaveAttribute(
    "data-status",
    "unvisited",
  );
  expect(screen.getByTestId("item-d2")).toHaveAttribute(
    "data-status",
    "unvisited",
  );
});
