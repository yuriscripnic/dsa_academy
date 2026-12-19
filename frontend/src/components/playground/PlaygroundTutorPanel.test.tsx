import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";

import * as api from "../../api/client";
import type { Config } from "../../api/types";
import { streamSse } from "../../lib/sse";
import type { SseEvent } from "../../lib/sse";
import { PlaygroundTutorPanel } from "./PlaygroundTutorPanel";

vi.mock("../../lib/sse", () => ({ streamSse: vi.fn() }));

const streamMock = vi.mocked(streamSse);
const CHAT_PATH = "/api/playground/projects/route-planner/stages/bfs/chat";
const MESSAGES_PATH =
  "/api/playground/projects/route-planner/stages/bfs/messages";

type PanelProps = {
  projectSlug: string;
  stageSlug: string;
  code: string;
  scenarioId: string | null;
};

const DEFAULT_PROPS: PanelProps = {
  projectSlug: "route-planner",
  stageSlug: "bfs",
  code: "def bfs(graph, start):\n    pass\n",
  scenarioId: "city-center",
};

const QUICK_PROMPTS = [
  "Explain what my code is doing wrong.",
  "Suggest an experiment for this stage.",
  "Why is my result wrong?",
  "Help me debug my failing test.",
];

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
  });
}

function mockConfig(tutorEnabled = true) {
  const config: Config = {
    tutor_enabled: tutorEnabled,
    tutor_provider: "test",
    tutor_model: "test",
    app_version: "test",
  };
  return vi.spyOn(api, "apiGet").mockImplementation(async (path: string) => {
    if (path === "/api/config") {
      return config;
    }
    throw new Error(`unexpected GET ${path}`);
  });
}

function renderPanel(
  overrides: Partial<PanelProps> = {},
  {
    tutorEnabled = true,
    client = makeClient(),
  }: { tutorEnabled?: boolean; client?: QueryClient } = {},
) {
  mockConfig(tutorEnabled);
  return render(
    <QueryClientProvider client={client}>
      <PlaygroundTutorPanel {...DEFAULT_PROPS} {...overrides} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  streamMock.mockReset();
});

test("sends chat with code and scenario id", async () => {
  streamMock.mockResolvedValue(undefined);
  renderPanel({ scenarioId: "city-center" });

  const input = await screen.findByRole("textbox");
  fireEvent.change(input, {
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

  const input = await screen.findByRole("textbox");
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

  const input = await screen.findByRole("textbox");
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

  const input = await screen.findByRole("textbox");
  fireEvent.change(input, {
    target: { value: "hello" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));

  const unavailable = await screen.findByTestId("tutor-unavailable");
  expect(unavailable).toHaveTextContent(
    "Tutor is not configured. Set OPENCODE_API_KEY or DSA_OPENAI_API_KEY to enable coaching.",
  );
});

test("renders unavailable state from config without history or chat requests", async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  renderPanel({}, { tutorEnabled: false });

  const unavailable = await screen.findByTestId("tutor-unavailable");
  expect(unavailable).toHaveTextContent(
    "Tutor is not configured. Set OPENCODE_API_KEY or DSA_OPENAI_API_KEY to enable coaching.",
  );
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Send" })).not.toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();
  expect(streamMock).not.toHaveBeenCalled();
});

test("renders all quick prompts when config enables the tutor", async () => {
  mockHistory({});
  renderPanel();
  const configGet = vi.mocked(api.apiGet);

  expect(await screen.findByRole("textbox")).toBeInTheDocument();
  await waitFor(() => expect(configGet).toHaveBeenCalledWith("/api/config"));
  expect(screen.getByTestId("playground-tutor-panel")).toBeInTheDocument();
  for (const prompt of QUICK_PROMPTS) {
    expect(screen.getByRole("button", { name: prompt })).toBeInTheDocument();
  }
  expect(screen.queryByTestId("tutor-unavailable")).not.toBeInTheDocument();

  fireEvent.click(
    screen.getByRole("button", { name: "Help me debug my failing test." }),
  );
  await waitFor(() =>
    expect(streamMock).toHaveBeenCalledWith(
      CHAT_PATH,
      {
        message: "Help me debug my failing test.",
        code: DEFAULT_PROPS.code,
        scenario_id: "city-center",
      },
      expect.any(Function),
    ),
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

  const input = await screen.findByRole("textbox");
  fireEvent.change(input, {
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

const DFS_MESSAGES_PATH =
  "/api/playground/projects/route-planner/stages/dfs/messages";

type HistoryRow = {
  id: number;
  role: "user" | "assistant";
  content: string;
  created_at: string;
};

function mockHistory(byPath: Record<string, HistoryRow[]>) {
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      if ((init?.method ?? "GET") === "GET") {
        return new Response(
          JSON.stringify({ messages: byPath[url] ?? [] }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }
      return new Response(null, { status: 204 });
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

test("loads persisted history on mount without sending", async () => {
  const fetchMock = mockHistory({
    [MESSAGES_PATH]: [
      {
        id: 1,
        role: "user",
        content: "Earlier question",
        created_at: "2026-12-19T10:00:00Z",
      },
      {
        id: 2,
        role: "assistant",
        content: "Earlier answer",
        created_at: "2026-12-19T10:00:01Z",
      },
    ],
  });
  renderPanel();

  expect(await screen.findByText("Earlier question")).toBeInTheDocument();
  expect(screen.getByText("Earlier answer")).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(MESSAGES_PATH);
  expect(streamMock).not.toHaveBeenCalled();
});

test("clear deletes persisted history and empties", async () => {
  const fetchMock = mockHistory({
    [MESSAGES_PATH]: [
      {
        id: 1,
        role: "user",
        content: "Persisted question",
        created_at: "2026-12-19T10:00:00Z",
      },
      {
        id: 2,
        role: "assistant",
        content: "Persisted answer",
        created_at: "2026-12-19T10:00:01Z",
      },
    ],
  });
  renderPanel();
  expect(await screen.findByText("Persisted answer")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Clear" }));

  await waitFor(() =>
    expect(fetchMock).toHaveBeenCalledWith(MESSAGES_PATH, {
      method: "DELETE",
    }),
  );
  await waitFor(() =>
    expect(screen.queryByText("Persisted answer")).not.toBeInTheDocument(),
  );
  expect(screen.queryByText("Persisted question")).not.toBeInTheDocument();
});

test("refetches history when stage location changes", async () => {
  const fetchMock = mockHistory({
    [MESSAGES_PATH]: [
      {
        id: 1,
        role: "user",
        content: "BFS history",
        created_at: "2026-12-19T10:00:00Z",
      },
    ],
    [DFS_MESSAGES_PATH]: [
      {
        id: 2,
        role: "user",
        content: "DFS history",
        created_at: "2026-12-19T10:01:00Z",
      },
    ],
  });
  const client = makeClient();
  const { rerender } = renderPanel({}, { client });
  expect(await screen.findByText("BFS history")).toBeInTheDocument();

  rerender(
    <QueryClientProvider client={client}>
      <PlaygroundTutorPanel
        projectSlug="route-planner"
        stageSlug="dfs"
        code={"def dfs(graph, start):\n    pass\n"}
        scenarioId="city-center"
      />
    </QueryClientProvider>,
  );

  expect(await screen.findByText("DFS history")).toBeInTheDocument();
  expect(screen.queryByText("BFS history")).not.toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledWith(DFS_MESSAGES_PATH);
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
  const client = makeClient();
  const { rerender } = renderPanel({}, { client });
  const input = await screen.findByRole("textbox");
  fireEvent.change(input, {
    target: { value: "help" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => expect(oldOnEvent).toBeDefined());

  rerender(
    <QueryClientProvider client={client}>
      <PlaygroundTutorPanel
        projectSlug="route-planner"
        stageSlug="dfs"
        code={"def dfs(graph, start):\n    pass\n"}
        scenarioId="city-center"
      />
    </QueryClientProvider>,
  );

  await act(async () => {
    oldOnEvent({ type: "delta", text: "stale answer" });
  });
  expect(screen.queryByText("stale answer")).not.toBeInTheDocument();
  await act(async () => {
    finishOld();
  });
});
