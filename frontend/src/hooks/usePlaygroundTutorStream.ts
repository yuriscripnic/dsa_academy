import { useEffect, useRef, useState } from "react";

import type { TutorChatMessage } from "./useTutorStream";
import { streamSse } from "../lib/sse";

interface PlaygroundTutorState {
  key: string;
  messages: TutorChatMessage[];
  streaming: boolean;
  error: string | null;
}

export function usePlaygroundTutorStream(
  projectSlug: string,
  stageSlug: string,
) {
  const location = `${projectSlug}/${stageSlug}`;
  const [state, setState] = useState<PlaygroundTutorState>(() => ({
    key: location,
    messages: [],
    streaming: false,
    error: null,
  }));
  const requestIdRef = useRef(0);

  useEffect(() => {
    requestIdRef.current += 1;
  }, [location]);

  useEffect(
    () => () => {
      requestIdRef.current += 1;
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    const requestId = requestIdRef.current;
    const loadHistory = async () => {
      try {
        const response = await fetch(
          `/api/playground/projects/${projectSlug}/stages/${stageSlug}/messages`,
        );
        if (!response.ok) return;
        const body = (await response.json()) as {
          messages?: TutorChatMessage[];
        };
        if (cancelled || requestIdRef.current !== requestId) return;
        const rows = Array.isArray(body.messages) ? body.messages : [];
        setState((previous) => {
          const base =
            previous.key === location
              ? previous
              : { key: location, messages: [], streaming: false, error: null };
          if (base.messages.length > 0 || base.streaming) return base;
          return {
            ...base,
            messages: rows.map((row) => ({
              role: row.role,
              content: row.content,
            })),
          };
        });
      } catch {
        // History load is best effort; the composer stays usable.
      }
    };
    void loadHistory();
    return () => {
      cancelled = true;
    };
  }, [location, projectSlug, stageSlug]);

  const current =
    state.key === location
      ? state
      : { key: location, messages: [], streaming: false, error: null };

  const updateForLocation = (
    updater: (base: PlaygroundTutorState) => PlaygroundTutorState,
  ) => {
    setState((previous) => {
      const base =
        previous.key === location
          ? previous
          : { key: location, messages: [], streaming: false, error: null };
      return updater(base);
    });
  };

  const appendDelta = (text: string) => {
    updateForLocation((base) => {
      const messages = [...base.messages];
      const last = messages[messages.length - 1];
      if (last && last.role === "assistant") {
        messages[messages.length - 1] = {
          role: "assistant",
          content: last.content + text,
        };
      } else {
        messages.push({ role: "assistant", content: text });
      }
      return { ...base, messages };
    });
  };

  const send = async (
    message: string,
    code: string,
    scenarioId: string | null = null,
  ) => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    updateForLocation((base) => ({
      ...base,
      streaming: true,
      error: null,
      messages: [
        ...base.messages,
        { role: "user", content: message },
        { role: "assistant", content: "" },
      ],
    }));
    const isCurrent = () => requestIdRef.current === requestId;
    try {
      await streamSse(
        `/api/playground/projects/${projectSlug}/stages/${stageSlug}/chat`,
        { message, code, scenario_id: scenarioId },
        (event) => {
          if (!isCurrent()) return;
          if (event.type === "delta" && event.text) {
            appendDelta(event.text);
          } else if (event.type === "error") {
            updateForLocation((base) => ({
              ...base,
              error: event.message ?? "Tutor error",
            }));
          }
        },
      );
    } catch (caught) {
      if (!isCurrent()) return;
      updateForLocation((base) => ({
        ...base,
        error: caught instanceof Error ? caught.message : "Tutor failed.",
      }));
    } finally {
      if (isCurrent()) {
        updateForLocation((base) => ({ ...base, streaming: false }));
      }
    }
  };

  const clear = async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    updateForLocation((base) => ({ ...base, error: null, streaming: false }));
    try {
      await fetch(
        `/api/playground/projects/${projectSlug}/stages/${stageSlug}/messages`,
        { method: "DELETE" },
      );
      if (requestIdRef.current !== requestId) return;
      updateForLocation((base) => ({ ...base, messages: [] }));
    } catch (caught) {
      if (requestIdRef.current !== requestId) return;
      updateForLocation((base) => ({
        ...base,
        error: caught instanceof Error ? caught.message : "Could not clear chat.",
      }));
    }
  };

  return {
    messages: current.messages,
    send,
    clear,
    streaming: current.streaming,
    error: current.error,
  };
}
