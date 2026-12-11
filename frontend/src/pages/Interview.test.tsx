import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { expect, test, vi } from "vitest";

import * as api from "../api/client";
import type {
  InterviewSession,
  InterviewSessionSummary,
} from "../api/types";
import { renderWithQuery } from "../test/utils";
import { Interview } from "./Interview";

vi.mock("../components/CodeEditor", () => ({
  CodeEditor: ({ value }: { value: string }) => (
    <div data-testid="code-editor-value">{value}</div>
  ),
}));

const SUMMARY: InterviewSessionSummary = {
  id: 1,
  problem_title: "Pair Sum Indices",
  difficulty: "senior",
  status: "active",
  started_at: new Date().toISOString(),
  finished_at: null,
  verdict: null,
};

const SESSION: InterviewSession = {
  id: 1,
  difficulty: "senior",
  time_limit_s: 2100,
  started_at: new Date(Date.now() - 60_000).toISOString(),
  finished_at: null,
  status: "active",
  problem: {
    slug: "pair-sum-indices",
    title: "Pair Sum Indices",
    difficulty: "beginner",
    estimated_minutes: 20,
    function_name: "pair_sum_indices",
    parameters: [],
    return_type: "list[int]",
    statement: "# Pair Sum Indices\nFind two indices.",
    examples: [],
    starter_code:
      "def pair_sum_indices(nums, target):\n    raise NotImplementedError\n",
  },
  messages: [
    {
      id: 1,
      role: "assistant",
      content: "Walk me through your approach.",
      created_at: new Date().toISOString(),
    },
  ],
  report: null,
  verdict: null,
};

function mockApi(session: InterviewSession = SESSION) {
  vi.spyOn(api, "apiGet").mockImplementation(async (path: string) => {
    if (path === "/api/config") {
      return {
        tutor_enabled: true,
        tutor_provider: "openai",
        tutor_model: "deepseek-v4.1-flash",
        app_version: "0.1.0",
      };
    }
    if (path === "/api/interview/sessions") {
      return [SUMMARY];
    }
    if (path === "/api/interview/sessions/1") {
      return session;
    }
    throw new Error(`unexpected path ${path}`);
  });
}

function renderInterview(path: string) {
  return renderWithQuery(
    <Routes>
      <Route path="/interview" element={<Interview />} />
      <Route path="/interview/:id" element={<Interview />} />
    </Routes>,
    path,
  );
}

test("shows difficulties and recent interviews", async () => {
  mockApi();
  renderInterview("/interview");
  expect(await screen.findByText("Senior")).toBeInTheDocument();
  expect(screen.getByText("Staff")).toBeInTheDocument();
  expect(await screen.findByText("Pair Sum Indices")).toBeInTheDocument();
});

test("renders an active session with a timer and interviewer", async () => {
  mockApi();
  renderInterview("/interview/1");
  expect(
    (await screen.findAllByText("Pair Sum Indices")).length,
  ).toBeGreaterThan(0);
  expect(screen.getByTestId("interview-timer")).toHaveTextContent("left");
  expect(
    screen.getByText("Walk me through your approach."),
  ).toBeInTheDocument();
});

test("finish streams and renders the report", async () => {
  mockApi();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(
                new TextEncoder().encode(
                  'data: {"type":"delta","text":"Verdict: Solid\\n\\n## What went well\\nClear."}\n\n',
                ),
              );
              controller.enqueue(
                new TextEncoder().encode('data: {"type":"done"}\n\n'),
              );
              controller.close();
            },
          }),
          { status: 200 },
        ),
    ),
  );
  renderInterview("/interview/1");
  fireEvent.click(
    await screen.findByRole("button", { name: /finish interview/i }),
  );
  expect(await screen.findByText(/Verdict: Solid/)).toBeInTheDocument();
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: /finish interview/i }),
    ).toBeDisabled(),
  );
});

test("locks the workspace when time is up", async () => {
  mockApi({
    ...SESSION,
    started_at: new Date(Date.now() - 36 * 60_000).toISOString(),
  });
  renderInterview("/interview/1");
  expect(await screen.findByText(/time is up/i)).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: /run visible tests/i }),
  ).toBeDisabled();
  expect(screen.getByRole("button", { name: /submit/i })).toBeDisabled();
});

test("sends a message to the interviewer and streams the reply", async () => {
  mockApi();
  const fetchMock = vi.fn(
    async (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode(
                'data: {"type":"delta","text":"What is your approach?"}\n\n',
              ),
            );
            controller.enqueue(
              new TextEncoder().encode('data: {"type":"done"}\n\n'),
            );
            controller.close();
          },
        }),
        { status: 200 },
      ),
  );
  vi.stubGlobal("fetch", fetchMock);
  renderInterview("/interview/1");
  fireEvent.change(
    await screen.findByPlaceholderText(/ask or explain/i),
    { target: { value: "A hash map." } },
  );
  fireEvent.click(screen.getByRole("button", { name: /send/i }));
  expect(
    await screen.findByText("What is your approach?"),
  ).toBeInTheDocument();
  const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
  expect(body.message).toBe("A hash map.");
});

test("expands and collapses the interviewer panel", async () => {
  mockApi();
  renderInterview("/interview/1");
  const panel = await screen.findByTestId("interviewer-panel");
  const grid = screen.getByTestId("interview-grid");
  expect(grid).toContainElement(screen.getByTestId("code-panel"));
  expect(grid).toContainElement(panel);
  expect(panel).toHaveAttribute("data-expanded", "false");
  expect(grid.className).toContain(
    "md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]",
  );
  fireEvent.click(
    screen.getByRole("button", { name: /expand interviewer/i }),
  );
  expect(panel).toHaveAttribute("data-expanded", "true");
  expect(grid.className).toContain(
    "md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]",
  );
  fireEvent.click(
    screen.getByRole("button", { name: /collapse interviewer/i }),
  );
  expect(panel).toHaveAttribute("data-expanded", "false");
});

test("renders interviewer markdown as rich text", async () => {
  mockApi();
  const fetchMock = vi.fn(
    async (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode(
                'data: {"type":"delta","text":"**bold**\\n\\n- first\\n- second"}\n\n',
              ),
            );
            controller.enqueue(
              new TextEncoder().encode('data: {"type":"done"}\n\n'),
            );
            controller.close();
          },
        }),
        { status: 200 },
      ),
  );
  vi.stubGlobal("fetch", fetchMock);
  renderInterview("/interview/1");
  fireEvent.change(
    await screen.findByPlaceholderText(/ask or explain/i),
    { target: { value: "explain" } },
  );
  fireEvent.click(screen.getByRole("button", { name: /send/i }));
  const bold = await screen.findByText("bold");
  expect(bold.tagName).toBe("STRONG");
  expect(screen.getByText("first").tagName).toBe("LI");
  expect(screen.queryByText("**bold**")).not.toBeInTheDocument();
});
