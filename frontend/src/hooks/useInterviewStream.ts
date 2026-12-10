import { useState } from "react";

import type { InterviewMessage } from "../api/types";
import { streamSse } from "../lib/sse";

export function useInterviewStream(sessionId: number | null) {
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [report, setReport] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const appendDelta = (text: string) => {
    setMessages((previous) => {
      const next = [...previous];
      const last = next[next.length - 1];
      if (last && last.role === "assistant") {
        next[next.length - 1] = {
          ...last,
          content: last.content + text,
        };
      } else {
        next.push({
          id: Date.now(),
          role: "assistant",
          content: text,
          created_at: new Date().toISOString(),
        });
      }
      return next;
    });
  };

  const send = async (message: string, code: string) => {
    if (sessionId === null) {
      return;
    }
    setError(null);
    setStreaming(true);
    setMessages((previous) => [
      ...previous,
      {
        id: Date.now(),
        role: "user",
        content: message,
        created_at: new Date().toISOString(),
      },
      {
        id: Date.now() + 1,
        role: "assistant",
        content: "",
        created_at: new Date().toISOString(),
      },
    ]);
    try {
      await streamSse(
        `/api/interview/sessions/${sessionId}/chat`,
        { message, code },
        (event) => {
          if (event.type === "delta" && event.text) {
            appendDelta(event.text);
          } else if (event.type === "error") {
            setError(event.message ?? "Interview error");
          }
        },
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Interview failed.");
    } finally {
      setStreaming(false);
    }
  };

  const finish = async (code: string) => {
    if (sessionId === null) {
      return;
    }
    setError(null);
    setStreaming(true);
    setReport("");
    try {
      await streamSse(
        `/api/interview/sessions/${sessionId}/finish`,
        { code },
        (event) => {
          if (event.type === "delta" && event.text) {
            setReport((previous) => previous + event.text);
          } else if (event.type === "error") {
            setError(event.message ?? "Interview error");
          }
        },
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Interview failed.");
    } finally {
      setStreaming(false);
    }
  };

  return {
    messages,
    setMessages,
    report,
    setReport,
    send,
    finish,
    streaming,
    error,
  };
}
