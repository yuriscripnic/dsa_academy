import { useState } from "react";
import type { FormEvent } from "react";

import { useTutorStream } from "../hooks/useTutorStream";

interface TutorPanelProps {
  problemSlug: string;
  code: string;
  enabled: boolean;
}

export function TutorPanel({ problemSlug, code, enabled }: TutorPanelProps) {
  const { messages, send, clear, streaming, error } = useTutorStream(problemSlug);
  const [draft, setDraft] = useState("");

  if (!enabled) {
    return (
      <section className="rounded-xl border border-white/10 bg-panel p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Tutor
        </h2>
        <p className="mt-2 text-sm text-muted">
          Tutor is not configured. Set ANTHROPIC_API_KEY to enable Socratic
          coaching.
        </p>
      </section>
    );
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || streaming) {
      return;
    }
    setDraft("");
    await send(text, code);
  };

  return (
    <section className="space-y-3 rounded-xl border border-white/10 bg-panel p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Tutor
        </h2>
        <button
          type="button"
          onClick={() => void clear()}
          className="text-xs text-muted hover:text-parchment"
        >
          Clear
        </button>
      </div>
      <div aria-live="polite" className="max-h-72 space-y-2 overflow-y-auto text-sm">
        {messages.map((message, index) => (
          <p
            key={index}
            className={
              message.role === "user" ? "text-parchment" : "text-gold"
            }
          >
            {message.content || "…"}
          </p>
        ))}
      </div>
      <p className="text-xs text-muted">
        Chat sends the problem, revealed hints, your code, and recent messages
        to the configured provider.
      </p>
      {error ? <p className="text-sm text-rose">{error}</p> : null}
      <form onSubmit={(event) => void submit(event)} className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ask a question…"
          disabled={streaming}
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-ink px-3 py-2 text-sm outline-none focus:border-gold"
        />
        <button
          type="submit"
          disabled={streaming || !draft.trim()}
          className="rounded-lg bg-gold px-3 py-2 text-sm font-semibold text-ink disabled:opacity-40"
        >
          Send
        </button>
      </form>
    </section>
  );
}
