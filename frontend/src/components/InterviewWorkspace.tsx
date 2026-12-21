import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import type { RunResponse } from "../api/types";
import {
  useAddMistake,
  useConfig,
  useInterviewSession,
  useRunProblem,
} from "../hooks/queries";
import { useDeviceLayout } from "../hooks/useDeviceLayout";
import { useInterviewStream } from "../hooks/useInterviewStream";
import { CodeEditor } from "./CodeEditor";
import { InterviewReport } from "./InterviewReport";
import { ProblemStatement } from "./ProblemStatement";
import { ResultsPanel } from "./ResultsPanel";
import { RunControls } from "./RunControls";
import { ViewTabs, type ViewTab } from "./ViewTabs";

type InterviewTab = "problem" | "code" | "interviewer" | "results";

const INTERVIEW_TABS: ReadonlyArray<ViewTab<InterviewTab>> = [
  { id: "problem", label: "Problem" },
  { id: "code", label: "Code" },
  { id: "interviewer", label: "Interviewer" },
  { id: "results", label: "Results" },
];

function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function InterviewWorkspace({ sessionId }: { sessionId: number }) {
  const query = useInterviewSession(sessionId);
  const stream = useInterviewStream(sessionId);
  const queryClient = useQueryClient();
  const config = useConfig();
  const layout = useDeviceLayout();
  const isCompact = layout === "phone" || layout === "tablet-portrait";
  const [code, setCode] = useState("");
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<RunResponse | null>(null);
  const [now, setNow] = useState(Date.now());
  const [finishedNow, setFinishedNow] = useState(false);
  const [chatExpanded, setChatExpanded] = useState(false);
  const [tab, setTab] = useState<InterviewTab>("problem");
  const [editorFocused, setEditorFocused] = useState(false);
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
    setTab("problem");
    setEditorFocused(false);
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
  const finished = session.status === "finished" || finishedNow;
  const locked = expired || finished;
  const chatEnabled = config.data?.tutor_enabled ?? false;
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
    if (!text || stream.streaming || !chatEnabled || finished) {
      return;
    }
    setDraft("");
    await stream.send(text, code);
  };

  const finishInterview = async () => {
    await stream.finish(code);
    setFinishedNow(true);
    void queryClient.invalidateQueries({
      queryKey: ["interview-session", sessionId],
    });
    void queryClient.invalidateQueries({ queryKey: ["interview-sessions"] });
  };

  const resultsNode = result ? (
    <ResultsPanel
      status={result.status}
      cases={result.cases}
      summary={result.summary}
      mistakeType={result.mistake_type}
      error={result.error}
      onClassify={(type) =>
        addMistake.mutate({ attemptId: result.attempt_id, type })
      }
    />
  ) : null;
  const resultsKey = result ? result.attempt_id : null;

  const header = (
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
  );

  const problemStatement = (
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
  );

  const codeEditor = (
    <CodeEditor
      value={code}
      onChange={setCode}
      disabled={locked}
      title={session.problem.title}
      focused={editorFocused}
      onFocusedChange={setEditorFocused}
      onRun={() => void execute("run")}
      onSubmit={() => void execute("submit")}
      pending={runProblem.isPending}
      results={resultsNode}
      resultsKey={resultsKey}
    />
  );

  const runControls = (
    <RunControls
      pending={runProblem.isPending}
      onRun={() => void execute("run")}
      onSubmit={() => void execute("submit")}
      disabled={locked}
    />
  );

  const interviewerSection = (
    <section
      data-testid="interviewer-panel"
      data-expanded={chatExpanded ? "true" : "false"}
      className="rounded-xl border border-white/10 bg-panel p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Interviewer
        </h2>
        <button
          type="button"
          aria-pressed={chatExpanded}
          onClick={() => setChatExpanded((value) => !value)}
          className="text-xs text-muted hover:text-parchment"
        >
          {chatExpanded ? "Collapse interviewer" : "Expand interviewer"}
        </button>
      </div>
      <div
        aria-live="polite"
        className={`mt-2 space-y-2 overflow-y-auto text-sm ${
          chatExpanded ? "max-h-[32rem]" : "max-h-72"
        }`}
      >
        {stream.messages.map((message) =>
          message.role === "user" ? (
            <p key={message.id} className="text-parchment">
              {message.content || "…"}
            </p>
          ) : (
            <div key={message.id} className="mentor-markdown text-gold">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content || "…"}
              </ReactMarkdown>
            </div>
          ),
        )}
      </div>
      {stream.error ? (
        <p className="text-sm text-rose">{stream.error}</p>
      ) : null}
      {!chatEnabled ? (
        <p className="text-xs text-muted">
          The interviewer is not configured. You can still code, submit, and
          finish for a report based on run facts.
        </p>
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
          disabled={stream.streaming || finished || !chatEnabled}
          placeholder="Ask or explain your approach…"
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-ink px-3 py-2 text-sm outline-none focus:border-gold"
        />
        <button
          type="submit"
          disabled={
            stream.streaming || !draft.trim() || finished || !chatEnabled
          }
          className="rounded-lg bg-gold px-3 py-2 text-sm font-semibold text-ink disabled:opacity-40"
        >
          Send
        </button>
      </form>
    </section>
  );

  const finishButton = (
    <button
      type="button"
      disabled={stream.streaming || finished}
      onClick={() => void finishInterview()}
      className={`rounded-lg px-4 py-2 text-sm font-semibold text-ink disabled:opacity-40 ${
        expired ? "bg-gold" : "bg-emerald"
      }`}
    >
      Finish interview
    </button>
  );

  const reportNode = report ? <InterviewReport report={report} /> : null;

  if (isCompact) {
    return (
      <div className="space-y-4">
        {header}
        <ViewTabs
          ariaLabel="Interview workspace"
          tabs={INTERVIEW_TABS}
          active={tab}
          onChange={setTab}
        />
        <div hidden={tab !== "problem"}>{problemStatement}</div>
        <div hidden={tab !== "code"} className="space-y-4">
          {codeEditor}
          {runControls}
        </div>
        <div hidden={tab !== "interviewer"} className="space-y-4">
          {interviewerSection}
          {finishButton}
          {reportNode}
        </div>
        <div hidden={tab !== "results"} className="space-y-4">
          {editorFocused ? (
            <p className="text-sm text-muted">
              Results are shown in the editor.
            </p>
          ) : result ? (
            resultsNode
          ) : (
            <p className="text-sm text-muted">
              Run the code to see results.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {header}
      {problemStatement}
      <div
        data-testid="interview-grid"
        className={`grid gap-4 ${
          chatExpanded
            ? "md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
            : "md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
        }`}
      >
        <div data-testid="code-panel" className="space-y-4">
          {codeEditor}
          {runControls}
          {!editorFocused && result ? resultsNode : null}
        </div>
        <div className="space-y-4">
          {interviewerSection}
          {finishButton}
          {reportNode}
        </div>
      </div>
    </div>
  );
}
