import { expect, test, vi } from "vitest";

import { streamSse } from "./sse";

test("streams data events until done", async () => {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode('data: {"type":"delta","text":"a"}\n\n'),
      );
      controller.enqueue(new TextEncoder().encode('data: {"type":"done"}\n\n'));
      controller.close();
    },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(stream, { status: 200 })),
  );
  const events: string[] = [];
  await streamSse("/api/x", { a: 1 }, (event) => events.push(event.type));
  expect(events).toEqual(["delta", "done"]);
});

test("delivers an error and continues to a fallback delta", async () => {
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode('data: {"type":"error","message":"down"}\n\n'),
      );
      controller.enqueue(
        new TextEncoder().encode('data: {"type":"delta","text":"fallback"}\n\n'),
      );
      controller.enqueue(new TextEncoder().encode('data: {"type":"done"}\n\n'));
      controller.close();
    },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(stream, { status: 200 })),
  );
  const events: string[] = [];
  await streamSse("/api/x", {}, (event) => events.push(event.type));
  expect(events).toEqual(["error", "delta", "done"]);
});
