import { render, screen } from "@testing-library/react";

import { ProblemStatement } from "./ProblemStatement";

test("renders the statement and visible examples", () => {
  render(
    <ProblemStatement
      statement="Find a pair."
      meta={{
        title: "Pair Sum",
        difficulty: "beginner",
        estimated_minutes: 20,
        function_name: "pair_sum_indices",
      }}
      examples={[{ args: [[1, 2], 3], expected: [0, 1] }]}
    />,
  );
  expect(screen.getByText("Find a pair.")).toBeInTheDocument();
  expect(screen.getByText("Example 1")).toBeInTheDocument();
});
