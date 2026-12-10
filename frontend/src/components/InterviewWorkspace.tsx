import { useEffect, useState } from "react";

import type { RunResponse } from "../api/types";
import {
  useAddMistake,
  useInterviewSession,
  useRunProblem,
} from "../hooks/queries";
import { useInterviewStream } from "../hooks/useInterviewStream";
import { CodeEditor } from "./CodeEditor";
import { InterviewReport } from "./InterviewReport";
import { ProblemStatement } from "./ProblemStatement";
import { ResultsPanel } from "./ResultsPanel";
import { RunControls } from "./RunControls";

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function InterviewWorkspace({ sessionId }: { sessionId: number }) {
  const query = useInterviewSession(sessionId);
  const stream = useInterviewStream(sessionId);
  const [code, setCode] = useState("");
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<RunResponse | null>(null);
  const [now, setNow] = useState(Date.now());
  const session = query.data;
  const slug = session?.problem.slug ?? "";
  const runProblem = useRunProblem(slug);
  const addMistake = useAddMistake(slug);
  const storageKey = `interview:${sessionId}:code`;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!session) {
      return;
    }
    stream.setMessages(session.messages);
    stream.setReport(session.report ?? "");
    let saved = "";
    try {
      saved = window.localStorage.getItem(storageKey) ?? "";
    } catch {
      saved = "";
    }
    setCode(saved || session.problem.starter_code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id]);

  useEffect(() => {
    if (!session) {
      return;
    }
    try {
      window.localStorage.setItem(storageKey, code);
    } catch {
      // Storage is a convenience; ignore private-mode failures.
    }
  }, [code, session, storageKey]);

  if (query.isLoading) {
    return <p className="text-muted">Loading interview…</p>;
  }
  if (query.isError || !session) {
    return <p className="text-rose">This interview could not be loaded.</p>;
  }

  const end =
    new Date(session.started_at).getTime() + session.time_limit_s * 1000;
  const remaining = Math.max(0, Math.floor((end - now) / 1000));
  const expired = remaining === 0;
  const finished = session.status === "finished";
  const report = stream.report || session.report || "";

  const execute = async (mode: "run" | "submit") => {
    if (expired || finished) {
      return;
    }
    const response = await runProblem.mutateAsync({ code, mode });
    setResult(response);
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || stream.streaming) {
      return;
    }
    setDraft("");
    await stream.send(text, code);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{session.problem.title}</h1>
          <p className="text-sm text-muted">
            {session.difficulty.replace("_", " ")} interview
          </p>
        </div>
        <div className="text-right">
          <p
            data-testid="interview-timer"
            className={expired ? "text-rose" : "text-muted"}
          >
            {formatTime(remaining)} left
          </p>
          {expired ? (
            <p className="text-xs text-rose">
              Time is up. Finish for your report.
            </p>
          ) : null}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <ProblemStatement
            statement={session.problem.statement}
            examples={session.problem.examples}
            meta={{
              title: session.problem.title,
              difficulty: session.problem.difficulty,
              estimated_minutes: session.problem.estimated_minutes,
              function_name: session.problem.function_name,
            }}
          />
          <CodeEditor value={code} onChange={setCode} />
          <RunControls
            pending={runProblem.isPending}
            onRun={() => void execute("run")}
            onSubmit={() => void execute("submit")}
          />
          {result ? (
            <ResultsPanel
              status={result.status}
              cases={result.cases}
              summary={result.summary}
              mistakeType={result.mistake_type}
              onClassify={(type) =>
                addMistake.mutate({ attemptId: result.attempt_id, type })
              }
            />
          ) : null}
        </div>
        <div className="space-y-4">
          <section className="rounded-xl border border-white/10 bg-panel p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
              Interviewer
            </h2>
            <div
              aria-live="polite"
              className="mt-2 max-h-72 space-y-2 overflow-y-auto text-sm"
            >
              {stream.messages.map((message) => (
                <p
                  key={message.id}
                  className={
                    message.role === "user" ? "text-parchment" : "text-gold"
                  }
                >
                  {message.content || "…"}
                </p>
              ))}
            </div>
            {stream.error ? (
              <p className="text-sm text-rose">{stream.error}</p>
            ) : null}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void send();
              }}
              className="mt-3 flex gap-2"
            >
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                disabled={stream.streaming || finished}
                placeholder="Ask or explain your approach…"
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-ink px-3 py-2 text-sm outline-none focus:border-gold"
              />
              <button
                type="submit"
                disabled={stream.streaming || !draft.trim() || finished}
                className="rounded-lg bg-gold px-3 py-2 text-sm font-semibold text-ink disabled:opacity-40"
              >
                Send
              </button>
            </form>
          </section>
          <button
            type="button"
            disabled={stream.streaming || finished}
            onClick={() => void stream.finish(code)}
            className="rounded-lg bg-emerald px-4 py-2 text-sm font-semibold text-ink disabled:opacity-40"
          >
            Finish interview
          </button>
          {report ? <InterviewReport report={report} /> : null}
        </div>
      </div>
    </div>
  );
}
