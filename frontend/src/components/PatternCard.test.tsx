import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import type { PatternSummary } from "../api/types";
import { PatternCard } from "./PatternCard";

const pattern: PatternSummary = {
  slug: "sliding-window",
  title: "Sliding Window",
  description: "Contiguous ranges",
  notes: ["one", "two", "three", "four"],
  recognition_signals: [],
  use_when: [],
  avoid_when: [],
  typical_complexity: "O(n)",
  common_mistakes: [],
  order: 3,
  total_problems: 0,
  mastered: 0,
  solved_with_hints: 0,
  in_progress: 0,
  average_hint_level: 0,
};

test("renders at most three pattern notes", () => {
  render(<PatternCard pattern={pattern} />);
  expect(screen.getByText("one")).toBeInTheDocument();
  expect(screen.getByText("three")).toBeInTheDocument();
  expect(screen.queryByText("four")).not.toBeInTheDocument();
});
