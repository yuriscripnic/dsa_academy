import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import type { TraceEvent } from "../../api/types";
import { DpTableVisualizer } from "./DpTableVisualizer";

function makeEvent(state: Record<string, unknown>): TraceEvent {
  return {
    step: 1,
    type: "dp_cell",
    ids: [],
    changes: {},
    state,
    explanation: "",
  };
}

test("renders the table with current and dependency highlights", () => {
  render(
    <DpTableVisualizer
      event={makeEvent({
        table: [
          [0, 1],
          [1, 2],
        ],
        current: [1, 1],
        deps: [
          [0, 1],
          [1, 0],
        ],
      })}
    />,
  );

  expect(
    screen.getByRole("table", { name: "Dynamic programming table" }),
  ).toBeInTheDocument();
  expect(screen.getByTestId("dp-cell-0-0")).toHaveTextContent("0");
  expect(screen.getByTestId("dp-cell-0-0")).not.toHaveAttribute("data-status");

  const current = screen.getByTestId("dp-cell-1-1");
  expect(current).toHaveTextContent("2");
  expect(current).toHaveAttribute("data-status", "current");

  expect(screen.getByTestId("dp-cell-0-1")).toHaveTextContent("1");
  expect(screen.getByTestId("dp-cell-0-1")).toHaveAttribute(
    "data-status",
    "dep",
  );
  expect(screen.getByTestId("dp-cell-1-0")).toHaveTextContent("1");
  expect(screen.getByTestId("dp-cell-1-0")).toHaveAttribute(
    "data-status",
    "dep",
  );
});

test("renders cells without status attributes when current and deps are absent", () => {
  render(<DpTableVisualizer event={makeEvent({ table: [[5, 8]] })} />);

  expect(screen.getByTestId("dp-cell-0-0")).toHaveTextContent("5");
  expect(screen.getByTestId("dp-cell-0-1")).toHaveTextContent("8");
  expect(screen.getByTestId("dp-cell-0-0")).not.toHaveAttribute("data-status");
  expect(screen.getByTestId("dp-cell-0-1")).not.toHaveAttribute("data-status");
});

test("explains missing DP table state including null event", () => {
  const { rerender } = render(<DpTableVisualizer event={makeEvent({})} />);
  expect(screen.getByTestId("dp-empty")).toHaveTextContent(
    "No DP table state recorded. Emit state.table snapshots with emit_event.",
  );

  rerender(<DpTableVisualizer event={null} />);
  expect(screen.getByTestId("dp-empty")).toBeInTheDocument();
});

test("tolerates malformed and empty table states", () => {
  const { rerender } = render(
    <DpTableVisualizer event={makeEvent({ table: "x" })} />,
  );
  expect(screen.getByTestId("dp-empty")).toBeInTheDocument();

  rerender(<DpTableVisualizer event={makeEvent({ table: 42 })} />);
  expect(screen.getByTestId("dp-empty")).toBeInTheDocument();

  rerender(<DpTableVisualizer event={makeEvent({ table: [] })} />);
  expect(screen.getByTestId("dp-empty")).toBeInTheDocument();

  rerender(<DpTableVisualizer event={makeEvent({ table: [[]] })} />);
  expect(screen.getByTestId("dp-empty")).toBeInTheDocument();

  rerender(
    <DpTableVisualizer event={makeEvent({ table: [[1, 2], "bad"] })} />,
  );
  expect(screen.getByTestId("dp-empty")).toBeInTheDocument();
});

test("renders ragged rows and coerces cells to strings", () => {
  render(
    <DpTableVisualizer event={makeEvent({ table: [[1, "a"], [true]] })} />,
  );

  expect(screen.getByTestId("dp-cell-0-0")).toHaveTextContent("1");
  expect(screen.getByTestId("dp-cell-0-1")).toHaveTextContent("a");
  expect(screen.getByTestId("dp-cell-1-0")).toHaveTextContent("true");
  expect(screen.queryByTestId("dp-cell-1-1")).not.toBeInTheDocument();
});

test("ignores malformed or out-of-range current and dep references", () => {
  render(
    <DpTableVisualizer
      event={makeEvent({
        table: [
          [1, 2],
          [3, 4],
        ],
        current: "1,1",
        deps: [
          [9, 9],
          ["a", 0],
          [0, 0],
        ],
      })}
    />,
  );

  expect(screen.getByTestId("dp-cell-0-0")).toHaveAttribute(
    "data-status",
    "dep",
  );
  expect(screen.getByTestId("dp-cell-1-1")).not.toHaveAttribute("data-status");
  expect(screen.queryByTestId("dp-empty")).not.toBeInTheDocument();
});

test("current takes precedence over a dependency at the same cell", () => {
  render(
    <DpTableVisualizer
      event={makeEvent({
        table: [[1]],
        current: [0, 0],
        deps: [[0, 0]],
      })}
    />,
  );

  expect(screen.getByTestId("dp-cell-0-0")).toHaveAttribute(
    "data-status",
    "current",
  );
});

test("presents an accessible legend", () => {
  render(<DpTableVisualizer event={makeEvent({ table: [[1]] })} />);

  expect(screen.getByTestId("dp-legend")).toHaveTextContent("Current");
  expect(screen.getByTestId("dp-legend")).toHaveTextContent("Dependency");
});
