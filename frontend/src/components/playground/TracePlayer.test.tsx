import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import type { TraceEvent } from "../../api/types";
import { TracePlayer } from "./TracePlayer";

const EVENTS: TraceEvent[] = [
  {
    step: 1,
    type: "enqueue",
    ids: ["A"],
    changes: {},
    state: { frontier: ["A"], current: null, visited: [] },
    explanation: "Start at A",
  },
  {
    step: 2,
    type: "node_visited",
    ids: ["A"],
    changes: {},
    state: { visited: ["A"], frontier: [], current: "A" },
    explanation: "Visited A",
  },
  {
    step: 3,
    type: "complete",
    ids: ["A"],
    changes: {},
    state: { visited: ["A"], frontier: [], current: null },
    explanation: "Done",
  },
];

function renderAt(event: TraceEvent | null) {
  return (
    <div data-testid="render-at">
      {event ? `rendered step ${event.step}` : "none"}
    </div>
  );
}

function renderPlayer() {
  return render(
    <TracePlayer events={EVENTS} truncated={false} eventLimit={500} renderAt={renderAt} />,
  );
}

afterEach(() => {
  vi.useRealTimers();
});

test("test_step_controls_and_explanation", () => {
  renderPlayer();
  expect(screen.getByText("Step 1 / 3")).toBeInTheDocument();
  expect(screen.getByText("Start at A")).toBeInTheDocument();
  expect(screen.getByTestId("render-at")).toHaveTextContent(
    "rendered step 1",
  );

  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(screen.getByText("Step 2 / 3")).toBeInTheDocument();
  expect(screen.getByText("Visited A")).toBeInTheDocument();
  expect(screen.getByTestId("render-at")).toHaveTextContent(
    "rendered step 2",
  );

  fireEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(screen.getByText("Step 1 / 3")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  expect(screen.getByText("Step 1 / 3")).toBeInTheDocument();
});

test("test_play_advances_and_stops_at_end", () => {
  vi.useFakeTimers();
  renderPlayer();
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  act(() => {
    vi.advanceTimersByTime(1600);
  });
  expect(screen.getByText("Step 3 / 3")).toBeInTheDocument();

  act(() => {
    vi.advanceTimersByTime(4000);
  });
  expect(screen.getByText("Step 3 / 3")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
});

test("test_speed_changes_interval", () => {
  vi.useFakeTimers();
  renderPlayer();
  fireEvent.change(screen.getByLabelText("Playback speed"), {
    target: { value: "2" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  act(() => {
    vi.advanceTimersByTime(400);
  });
  expect(screen.getByText("Step 2 / 3")).toBeInTheDocument();
});

test("test_timeline_click_selects_step", () => {
  renderPlayer();
  fireEvent.click(screen.getByTestId("timeline-step-2"));
  expect(screen.getByText("Step 2 / 3")).toBeInTheDocument();
  expect(screen.getByText("Visited A")).toBeInTheDocument();
});

test("test_truncated_and_empty_messages", () => {
  const { unmount } = render(
    <TracePlayer events={[]} truncated={false} eventLimit={5} renderAt={renderAt} />,
  );
  expect(
    screen.getByText(
      "No trace events were recorded. Call emit_event(...) in your implementation to record steps.",
    ),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Step \d+ \/ \d+/)).not.toBeInTheDocument();
  unmount();

  render(
    <TracePlayer events={EVENTS} truncated={true} eventLimit={5} renderAt={renderAt} />,
  );
  expect(screen.getByText("Trace truncated at 5 events.")).toBeInTheDocument();
});
