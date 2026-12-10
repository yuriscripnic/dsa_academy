import { render, screen } from "@testing-library/react";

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
        },
      ]}
    />,
  );
  expect(screen.getByTestId("case-visible")).toHaveTextContent("Expected");
  expect(screen.getByTestId("case-hidden")).not.toHaveTextContent("Expected");
  expect(screen.getByTestId("case-hidden")).not.toHaveTextContent("Actual");
});
