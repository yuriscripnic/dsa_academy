import { screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import * as api from "../api/client";
import { renderWithQuery } from "../test/utils";
import { Dashboard } from "./Dashboard";

test("renders level, streak, and pattern cards", async () => {
  vi.spyOn(api, "apiGet").mockImplementation(async (path: string) => {
    if (path === "/api/dashboard") {
      return {
        profile: {
          total_xp: 250,
          level: 2,
          xp_into_level: 0,
          xp_for_next: 750,
          current_streak: 3,
          longest_streak: 5,
          solved_count: 2,
          mastered_count: 1,
        },
        patterns: [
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
            total_problems: 8,
            mastered: 1,
            solved_with_hints: 0,
            in_progress: 1,
            average_hint_level: 0.5,
          },
        ],
        recent_attempts: [],
        continue_problem: null,
        weakest_pattern: null,
      };
    }
    throw new Error(`unexpected path ${path}`);
  });
  renderWithQuery(<Dashboard />);
  expect(await screen.findByText("Level 2")).toBeInTheDocument();
  expect(screen.getByText("3-day streak")).toBeInTheDocument();
  expect(screen.getByText("Arrays & Hash Maps")).toBeInTheDocument();
});
