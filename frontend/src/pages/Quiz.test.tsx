import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import * as api from "../api/client";
import { renderWithQuery } from "../test/utils";
import { Quiz } from "./Quiz";

test("reveals the option kinds and explanation after an answer", async () => {
  vi.spyOn(api, "apiGet").mockImplementation(async (path: string) => {
    if (path === "/api/patterns") {
      return [
        {
          slug: "sliding-window",
          title: "Sliding Window",
          description: "Contiguous ranges",
          notes: [],
          recognition_signals: [],
          use_when: [],
          avoid_when: [],
          typical_complexity: "O(n)",
          common_mistakes: [],
          order: 3,
          total_problems: 1,
          mastered: 0,
          solved_with_hints: 0,
          in_progress: 0,
          average_hint_level: 0,
        },
      ];
    }
    if (path === "/api/quiz") {
      return [
        {
          id: "window-at-most-k-distinct",
          pattern: "sliding-window",
          prompt: "Longest substring with at most k distinct characters?",
          options: [
            { kind: "brute", text: "Try every substring." },
            {
              kind: "interview",
              text: "Grow the right edge and shrink the left.",
            },
            { kind: "wrong", text: "Sort the string." },
          ],
          explanation: "The window updates counts incrementally.",
        },
      ];
    }
    throw new Error(`unexpected path ${path}`);
  });

  renderWithQuery(<Quiz />);

  expect(
    await screen.findByText(
      "Longest substring with at most k distinct characters?",
    ),
  ).toBeInTheDocument();
  expect(screen.getByText("0 / 1 answered · 0 correct")).toBeInTheDocument();

  fireEvent.click(
    screen.getByRole("button", { name: /grow the right edge/i }),
  );

  expect(screen.getByText("Interview level")).toBeInTheDocument();
  expect(screen.getByText("Brute force")).toBeInTheDocument();
  expect(screen.getByText("Wrong")).toBeInTheDocument();
  expect(
    screen.getByText("The window updates counts incrementally."),
  ).toBeInTheDocument();
  expect(screen.getByText("1 / 1 answered · 1 correct")).toBeInTheDocument();
});
