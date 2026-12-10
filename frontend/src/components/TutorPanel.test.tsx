import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { TutorPanel } from "./TutorPanel";

test("shows a configuration message when disabled", () => {
  render(<TutorPanel problemSlug="pair-sum-indices" code="" enabled={false} />);
  expect(screen.getByText(/not configured/i)).toBeInTheDocument();
});

test("renders streamed deltas", async () => {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode(
          'data: {"type":"delta","text":"hello"}\n\n',
        ),
      );
      controller.enqueue(new TextEncoder().encode('data: {"type":"done"}\n\n'));
      controller.close();
    },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(stream, { status: 200 })),
  );
  render(<TutorPanel problemSlug="pair-sum-indices" code="x" enabled />);
  expect(screen.getByText(/sends the problem/i)).toBeInTheDocument();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "why?" } });
  fireEvent.click(screen.getByRole("button", { name: /send/i }));
  expect(await screen.findByText("hello")).toBeInTheDocument();
});

test("debrief sends the attempt id and debrief mode", async () => {
  const fetchMock = vi.fn(
    async (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Response(
        new ReadableStream({
          start(controller) {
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
  render(
    <TutorPanel
      problemSlug="pair-sum-indices"
      code="x"
      enabled
      debrief={{ attemptId: 7, nonce: 1 }}
    />,
  );
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
  expect(body.mode).toBe("debrief");
  expect(body.attempt_id).toBe(7);
});
