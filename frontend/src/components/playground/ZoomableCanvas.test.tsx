import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { ZoomableCanvas } from "./ZoomableCanvas";

function renderCanvas() {
  render(
    <ZoomableCanvas label="Graph visualization">
      <div data-testid="child">graph content</div>
    </ZoomableCanvas>,
  );
  return {
    canvas: screen.getByTestId("zoomable-canvas"),
    content: screen.getByTestId("zoomable-content"),
  };
}

function pointer(type: string, props: Record<string, number>) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, props);
  return event;
}

test("renders children with default transform and scale", () => {
  const { canvas, content } = renderCanvas();
  expect(screen.getByTestId("child")).toHaveTextContent("graph content");
  expect(content).toBeInTheDocument();
  expect(content.style.transform).toContain("translate(0px)");
  expect(content.style.transform).toContain("scale(1)");
  expect(content).toHaveStyle({ transformOrigin: "center center" });
  expect(screen.getByText("100%")).toBeInTheDocument();
  expect(canvas).toHaveStyle({ touchAction: "none" });
  expect(canvas.className).toContain("touch-none");
});

test("zoom buttons change scale and reset returns to identity", () => {
  const { content } = renderCanvas();
  fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
  expect(content.style.transform).toContain("scale(1.2)");
  expect(screen.getByText("120%")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
  expect(content.style.transform).toContain("scale(1)");
  expect(screen.getByText("100%")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
  fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
  fireEvent.click(screen.getByRole("button", { name: "Reset view" }));
  expect(content.style.transform).toContain("translate(0px)");
  expect(content.style.transform).toContain("scale(1)");
  expect(content.style.transform).not.toContain("1.44");
  expect(screen.getByText("100%")).toBeInTheDocument();
});

test("zoom buttons disable at scale limits", () => {
  renderCanvas();
  const out = screen.getByRole("button", { name: "Zoom out" });
  const zoomIn = screen.getByRole("button", { name: "Zoom in" });
  for (let i = 0; i < 8; i += 1) fireEvent.click(zoomIn);
  expect(zoomIn).toBeDisabled();
  for (let i = 0; i < 12; i += 1) fireEvent.click(out);
  expect(out).toBeDisabled();
});

test("wheel zooms and prevents default page scroll", () => {
  const { canvas, content } = renderCanvas();
  const event = new WheelEvent("wheel", {
    deltaY: -100,
    cancelable: true,
    bubbles: true,
  });
  let notCancelled = true;
  act(() => {
    notCancelled = canvas.dispatchEvent(event);
  });
  expect(notCancelled).toBe(false);
  expect(event.defaultPrevented).toBe(true);
  expect(content.style.transform).toContain("scale(1.1)");

  const out = new WheelEvent("wheel", {
    deltaY: 100,
    cancelable: true,
    bubbles: true,
  });
  act(() => {
    canvas.dispatchEvent(out);
  });
  expect(content.style.transform).toContain("scale(1)");
});

test("single pointer drag pans the canvas", () => {
  const { canvas, content } = renderCanvas();
  act(() => {
    canvas.dispatchEvent(pointer("pointerdown", { pointerId: 1, clientX: 10, clientY: 10 }));
    canvas.dispatchEvent(pointer("pointermove", { pointerId: 1, clientX: 30, clientY: 40 }));
  });
  expect(content.style.transform).toContain("translate(20px, 30px)");
  act(() => {
    canvas.dispatchEvent(pointer("pointerup", { pointerId: 1 }));
    canvas.dispatchEvent(pointer("pointermove", { pointerId: 1, clientX: 100, clientY: 100 }));
  });
  expect(content.style.transform).toContain("translate(20px, 30px)");
});

test("two pointer pinch zooms", () => {
  const { canvas, content } = renderCanvas();
  act(() => {
    canvas.dispatchEvent(pointer("pointerdown", { pointerId: 1, clientX: 0, clientY: 0 }));
    canvas.dispatchEvent(pointer("pointerdown", { pointerId: 2, clientX: 100, clientY: 0 }));
  });
  act(() => {
    canvas.dispatchEvent(pointer("pointermove", { pointerId: 2, clientX: 200, clientY: 0 }));
  });
  expect(content.style.transform).toContain("scale(2)");
});
