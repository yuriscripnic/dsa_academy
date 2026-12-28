import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { useTutorStream } from "../hooks/useTutorStream";

const QUICK_PROMPTS = [
  "Help me understand this problem.",
  "Why does this pattern fit?",
  "Review my approach.",
];

interface TutorPanelProps {
  problemSlug: string;
  code: string;
  enabled: boolean;
  debrief?: { attemptId: number; nonce: number } | null;
}

export function TutorPanel({
  problemSlug,
  code,
  enabled,
  debrief,
}: TutorPanelProps) {
  const { messages, send, clear, streaming, error } = useTutorStream(problemSlug);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    if (!enabled || !debrief) {
      return;
    }
    void send("Debrief my last submission.", code, {
      mode: "debrief",
      attemptId: debrief.attemptId,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debrief?.nonce]);

  if (!enabled) {
    return (
      <section className="rounded-xl border border-white/10 bg-panel p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Mentor
        </h2>
        <p className="mt-2 text-sm text-muted">
          Mentor is not configured. Set OPENCODE_API_KEY or DSA_OPENAI_API_KEY
          to enable coaching.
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
          Mentor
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
        {messages.map((message, index) =>
          message.role === "user" ? (
            <p key={index} className="text-parchment">
              {message.content || "…"}
            </p>
          ) : (
            <div key={index} className="mentor-markdown text-gold">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content || "…"}
              </ReactMarkdown>
            </div>
          ),
        )}
      </div>
      <p className="text-xs text-muted">
        Chat sends the problem, revealed hints, technique notes, your code, and
        recent messages to the configured provider.
      </p>
      {error ? <p className="text-sm text-rose">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={streaming}
            onClick={() => void send(prompt, code)}
            className="touch-target-y rounded-full border border-white/10 px-3 py-1.5 text-xs text-muted hover:border-gold hover:text-gold disabled:opacity-40"
          >
            {prompt}
          </button>
        ))}
      </div>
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
          className="touch-target-y rounded-lg bg-gold px-3 py-2 text-sm font-semibold text-ink disabled:opacity-40"
        >
          Send
        </button>
      </form>
    </section>
  );
}
