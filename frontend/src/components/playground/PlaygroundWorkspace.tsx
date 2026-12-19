import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import type {
  PlaygroundRunResponse,
  PlaygroundStageProgress,
} from "../../api/types";
import {
  usePlaygroundStage,
  useRevealPlaygroundHint,
  useRunPlaygroundStage,
} from "../../hooks/playground";
import { CodeEditor } from "../CodeEditor";
import { EmptyState } from "../EmptyState";
import { HintLadder } from "../HintLadder";
import { ResultsPanel } from "../ResultsPanel";
import { RunControls } from "../RunControls";
import { StageBrief } from "./StageBrief";

function progressBadge(progress: PlaygroundStageProgress) {
  if (progress.independent_completed) {
    return { label: "Independent", tone: "border-emerald/40 text-emerald" };
  }
  if (progress.completed) {
    return { label: "Completed", tone: "border-emerald/40 text-emerald" };
  }
  return { label: "In progress", tone: "border-white/10 text-muted" };
}

export function PlaygroundWorkspace({
  projectSlug,
  stageSlug,
}: {
  projectSlug: string;
  stageSlug: string;
}) {
  const stage = usePlaygroundStage(projectSlug, stageSlug);
  const revealHint = useRevealPlaygroundHint(projectSlug, stageSlug);
  const runStage = useRunPlaygroundStage(projectSlug, stageSlug);

  const [code, setCode] = useState("");
  const [initializedSlug, setInitializedSlug] = useState<string | null>(null);
  const [progress, setProgress] = useState<PlaygroundStageProgress | null>(
    null,
  );
  const [result, setResult] = useState<PlaygroundRunResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    setInitializedSlug(null);
    setCode("");
    setProgress(null);
    setResult(null);
    setError(null);
    setRestored(false);
    setResetKey((value) => value + 1);
  }, [stageSlug]);

  useEffect(() => {
    const data = stage.data;
    if (!data || initializedSlug === stageSlug) {
      return;
    }
    const lastCode = data.last_code;
    const hasLastCode =
      typeof lastCode === "string" && lastCode.trim().length > 0;
    setCode(hasLastCode ? lastCode : data.starter_code);
    setRestored(hasLastCode);
    setProgress(data.progress);
    setInitializedSlug(stageSlug);
  }, [stage.data, stageSlug, initializedSlug]);

  if (stage.isLoading) {
    return <p className="text-muted">Loading stage…</p>;
  }
  if (stage.isError || !stage.data) {
    return (
      <EmptyState
        title="Stage unavailable"
        body="This playground stage could not be loaded. Return to the project."
      />
    );
  }
  if (initializedSlug !== stageSlug) {
    return <p className="text-muted">Loading stage…</p>;
  }

  const data = stage.data;
  const badge = progressBadge(progress ?? data.progress);

  const execute = async (mode: "run" | "submit") => {
    setError(null);
    try {
      const response = await runStage.mutateAsync({ code, mode });
      setResult(response);
      setProgress(response.progress);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Execution failed.");
    }
  };

  const resetTemplate = () => {
    setCode(data.starter_code);
    setResult(null);
    setError(null);
    setRestored(false);
    setResetKey((value) => value + 1);
  };

  return (
    <div className="space-y-4">
      <Link
        to={`/playground/${projectSlug}`}
        className="text-sm text-muted hover:text-parchment"
      >
        ← {data.project_title}
      </Link>
      <header className="space-y-3 rounded-xl border border-white/10 bg-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs text-muted">Stage {data.order}</p>
            <h1 className="text-2xl font-semibold">{data.title}</h1>
          </div>
          <span
            data-testid="stage-progress-badge"
            className={`rounded-full border px-2 py-0.5 text-xs ${badge.tone}`}
          >
            {badge.label}
          </span>
        </div>
        {data.prev_stage_slug || data.next_stage_slug ? (
          <nav className="flex items-center justify-between gap-2 text-sm">
            {data.prev_stage_slug ? (
              <Link
                aria-label="Previous stage"
                to={`/playground/${projectSlug}/stages/${data.prev_stage_slug}`}
                className="text-muted hover:text-parchment"
              >
                ← Previous stage
              </Link>
            ) : (
              <span />
            )}
            {data.next_stage_slug ? (
              <Link
                aria-label="Next stage"
                to={`/playground/${projectSlug}/stages/${data.next_stage_slug}`}
                className="text-muted hover:text-parchment"
              >
                Next stage →
              </Link>
            ) : null}
          </nav>
        ) : null}
      </header>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="space-y-4">
          <StageBrief stage={data} />
          <HintLadder
            hints={data.hints}
            referenceRevealed={data.reference_revealed}
            referenceCode={data.reference_code}
            onReveal={(level) => revealHint.mutate(level)}
            onRevealReference={() => revealHint.mutate(5)}
          />
        </div>
        <div key={`${stageSlug}-${resetKey}`} className="min-w-0 space-y-4">
          {restored ? (
            <div
              data-testid="restore-notice"
              className="rounded-lg border border-white/10 bg-panel px-3 py-2 text-xs text-muted"
            >
              Restored your last code for this stage.
            </div>
          ) : null}
          <CodeEditor
            value={code}
            onChange={setCode}
            disabled={runStage.isPending}
          />
          <div className="flex flex-wrap items-center gap-3">
            <RunControls
              pending={runStage.isPending}
              onRun={() => void execute("run")}
              onSubmit={() => void execute("submit")}
            />
            <button
              type="button"
              onClick={resetTemplate}
              className="rounded-lg border border-white/15 px-4 py-2 text-sm hover:border-gold hover:text-gold"
            >
              Reset template
            </button>
          </div>
          <p className="text-xs text-muted">
            Submissions run in a separate process with CPU, memory, and time
            limits. This contains accidents, not malicious code.
          </p>
          {error ? (
            <p role="alert" className="text-sm text-rose">
              {error}
            </p>
          ) : null}
          {result ? (
            <ResultsPanel
              status={result.status}
              cases={result.cases}
              summary={result.summary}
              error={result.error}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
