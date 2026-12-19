import { useRef, useState } from "react";
import { Link } from "react-router-dom";

import type {
  PlaygroundRunResponse,
  PlaygroundStageDetail,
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
import { ComparisonPanel } from "./ComparisonPanel";
import { PlaygroundTutorPanel } from "./PlaygroundTutorPanel";
import { StageBrief } from "./StageBrief";
import { TracePanel } from "./TracePanel";

function progressBadge(progress: PlaygroundStageProgress) {
  if (progress.independent_completed) {
    return { label: "Independent", tone: "border-emerald/40 text-emerald" };
  }
  if (progress.completed) {
    return { label: "Completed", tone: "border-emerald/40 text-emerald" };
  }
  return { label: "In progress", tone: "border-white/10 text-muted" };
}

function hasLastCode(stage: PlaygroundStageDetail): boolean {
  const lastCode = stage.last_code;
  return typeof lastCode === "string" && lastCode.trim().length > 0;
}

function initialCode(stage: PlaygroundStageDetail): string {
  return hasLastCode(stage) && stage.last_code
    ? stage.last_code
    : stage.starter_code;
}

function initialScenarioId(stage: PlaygroundStageDetail): string | null {
  return stage.scenarios[0]?.id ?? null;
}

function WorkspaceContent({
  projectSlug,
  stageSlug,
  stage,
}: {
  projectSlug: string;
  stageSlug: string;
  stage: PlaygroundStageDetail;
}) {
  const revealHint = useRevealPlaygroundHint(projectSlug, stageSlug);
  const runStage = useRunPlaygroundStage(projectSlug, stageSlug);

  const [code, setCode] = useState(() => initialCode(stage));
  const [progress, setProgress] = useState<PlaygroundStageProgress>(
    stage.progress,
  );
  const [result, setResult] = useState<PlaygroundRunResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState(() => hasLastCode(stage));
  const [resetKey, setResetKey] = useState(0);
  const [scenarioId, setScenarioId] = useState<string | null>(() =>
    initialScenarioId(stage),
  );
  const requestIdRef = useRef(0);

  const badge = progressBadge(progress);
  const hintError = revealHint.error
    ? revealHint.error instanceof Error
      ? revealHint.error.message
      : "Could not reveal hint."
    : null;

  const execute = async (mode: "run" | "submit") => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setError(null);
    setRestored(false);
    try {
      const response = await runStage.mutateAsync({ code, mode });
      if (requestIdRef.current !== requestId) {
        return;
      }
      setResult(response);
      setProgress(response.progress);
    } catch (err) {
      if (requestIdRef.current !== requestId) {
        return;
      }
      setError(err instanceof Error ? err.message : "Execution failed.");
    }
  };

  const resetTemplate = () => {
    requestIdRef.current += 1;
    setCode(stage.starter_code);
    setResult(null);
    setError(null);
    setRestored(false);
    setScenarioId(initialScenarioId(stage));
    setResetKey((value) => value + 1);
  };

  return (
    <div className="space-y-4">
      <Link
        to={`/playground/${projectSlug}`}
        className="text-sm text-muted hover:text-parchment"
      >
        ← {stage.project_title}
      </Link>
      <header className="space-y-3 rounded-xl border border-white/10 bg-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs text-muted">Stage {stage.order}</p>
            <h1 className="text-2xl font-semibold">{stage.title}</h1>
          </div>
          <span
            data-testid="stage-progress-badge"
            className={`rounded-full border px-2 py-0.5 text-xs ${badge.tone}`}
          >
            {badge.label}
          </span>
        </div>
        {stage.prev_stage_slug || stage.next_stage_slug ? (
          <nav className="flex items-center justify-between gap-2 text-sm">
            {stage.prev_stage_slug ? (
              <Link
                aria-label="Previous stage"
                to={`/playground/${projectSlug}/stages/${stage.prev_stage_slug}`}
                className="text-muted hover:text-parchment"
              >
                ← Previous stage
              </Link>
            ) : (
              <span />
            )}
            {stage.next_stage_slug ? (
              <Link
                aria-label="Next stage"
                to={`/playground/${projectSlug}/stages/${stage.next_stage_slug}`}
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
          <StageBrief stage={stage} />
          <HintLadder
            hints={stage.hints}
            referenceRevealed={stage.reference_revealed}
            referenceCode={stage.reference_code}
            onReveal={(level) => revealHint.mutate(level)}
            onRevealReference={() => revealHint.mutate(5)}
          />
          <PlaygroundTutorPanel
            projectSlug={projectSlug}
            stageSlug={stageSlug}
            code={code}
            scenarioId={scenarioId}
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
          <div
            className={
              stage.visualization !== null
                ? "grid gap-4 xl:grid-cols-2"
                : undefined
            }
          >
            <div className="min-w-0 space-y-4">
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
              {hintError ? (
                <p role="alert" className="text-sm text-rose">
                  {hintError}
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
            {stage.visualization !== null ? (
              <div className="min-w-0">
                <TracePanel
                  stage={stage}
                  code={code}
                  resetKey={resetKey}
                  onProgress={(progress) => setProgress(progress)}
                  onScenarioChange={setScenarioId}
                />
              </div>
            ) : null}
          </div>
          {stage.comparison.length > 0 ? (
            <ComparisonPanel stage={stage} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function PlaygroundWorkspace({
  projectSlug,
  stageSlug,
}: {
  projectSlug: string;
  stageSlug: string;
}) {
  const stage = usePlaygroundStage(projectSlug, stageSlug);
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
  return (
    <WorkspaceContent
      key={`${projectSlug}/${stageSlug}`}
      projectSlug={projectSlug}
      stageSlug={stageSlug}
      stage={stage.data}
    />
  );
}
