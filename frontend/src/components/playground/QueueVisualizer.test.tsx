import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";

import type { TraceEvent } from "../../api/types";
import { QueueVisualizer } from "./QueueVisualizer";

function makeEvent(state: Record<string, unknown>): TraceEvent {
  return {
    step: 1,
    type: "queue_enqueue",
    ids: [],
    changes: {},
    state,
    explanation: "",
  };
}

test("renders queue front-left with front and current markers", () => {
  render(
    <QueueVisualizer
      event={makeEvent({ queue: ["(", "["], current: "(", dequeued: null })}
    />,
  );

  const container = screen.getByRole("list", { name: "Queue contents" });
  const entries = within(container).getAllByRole("listitem");
  expect(entries.map((entry) => entry.getAttribute("data-testid"))).toEqual([
    "queue-item-0",
    "queue-item-1",
  ]);

  const front = screen.getByTestId("queue-item-0");
  expect(front).toHaveTextContent("(");
  expect(front).toHaveAttribute("data-front", "true");
  expect(front).toHaveAttribute("data-current", "true");

  const back = screen.getByTestId("queue-item-1");
  expect(back).toHaveTextContent("[");
  expect(back).toHaveAttribute("data-front", "false");
  expect(back).toHaveAttribute("data-current", "false");
  expect(screen.queryByTestId("queue-dequeued")).not.toBeInTheDocument();
  expect(screen.queryByTestId("queue-empty")).not.toBeInTheDocument();
});

test("shows the dequeued item and tolerates an empty queue", () => {
  render(
    <QueueVisualizer event={makeEvent({ queue: [], dequeued: "(" })} />,
  );

  expect(screen.getByTestId("queue-dequeued")).toHaveTextContent("(");
  expect(screen.queryByTestId("queue-empty")).not.toBeInTheDocument();
  expect(screen.queryAllByTestId(/^queue-item-/)).toHaveLength(0);
});

test("explains missing queue state including null event", () => {
  const { rerender } = render(<QueueVisualizer event={makeEvent({})} />);
  expect(screen.getByTestId("queue-empty")).toHaveTextContent(
    "No queue state recorded. Emit state.queue snapshots with emit_event.",
  );

  rerender(<QueueVisualizer event={null} />);
  expect(screen.getByTestId("queue-empty")).toBeInTheDocument();
});

test("tolerates malformed queue state and entries", () => {
  const { rerender } = render(
    <QueueVisualizer event={makeEvent({ queue: "x" })} />,
  );
  expect(screen.getByTestId("queue-empty")).toBeInTheDocument();

  rerender(
    <QueueVisualizer event={makeEvent({ queue: [null, { x: 1 }] })} />,
  );
  expect(screen.getByTestId("queue-empty")).toBeInTheDocument();

  rerender(
    <QueueVisualizer event={makeEvent({ queue: [7, { x: 1 }, false] })} />,
  );
  expect(screen.getByTestId("queue-item-0")).toHaveTextContent("7");
  expect(screen.getByTestId("queue-item-1")).toHaveTextContent("false");
  expect(screen.queryByTestId("queue-item-2")).not.toBeInTheDocument();
});

test("presents an accessible legend", () => {
  render(<QueueVisualizer event={makeEvent({ queue: ["a"] })} />);

  expect(screen.getByTestId("queue-legend")).toHaveTextContent("Front");
  expect(screen.getByTestId("queue-legend")).toHaveTextContent("Current");
});
