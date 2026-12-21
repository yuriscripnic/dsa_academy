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
import { useDeviceLayout } from "../../hooks/useDeviceLayout";
import { CodeEditor } from "../CodeEditor";
import { EmptyState } from "../EmptyState";
import { HintLadder } from "../HintLadder";
import { ResultsPanel } from "../ResultsPanel";
import { RunControls } from "../RunControls";
import { ViewTabs } from "../ViewTabs";
import type { ViewTab } from "../ViewTabs";
import { ComparisonPanel } from "./ComparisonPanel";
import { PlaygroundTutorPanel } from "./PlaygroundTutorPanel";
import { StageBrief } from "./StageBrief";
import { TracePanel } from "./TracePanel";

type WorkspaceTab = "learn" | "code" | "visualize" | "compare";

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
  const layout = useDeviceLayout();
  const isCompact = layout === "phone" || layout === "tablet-portrait";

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
  const [tab, setTab] = useState<WorkspaceTab>("learn");
  const [editorFocused, setEditorFocused] = useState(false);
  const [runNonce, setRunNonce] = useState(0);
  const requestIdRef = useRef(0);

  const badge = progressBadge(progress);
  const hintError = revealHint.error
    ? revealHint.error instanceof Error
      ? revealHint.error.message
      : "Could not reveal hint."
    : null;

  const hasVisualization = stage.visualization !== null;
  const hasComparison = stage.comparison.length > 0;

  const tabs: ViewTab<WorkspaceTab>[] = [
    { id: "learn", label: "Learn" },
    { id: "code", label: "Code" },
    ...(hasVisualization
      ? [{ id: "visualize" as const, label: "Visualize" }]
      : []),
    ...(hasComparison ? [{ id: "compare" as const, label: "Compare" }] : []),
  ];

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
      setRunNonce((value) => value + 1);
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
    setRunNonce(0);
    setError(null);
    setRestored(false);
    setScenarioId(initialScenarioId(stage));
    setResetKey((value) => value + 1);
  };

  const resultsNode = result ? (
    <ResultsPanel
      status={result.status}
      cases={result.cases}
      summary={result.summary}
      error={result.error}
    />
  ) : null;
  const resultsKey = result ? `${resetKey}-${runNonce}` : null;

  const codeEditor = (
    <CodeEditor
      value={code}
      onChange={setCode}
      disabled={runStage.isPending}
      title={stage.title}
      focused={editorFocused}
      onFocusedChange={setEditorFocused}
      onRun={() => void execute("run")}
      onSubmit={() => void execute("submit")}
      pending={runStage.isPending}
      results={resultsNode}
      resultsKey={resultsKey}
    />
  );

  const runRow = (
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
  );

  const disclaimer = (
    <p className="text-xs text-muted">
      Submissions run in a separate process with CPU, memory, and time limits.
      This contains accidents, not malicious code.
    </p>
  );

  const errors = (
    <>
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
    </>
  );

  const restoreNotice = restored ? (
    <div
      data-testid="restore-notice"
      className="rounded-lg border border-white/10 bg-panel px-3 py-2 text-xs text-muted"
    >
      Restored your last code for this stage.
    </div>
  ) : null;

  const inlineResults =
    result && !editorFocused ? (
      <ResultsPanel
        status={result.status}
        cases={result.cases}
        summary={result.summary}
        error={result.error}
      />
    ) : null;

  const briefPanel = <StageBrief stage={stage} />;
  const hintsPanel = (
    <HintLadder
      hints={stage.hints}
      referenceRevealed={stage.reference_revealed}
      referenceCode={stage.reference_code}
      onReveal={(level) => revealHint.mutate(level)}
      onRevealReference={() => revealHint.mutate(5)}
    />
  );
  const tutorPanel = (
    <PlaygroundTutorPanel
      projectSlug={projectSlug}
      stageSlug={stageSlug}
      code={code}
      scenarioId={scenarioId}
    />
  );

  const header = (
    <>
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
    </>
  );

  if (isCompact) {
    return (
      <div className="space-y-4">
        {header}
        <ViewTabs
          ariaLabel="Stage workspace"
          tabs={tabs}
          active={tab}
          onChange={setTab}
        />
        <div hidden={tab !== "learn"} className="space-y-4">
          {briefPanel}
          {hintsPanel}
          {tutorPanel}
        </div>
        <div hidden={tab !== "code"} className="min-w-0 space-y-4">
          {restoreNotice}
          {codeEditor}
          {runRow}
          {disclaimer}
          {errors}
          {inlineResults}
        </div>
        {hasVisualization ? (
          <div hidden={tab !== "visualize"} className="min-w-0">
            <TracePanel
              stage={stage}
              code={code}
              resetKey={resetKey}
              onProgress={(progress) => setProgress(progress)}
              onScenarioChange={setScenarioId}
            />
          </div>
        ) : null}
        {hasComparison ? (
          <div hidden={tab !== "compare"}>
            <ComparisonPanel stage={stage} />
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {header}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="space-y-4">
          {briefPanel}
          {hintsPanel}
          {tutorPanel}
        </div>
        <div key={`${stageSlug}-${resetKey}`} className="min-w-0 space-y-4">
          {restoreNotice}
          <div
            className={hasVisualization ? "grid gap-4 lg:grid-cols-2" : undefined}
          >
            <div className="min-w-0 space-y-4">
              {codeEditor}
              {runRow}
              {disclaimer}
              {errors}
              {inlineResults}
            </div>
            {hasVisualization ? (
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
          {hasComparison ? <ComparisonPanel stage={stage} /> : null}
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
