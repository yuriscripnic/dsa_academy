import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { TOOLBAR_CONTROLS } from "./editorCommands";
import { MobileCodeToolbar } from "./MobileCodeToolbar";

test("renders all toolbar controls with accessible labels in order", () => {
  render(<MobileCodeToolbar onCommand={vi.fn()} />);
  expect(screen.getByRole("toolbar", { name: "Code editing toolbar" })).toBeInTheDocument();
  for (const control of TOOLBAR_CONTROLS) {
    const button = screen.getByRole("button", { name: control.ariaLabel });
    expect(button).toHaveAttribute("data-testid", `toolbar-${control.id}`);
    expect(button).toHaveAttribute("title", control.ariaLabel);
    expect(button).toHaveTextContent(control.label);
  }
  const buttons = screen.getAllByRole("button");
  expect(buttons).toHaveLength(TOOLBAR_CONTROLS.length);
  expect(buttons[0]).toHaveAttribute("data-testid", "toolbar-indent");
  expect(buttons[0]).toHaveTextContent("Tab");
});

test("clicking each control calls onCommand with its id", () => {
  const onCommand = vi.fn();
  render(<MobileCodeToolbar onCommand={onCommand} />);
  for (const control of TOOLBAR_CONTROLS) {
    fireEvent.click(screen.getByTestId(`toolbar-${control.id}`));
  }
  expect(onCommand).toHaveBeenCalledTimes(TOOLBAR_CONTROLS.length);
  TOOLBAR_CONTROLS.forEach((control, index) => {
    expect(onCommand).toHaveBeenNthCalledWith(index + 1, control.id);
  });
});

test("disabled disables every control", () => {
  render(<MobileCodeToolbar onCommand={vi.fn()} disabled />);
  for (const control of TOOLBAR_CONTROLS) {
    expect(screen.getByTestId(`toolbar-${control.id}`)).toBeDisabled();
  }
});

test("pointer and mouse down do not blur the editor", () => {
  render(<MobileCodeToolbar onCommand={vi.fn()} />);
  const button = screen.getByTestId("toolbar-indent");
  expect(fireEvent.pointerDown(button)).toBe(false);
  expect(fireEvent.mouseDown(button)).toBe(false);
});
