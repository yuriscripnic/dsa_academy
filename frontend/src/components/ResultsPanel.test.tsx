import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { ResultsPanel } from "./ResultsPanel";

test("hidden cases render no expected or actual values", () => {
  render(
    <ResultsPanel
      status="failed"
      mistakeType="implementation"
      onClassify={() => {}}
      summary={{ total: 2, passed: 1, failed: 1, duration_ms: 3 }}
      cases={[
        {
          name: "visible",
          visible: true,
          passed: true,
          duration_ms: 1,
          expected: [0, 1],
          actual: [0, 1],
          error_type: null,
          error_message: null,
          traceback: 'File "solution.py", line 2\nValueError: visible boom',
        },
        {
          name: "hidden",
          visible: false,
          passed: false,
          duration_ms: 1,
          expected: null,
          actual: null,
          error_type: null,
          error_message: null,
          traceback: 'File "solution.py", line 2\nValueError: secret hidden traceback',
        },
      ]}
    />,
  );
  expect(screen.getByTestId("case-visible")).toHaveTextContent("Expected");
  expect(screen.getByTestId("case-visible")).toHaveTextContent(
    "ValueError: visible boom",
  );
  expect(screen.getByTestId("case-traceback-visible")).toBeInTheDocument();
  expect(screen.getByTestId("case-hidden")).not.toHaveTextContent("Expected");
  expect(screen.getByTestId("case-hidden")).not.toHaveTextContent("Actual");
  expect(screen.getByTestId("case-hidden")).not.toHaveTextContent(
    "secret hidden traceback",
  );
  expect(
    screen.queryByTestId("case-traceback-hidden"),
  ).not.toBeInTheDocument();
});

test("offers a debrief when a handler is provided", () => {
  const onDebrief = vi.fn();
  render(
    <ResultsPanel
      status="failed"
      mistakeType={null}
      onClassify={() => {}}
      onDebrief={onDebrief}
      summary={{ total: 1, passed: 0, failed: 1, duration_ms: 1 }}
      cases={[]}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: /debrief with mentor/i }),
  );
  expect(onDebrief).toHaveBeenCalled();
});

test("hides the mistake picker when no classify handler is provided", () => {
  render(
    <ResultsPanel
      status="failed"
      mistakeType={null}
      summary={{ total: 0, passed: 0, failed: 0, duration_ms: 0 }}
      cases={[]}
    />,
  );
  expect(screen.queryByText(/classify the mistake/i)).not.toBeInTheDocument();
});

test("renders a runner error message", () => {
  render(
    <ResultsPanel
      status="error"
      mistakeType={null}
      onClassify={() => {}}
      error={{
        type: "ModuleNotFoundError",
        message: "No module named 'x'",
        traceback: 'File "solution.py", line 2',
      }}
      summary={{ total: 0, passed: 0, failed: 0, duration_ms: 1 }}
      cases={[]}
    />,
  );
  expect(screen.getByText("ModuleNotFoundError")).toBeInTheDocument();
  expect(screen.getByText("No module named 'x'")).toBeInTheDocument();
  expect(screen.getByTestId("error-traceback")).toHaveTextContent(
    'File "solution.py", line 2',
  );
});
