import { useState } from "react";

export interface TutorChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface StreamEvent {
  type: "delta" | "done" | "error";
  text?: string;
  message?: string;
}

export function useTutorStream(problemSlug: string) {
  const [messages, setMessages] = useState<TutorChatMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const appendDelta = (text: string) => {
    setMessages((previous) => {
      const next = [...previous];
      const last = next[next.length - 1];
      if (last && last.role === "assistant") {
        next[next.length - 1] = {
          role: "assistant",
          content: last.content + text,
        };
      } else {
        next.push({ role: "assistant", content: text });
      }
      return next;
    });
  };

  const send = async (message: string, code: string) => {
    setError(null);
    setStreaming(true);
    setMessages((previous) => [
      ...previous,
      { role: "user", content: message },
      { role: "assistant", content: "" },
    ]);
    try {
      const response = await fetch("/api/tutor/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problem_slug: problemSlug,
          message,
          code,
        }),
      });
      if (!response.ok) {
        throw new Error(
          (await response.text()) || `Tutor failed with status ${response.status}`,
        );
      }
      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("Tutor returned no stream.");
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
          const event = JSON.parse(dataLine.slice(5).trim()) as StreamEvent;
          if (event.type === "delta" && event.text) {
            appendDelta(event.text);
          } else if (event.type === "error") {
            setError(event.message ?? "Tutor error");
          } else if (event.type === "done") {
            setStreaming(false);
            return;
          }
        }
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Tutor failed.");
    } finally {
      setStreaming(false);
    }
  };

  const clear = async () => {
    setError(null);
    try {
      await fetch(`/api/tutor/${problemSlug}/messages`, { method: "DELETE" });
      setMessages([]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not clear chat.");
    }
  };

  return { messages, send, clear, streaming, error };
}
