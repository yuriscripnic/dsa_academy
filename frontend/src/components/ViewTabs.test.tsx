import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { ViewTabs } from "./ViewTabs";

const TABS = [
  { id: "problem", label: "Problem" },
  { id: "code", label: "Code" },
  { id: "results", label: "Results" },
] as const;

test("renders tabs with selection and calls onChange on click", () => {
  const onChange = vi.fn();
  render(
    <ViewTabs
      tabs={TABS}
      active="problem"
      onChange={onChange}
      ariaLabel="Problem views"
    />,
  );

  const problem = screen.getByRole("tab", { name: "Problem" });
  const code = screen.getByRole("tab", { name: "Code" });
  expect(problem).toHaveAttribute("aria-selected", "true");
  expect(code).toHaveAttribute("aria-selected", "false");
  expect(screen.getByRole("tablist", { name: "Problem views" })).toBeInTheDocument();

  fireEvent.click(code);
  expect(onChange).toHaveBeenCalledWith("code");
});

test("supports arrow, home, and end keyboard navigation", () => {
  const onChange = vi.fn();
  render(
    <ViewTabs
      tabs={TABS}
      active="code"
      onChange={onChange}
      ariaLabel="Problem views"
    />,
  );

  const tablist = screen.getByRole("tablist", { name: "Problem views" });
  fireEvent.keyDown(tablist, { key: "ArrowRight" });
  expect(onChange).toHaveBeenLastCalledWith("results");
  fireEvent.keyDown(tablist, { key: "ArrowLeft" });
  expect(onChange).toHaveBeenLastCalledWith("problem");
  fireEvent.keyDown(tablist, { key: "Home" });
  expect(onChange).toHaveBeenLastCalledWith("problem");
  fireEvent.keyDown(tablist, { key: "End" });
  expect(onChange).toHaveBeenLastCalledWith("results");
});
