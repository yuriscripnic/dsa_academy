import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import type { LastAttempt, RunResponse } from "../api/types";
import { CodeEditor } from "../components/CodeEditor";
import { EmptyState } from "../components/EmptyState";
import { HintLadder } from "../components/HintLadder";
import { ProblemStatement } from "../components/ProblemStatement";
import { ResultsPanel } from "../components/ResultsPanel";
import { RunControls } from "../components/RunControls";
import { TutorPanel } from "../components/TutorPanel";
import { WorkspaceLayout } from "../components/WorkspaceLayout";
import {
  useAddMistake,
  useConfig,
  useProblem,
  useRevealHint,
  useRunProblem,
} from "../hooks/queries";

function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function Problem() {
  const { slug: routeSlug } = useParams();
  const slug = routeSlug ?? "";
  const problem = useProblem(slug);
  const config = useConfig();
  const revealHint = useRevealHint(slug);
  const runProblem = useRunProblem(slug);
  const addMistake = useAddMistake(slug);

  const [code, setCode] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [restoredFrom, setRestoredFrom] = useState<LastAttempt | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<RunResponse | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [debrief, setDebrief] = useState<{
    attemptId: number;
    nonce: number;
  } | null>(null);

  useEffect(() => {
    setInitialized(false);
    setCode("");
    setRestoredFrom(null);
    setResult(null);
    setRunError(null);
    setElapsed(0);
    setDebrief(null);
  }, [slug]);

  useEffect(() => {
    if (problem.data && !initialized) {
      const last = problem.data.last_attempt;
      const restored = last && last.code.trim() ? last : null;
      setCode(restored ? restored.code : problem.data.starter_code);
      setRestoredFrom(restored);
      setInitialized(true);
    }
  }, [problem.data, initialized]);

  useEffect(() => {
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [slug]);

  if (problem.isLoading) {
    return <p className="text-muted">Loading challenge…</p>;
  }
  if (problem.isError || !problem.data) {
    return (
      <EmptyState
        title="Challenge unavailable"
        body="This problem could not be loaded. Return to the patterns page."
      />
    );
  }

  const data = problem.data;
  const execute = async (mode: "run" | "submit") => {
    setRunError(null);
    setRestoredFrom(null);
    try {
      const response = await runProblem.mutateAsync({ code, mode });
      setResult(response);
    } catch (error) {
      setRunError(error instanceof Error ? error.message : "Execution failed.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-semibold">{data.title}</h1>
        <span className="text-sm tabular-nums text-muted">
          {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
        </span>
      </div>
      <WorkspaceLayout
        left={
          <>
            <ProblemStatement
              statement={data.statement}
              examples={data.examples}
              meta={{
                title: data.title,
                difficulty: data.difficulty,
                estimated_minutes: data.estimated_minutes,
                function_name: data.function_name,
              }}
            />
            <HintLadder
              hints={data.hints}
              referenceRevealed={data.reference_revealed}
              referenceCode={data.reference_code}
              onReveal={(level) => revealHint.mutate(level)}
              onRevealReference={() => revealHint.mutate(5)}
            />
          </>
        }
        center={
          <>
            {restoredFrom ? (
              <div
                data-testid="restore-notice"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-panel px-3 py-2 text-xs text-muted"
              >
                <span>
                  Restored your last{" "}
                  {restoredFrom.mode === "submit" ? "submission" : "run"} ·{" "}
                  {restoredFrom.status} {restoredFrom.passed}/
                  {restoredFrom.total} · {formatTime(restoredFrom.created_at)}
                </span>
                <button
                  type="button"
                  className="text-gold hover:underline"
                  onClick={() => {
                    setCode(data.starter_code);
                    setRestoredFrom(null);
                  }}
                >
                  Use starter code
                </button>
              </div>
            ) : null}
            <CodeEditor value={code} onChange={setCode} />
            <RunControls
              pending={runProblem.isPending}
              onRun={() => void execute("run")}
              onSubmit={() => void execute("submit")}
            />
            <p className="text-xs text-muted">
              Submissions run in a separate process with CPU, memory, and time
              limits. This contains accidents, not malicious code.
            </p>
            {runError ? <p className="text-sm text-rose">{runError}</p> : null}
            {result ? (
              <ResultsPanel
                status={result.status}
                cases={result.cases}
                summary={result.summary}
                mistakeType={result.mistake_type}
                error={result.error}
                onClassify={(type) =>
                  addMistake.mutate({ attemptId: result.attempt_id, type })
                }
                onDebrief={() =>
                  setDebrief({
                    attemptId: result.attempt_id,
                    nonce: Date.now(),
                  })
                }
              />
            ) : null}
          </>
        }
        right={
          <TutorPanel
            problemSlug={slug}
            code={code}
            enabled={config.data?.tutor_enabled ?? false}
            debrief={debrief}
          />
        }
      />
    </div>
  );
}
