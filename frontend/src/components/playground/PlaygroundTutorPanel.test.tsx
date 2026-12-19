import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { streamSse } from "../../lib/sse";
import type { SseEvent } from "../../lib/sse";
import { PlaygroundTutorPanel } from "./PlaygroundTutorPanel";

vi.mock("../../lib/sse", () => ({ streamSse: vi.fn() }));

const streamMock = vi.mocked(streamSse);
const CHAT_PATH = "/api/playground/projects/route-planner/stages/bfs/chat";
const MESSAGES_PATH =
  "/api/playground/projects/route-planner/stages/bfs/messages";

function renderPanel(
  overrides: Partial<{
    projectSlug: string;
    stageSlug: string;
    code: string;
    scenarioId: string | null;
  }> = {},
) {
  return render(
    <PlaygroundTutorPanel
      projectSlug="route-planner"
      stageSlug="bfs"
      code={"def bfs(graph, start):\n    pass\n"}
      scenarioId="city-center"
      {...overrides}
    />,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  streamMock.mockReset();
});

test("sends chat with code and scenario id", async () => {
  streamMock.mockResolvedValue(undefined);
  renderPanel({ scenarioId: "city-center" });

  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "Why is my result wrong?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));

  await waitFor(() =>
    expect(streamMock).toHaveBeenCalledWith(
      CHAT_PATH,
      {
        message: "Why is my result wrong?",
        code: "def bfs(graph, start):\n    pass\n",
        scenario_id: "city-center",
      },
      expect.any(Function),
    ),
  );
});

test("renders streamed deltas and done", async () => {
  streamMock.mockImplementation(async (_path, _body, onEvent) => {
    onEvent({ type: "delta", text: "First " });
    onEvent({ type: "delta", text: "second." });
    onEvent({ type: "done" });
  });
  renderPanel();

  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: "help" } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));

  expect(await screen.findByText("First second.")).toBeInTheDocument();
  await waitFor(() => expect(input).toBeEnabled());
});

test("disables input while streaming and renders markdown", async () => {
  let onEvent!: (event: SseEvent) => void;
  let finish!: () => void;
  streamMock.mockImplementation((_path, _body, handler) => {
    onEvent = handler;
    return new Promise<void>((resolve) => {
      finish = resolve;
    });
  });
  renderPanel();

  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: "explain" } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => expect(onEvent).toBeDefined());

  expect(input).toBeDisabled();
  expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();

  await act(async () => {
    onEvent({ type: "delta", text: "**bold**" });
    onEvent({ type: "done" });
  });
  const bold = await screen.findByText("bold");
  expect(bold.tagName).toBe("STRONG");
  await act(async () => {
    finish();
  });
  await waitFor(() => expect(input).toBeEnabled());
});

test("renders unavailable state on 503", async () => {
  streamMock.mockRejectedValue(
    new Error('{"detail":"playground tutor is not configured"}'),
  );
  renderPanel();

  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "hello" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));

  const unavailable = await screen.findByTestId("tutor-unavailable");
  expect(unavailable).toHaveTextContent(
    "Tutor is not configured. Set OPENCODE_API_KEY or DSA_OPENAI_API_KEY to enable coaching.",
  );
});

test("clear deletes messages", async () => {
  streamMock.mockImplementation(async (_path, _body, onEvent) => {
    onEvent({ type: "delta", text: "coaching text" });
    onEvent({ type: "done" });
  });
  const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  renderPanel();

  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "question" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText("coaching text")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Clear" }));

  await waitFor(() =>
    expect(fetchMock).toHaveBeenCalledWith(MESSAGES_PATH, {
      method: "DELETE",
    }),
  );
  await waitFor(() =>
    expect(screen.queryByText("coaching text")).not.toBeInTheDocument(),
  );
  expect(screen.queryByText("question")).not.toBeInTheDocument();
});

test("ignores stale stream after stage change", async () => {
  let oldOnEvent!: (event: SseEvent) => void;
  let finishOld!: () => void;
  streamMock.mockImplementation((_path, _body, handler) => {
    oldOnEvent = handler;
    return new Promise<void>((resolve) => {
      finishOld = resolve;
    });
  });
  const { rerender } = renderPanel();
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "help" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => expect(oldOnEvent).toBeDefined());

  rerender(
    <PlaygroundTutorPanel
      projectSlug="route-planner"
      stageSlug="dfs"
      code={"def dfs(graph, start):\n    pass\n"}
      scenarioId="city-center"
    />,
  );

  await act(async () => {
    oldOnEvent({ type: "delta", text: "stale answer" });
  });
  expect(screen.queryByText("stale answer")).not.toBeInTheDocument();
  await act(async () => {
    finishOld();
  });
});
