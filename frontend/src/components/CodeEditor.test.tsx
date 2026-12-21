import { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { installMatchMedia } from "../test/media";
import { CodeEditor, type CodeEditorProps } from "./CodeEditor";

// jsdom does not implement layout APIs that CodeMirror calls while measuring.
if (typeof Range !== "undefined") {
  if (!Range.prototype.getClientRects) {
    Range.prototype.getClientRects = function getClientRects() {
      return {
        length: 0,
        item: () => null,
        [Symbol.iterator]: function* iterator() {
          yield* [];
        },
      } as unknown as DOMRectList;
    };
  }
  if (!Range.prototype.getBoundingClientRect) {
    Range.prototype.getBoundingClientRect = function getBoundingClientRect() {
      return {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        toJSON: () => ({}),
      } as DOMRect;
    };
  }
}

class FakeVisualViewport extends EventTarget {
  height: number;
  width: number;
  offsetTop: number;

  constructor(init: { height: number; width: number; offsetTop?: number }) {
    super();
    this.height = init.height;
    this.width = init.width;
    this.offsetTop = init.offsetTop ?? 0;
  }
}

function Harness({
  initial = "",
  onChangeSpy,
  ...rest
}: Omit<Partial<CodeEditorProps>, "value" | "onChange"> & {
  initial?: string;
  onChangeSpy?: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <CodeEditor
      {...rest}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChangeSpy?.(next);
      }}
    />
  );
}

const originalMatchMedia = window.matchMedia;
const originalVisualViewport = Object.getOwnPropertyDescriptor(
  window,
  "visualViewport",
);
const originalInnerHeight = Object.getOwnPropertyDescriptor(
  window,
  "innerHeight",
);
const originalInnerWidth = Object.getOwnPropertyDescriptor(
  window,
  "innerWidth",
);

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
  if (originalMatchMedia === undefined) {
    Reflect.deleteProperty(window, "matchMedia");
  } else {
    window.matchMedia = originalMatchMedia;
  }
  if (originalVisualViewport) {
    Object.defineProperty(window, "visualViewport", originalVisualViewport);
  } else {
    Reflect.deleteProperty(window, "visualViewport");
  }
  if (originalInnerHeight) {
    Object.defineProperty(window, "innerHeight", originalInnerHeight);
  }
  if (originalInnerWidth) {
    Object.defineProperty(window, "innerWidth", originalInnerWidth);
  }
});

function mockPhone() {
  return installMatchMedia((query) => query.includes("max-width: 767px"));
}

async function waitForContent(container: HTMLElement): Promise<HTMLElement> {
  await waitFor(() =>
    expect(container.querySelector(".cm-content")).not.toBeNull(),
  );
  return container.querySelector(".cm-content") as HTMLElement;
}

test("renders inline card on desktop without mobile chrome", async () => {
  const { container } = render(
    <CodeEditor value="print(1)" onChange={vi.fn()} />,
  );
  const wrapper = screen.getByTestId("code-editor");
  expect(wrapper).toHaveClass("rounded-xl");
  expect(wrapper.className).not.toContain("fixed");
  const content = await waitForContent(container);
  expect(content).toHaveTextContent("print(1)");
  expect(
    screen.queryByRole("button", { name: "Expand editor" }),
  ).toBeNull();
  expect(screen.queryByTestId("mobile-code-toolbar")).toBeNull();
});

test("phone inline header expands to focused overlay and back without remounting", async () => {
  mockPhone();
  const { container } = render(
    <Harness initial="x = 1" title="solution.py" />,
  );
  const wrapper = screen.getByTestId("code-editor");
  const content = await waitForContent(container);
  expect(
    screen.getByRole("button", { name: "Expand editor" }),
  ).toBeInTheDocument();
  expect(screen.getByTestId("mobile-code-toolbar")).toBeInTheDocument();
  expect(wrapper.className).toContain("rounded-xl");

  fireEvent.click(screen.getByRole("button", { name: "Expand editor" }));
  expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
  expect(wrapper.className).toContain("fixed");
  expect(container.querySelector(".cm-content")).toBe(content);
  expect(content).toHaveTextContent("x = 1");

  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
  expect(wrapper.className).toContain("rounded-xl");
  expect(container.querySelector(".cm-content")).toBe(content);
  expect(content).toHaveTextContent("x = 1");
});

test("toolbar edits the live document while focused and preserves cursor", async () => {
  const onChange = vi.fn();
  const { container } = render(
    <Harness initial="x" onChangeSpy={onChange} focused title="t" />,
  );
  await waitForContent(container);
  fireEvent.click(screen.getByTestId("toolbar-paren"));
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith("()x"));
  fireEvent.click(screen.getByTestId("toolbar-colon"));
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith("(:)x"));
  expect(container.querySelector(".cm-content")).toHaveTextContent("(:)x");
});

test("cursor position survives focused open and close", async () => {
  mockPhone();
  const onChange = vi.fn();
  const { container } = render(
    <Harness initial="x" onChangeSpy={onChange} title="t" />,
  );
  await waitForContent(container);

  fireEvent.click(screen.getByRole("button", { name: "Expand editor" }));
  fireEvent.click(screen.getByTestId("toolbar-paren"));
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith("()x"));

  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  fireEvent.click(screen.getByRole("button", { name: "Expand editor" }));
  fireEvent.click(screen.getByTestId("toolbar-colon"));
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith("(:)x"));
});

test("undo and redo toolbar commands work after edits", async () => {
  const onChange = vi.fn();
  const { container } = render(
    <Harness initial="x" onChangeSpy={onChange} focused title="t" />,
  );
  await waitForContent(container);
  fireEvent.click(screen.getByTestId("toolbar-paren"));
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith("()x"));
  fireEvent.click(screen.getByTestId("toolbar-undo"));
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith("x"));
  fireEvent.click(screen.getByTestId("toolbar-redo"));
  await waitFor(() => expect(onChange).toHaveBeenLastCalledWith("()x"));
});

test("editor settings reconfigure the editor without losing content", async () => {
  const { container } = render(
    <CodeEditor
      value={"x = 1\ny = 2"}
      onChange={vi.fn()}
      focused
      title="t"
    />,
  );
  const content = await waitForContent(container);
  expect(container.querySelector(".cm-lineNumbers")).not.toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Editor settings" }));
  expect(
    fireEvent.pointerDown(
      screen.getByRole("button", { name: "Editor settings" }),
    ),
  ).toBe(false);
  const lineNumbersButton = screen.getByRole("button", {
    name: /Line numbers/,
  });
  expect(lineNumbersButton).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(lineNumbersButton);
  await waitFor(() =>
    expect(container.querySelector(".cm-lineNumbers")).toBeNull(),
  );
  expect(content).toHaveTextContent("x = 1");

  fireEvent.click(
    screen.getByRole("button", { name: /Line numbers/ }),
  );
  await waitFor(() =>
    expect(container.querySelector(".cm-lineNumbers")).not.toBeNull(),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Increase font size" }),
  );
  await waitFor(() => {
    const stored = JSON.parse(
      window.localStorage.getItem("dsa-academy:editor-settings") ?? "{}",
    );
    expect(stored.fontSize).toBe(15);
  });
  expect(container.querySelector(".cm-content")).toHaveTextContent("x = 1");
});

test("focused Run and Submit callbacks respect pending and disabled", async () => {
  const onRun = vi.fn();
  const onSubmit = vi.fn();
  const onChange = vi.fn();
  const { rerender } = render(
    <CodeEditor
      value="x"
      onChange={onChange}
      focused
      title="t"
      onRun={onRun}
      onSubmit={onSubmit}
    />,
  );
  const run = screen.getByRole("button", { name: "Run visible tests" });
  const submit = screen.getByRole("button", { name: "Submit" });
  expect(fireEvent.pointerDown(run)).toBe(false);
  expect(fireEvent.pointerDown(submit)).toBe(false);
  fireEvent.click(run);
  fireEvent.click(submit);
  expect(onRun).toHaveBeenCalledTimes(1);
  expect(onSubmit).toHaveBeenCalledTimes(1);

  rerender(
    <CodeEditor
      value="x"
      onChange={onChange}
      focused
      title="t"
      onRun={onRun}
      onSubmit={onSubmit}
      pending
    />,
  );
  expect(
    screen.getByRole("button", { name: "Run visible tests" }),
  ).toBeDisabled();
  expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
  expect(screen.getByTestId("toolbar-paren")).not.toBeDisabled();

  rerender(
    <CodeEditor
      value="x"
      onChange={onChange}
      focused
      title="t"
      onRun={onRun}
      onSubmit={onSubmit}
      disabled
    />,
  );
  expect(
    screen.getByRole("button", { name: "Run visible tests" }),
  ).toBeDisabled();
  expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
  expect(screen.getByTestId("toolbar-paren")).toBeDisabled();
});

test("focused results sheet auto-opens for new results and can be toggled", async () => {
  const onChange = vi.fn();
  const { rerender } = render(
    <CodeEditor
      value="x"
      onChange={onChange}
      focused
      title="t"
      results={<p>Passed</p>}
      resultsKey={1}
    />,
  );
  const sheet = await screen.findByTestId("focused-results-sheet");
  expect(sheet).toHaveTextContent("Passed");
  const toggle = screen.getByTestId("focused-results-toggle");
  expect(toggle).toHaveAttribute("aria-label", "Hide results");

  fireEvent.click(toggle);
  await waitFor(() =>
    expect(screen.queryByTestId("focused-results-sheet")).toBeNull(),
  );
  expect(toggle).toHaveAttribute("aria-label", "Show results");

  rerender(
    <CodeEditor
      value="x"
      onChange={onChange}
      focused
      title="t"
      results={<p>Passed again</p>}
      resultsKey={2}
    />,
  );
  await waitFor(() =>
    expect(screen.getByTestId("focused-results-sheet")).toHaveTextContent(
      "Passed again",
    ),
  );

  rerender(
    <CodeEditor
      value="x"
      onChange={onChange}
      focused
      title="t"
      results={<p>Hidden</p>}
      resultsKey={null}
    />,
  );
  await waitFor(() =>
    expect(screen.queryByTestId("focused-results-sheet")).toBeNull(),
  );

  rerender(
    <CodeEditor value="x" onChange={onChange} focused title="t" />,
  );
  expect(screen.queryByTestId("focused-results-toggle")).toBeNull();
});

test("focused overlay tracks visual viewport height and offset", async () => {
  const viewport = new FakeVisualViewport({
    height: 800,
    width: 400,
    offsetTop: 0,
  });
  Object.defineProperty(window, "visualViewport", {
    configurable: true,
    writable: true,
    value: viewport,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    writable: true,
    value: 800,
  });

  const { container } = render(
    <CodeEditor value="x" onChange={vi.fn()} focused title="t" />,
  );
  const wrapper = screen.getByTestId("code-editor");
  await waitForContent(container);
  expect(wrapper.style.height).toBe("800px");
  expect(wrapper.style.top).toBe("0px");

  viewport.height = 500;
  viewport.offsetTop = 20;
  act(() => {
    viewport.dispatchEvent(new Event("resize"));
  });
  expect(wrapper.style.height).toBe("500px");
  expect(wrapper.style.top).toBe("20px");
});

test("disabled editor blocks toolbar edits and keeps content", async () => {
  const onChange = vi.fn();
  const { container } = render(
    <CodeEditor
      value="x"
      onChange={onChange}
      focused
      title="t"
      disabled
    />,
  );
  const content = await waitForContent(container);
  expect(container.querySelector(".cm-content")).toHaveTextContent("x");
  fireEvent.click(screen.getByTestId("toolbar-paren"));
  expect(onChange).not.toHaveBeenCalled();
  expect(content).toHaveTextContent("x");
});


