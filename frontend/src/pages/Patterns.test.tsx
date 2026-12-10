import { screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import * as api from "../api/client";
import { renderWithQuery } from "../test/utils";
import { Patterns } from "./Patterns";

test("renders branches and their problems", async () => {
  vi.spyOn(api, "apiGet").mockImplementation(async (path: string) => {
    if (path === "/api/patterns") {
      return [
        {
          slug: "arrays-hash-maps",
          title: "Arrays & Hash Maps",
          description: "Hash maps",
          notes: ["Scan once; store what you have already seen."],
          recognition_signals: [],
          use_when: [],
          avoid_when: [],
          typical_complexity: "O(n)",
          common_mistakes: [],
          order: 1,
          total_problems: 1,
          mastered: 0,
          solved_with_hints: 0,
          in_progress: 0,
          average_hint_level: 0,
        },
      ];
    }
    if (path === "/api/problems") {
      return [
        {
          slug: "pair-sum-indices",
          title: "Pair Sum Indices",
          pattern: "arrays-hash-maps",
          difficulty: "beginner",
          estimated_minutes: 20,
          mastery_state: "in_progress",
        },
      ];
    }
    throw new Error(`unexpected path ${path}`);
  });
  renderWithQuery(<Patterns />);
  expect(await screen.findByText("Arrays & Hash Maps")).toBeInTheDocument();
  expect(screen.getByText("Pair Sum Indices")).toBeInTheDocument();
});
