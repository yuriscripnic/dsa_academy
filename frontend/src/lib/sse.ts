export interface SseEvent {
  type: string;
  text?: string;
  message?: string;
  [key: string]: unknown;
}

export async function streamSse(
  path: string,
  body: unknown,
  onEvent: (event: SseEvent) => void,
): Promise<void> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(
      (await response.text()) || `Request failed with status ${response.status}`,
    );
  }
  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("Stream returned no body.");
  }
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      const dataLine = block
        .split("\n")
        .find((line) => line.startsWith("data:"));
      if (!dataLine) {
        continue;
      }
      const event = JSON.parse(dataLine.slice(5).trim()) as SseEvent;
      onEvent(event);
      if (event.type === "done" || event.type === "error") {
        return;
      }
    }
  }
}
