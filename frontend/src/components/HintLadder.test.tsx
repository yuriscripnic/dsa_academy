import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { HintLadder } from "./HintLadder";

test("only the next hint level is enabled", () => {
  const onReveal = vi.fn();
  render(
    <HintLadder
      hints={[{ level: 1, text: "first" }]}
      referenceRevealed={false}
      onReveal={onReveal}
      onRevealReference={vi.fn()}
    />,
  );
  expect(screen.getByRole("button", { name: /hint 2/i })).toBeEnabled();
  expect(screen.getByRole("button", { name: /hint 3/i })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /hint 2/i }));
  expect(onReveal).toHaveBeenCalledWith(2);
});
