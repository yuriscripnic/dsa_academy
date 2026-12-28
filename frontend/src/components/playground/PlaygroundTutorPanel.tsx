import { useState } from "react";
import type { FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { useConfig } from "../../hooks/queries";
import { usePlaygroundTutorStream } from "../../hooks/usePlaygroundTutorStream";

const QUICK_PROMPTS = [
  "Explain what my code is doing wrong.",
  "Suggest an experiment for this stage.",
  "Why is my result wrong?",
  "Help me debug my failing test.",
];

interface PlaygroundTutorPanelProps {
  projectSlug: string;
  stageSlug: string;
  code: string;
  scenarioId: string | null;
}

function TutorUnavailable() {
  return (
    <section
      data-testid="tutor-unavailable"
      className="rounded-xl border border-white/10 bg-panel p-4"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
        Stage coach
      </h2>
      <p className="mt-2 text-sm text-muted">
        Tutor is not configured. Set OPENCODE_API_KEY or DSA_OPENAI_API_KEY to
        enable coaching.
      </p>
    </section>
  );
}

export function PlaygroundTutorPanel(props: PlaygroundTutorPanelProps) {
  const config = useConfig();

  if (config.isPending) {
    return (
      <section className="rounded-xl border border-white/10 bg-panel p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Stage coach
        </h2>
        <p className="mt-2 text-sm text-muted">
          Checking tutor configuration…
        </p>
      </section>
    );
  }

  if (config.data?.tutor_enabled === false) {
    return <TutorUnavailable />;
  }

  return <ActiveTutorPanel {...props} />;
}

function ActiveTutorPanel({
  projectSlug,
  stageSlug,
  code,
  scenarioId,
}: PlaygroundTutorPanelProps) {
  const { messages, send, clear, streaming, error } =
    usePlaygroundTutorStream(projectSlug, stageSlug);
  const [draft, setDraft] = useState("");

  if (error?.toLowerCase().includes("not configured")) {
    return <TutorUnavailable />;
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || streaming) {
      return;
    }
    setDraft("");
    await send(text, code, scenarioId);
  };

  return (
    <section
      data-testid="playground-tutor-panel"
      className="space-y-3 rounded-xl border border-white/10 bg-panel p-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Stage coach
        </h2>
        <button
          type="button"
          onClick={() => void clear()}
          className="text-xs text-muted hover:text-parchment"
        >
          Clear
        </button>
      </div>
      <div
        aria-live="polite"
        className="max-h-72 space-y-2 overflow-y-auto text-sm"
      >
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
        Chat sends the project, stage, revealed hints, technique notes, your
        code, visible results, current scenario, and recent messages to the
        configured provider.
      </p>
      {error ? (
        <p role="alert" className="text-sm text-rose">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={streaming}
            onClick={() => void send(prompt, code, scenarioId)}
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
