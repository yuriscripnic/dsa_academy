import { useEffect, useRef, useState } from "react";

import type {
  PlaygroundStageDetail,
  PlaygroundStageProgress,
  PlaygroundTraceResponse,
} from "../../api/types";
import { useTracePlaygroundStage } from "../../hooks/playground";
import { GraphVisualizer } from "./GraphVisualizer";
import { HeapVisualizer } from "./HeapVisualizer";
import { TracePlayer } from "./TracePlayer";
import { TreeVisualizer } from "./TreeVisualizer";

type PanelState = {
  resetKey: number;
  selectedId: string;
  customArgs: string;
  response: PlaygroundTraceResponse | null;
  inputError: string | null;
  requestError: string | null;
};

function defaultScenarioId(stage: PlaygroundStageDetail): string {
  return stage.scenarios[0]?.id ?? "custom";
}

function defaultCustomArgs(
  stage: PlaygroundStageDetail,
  scenarioId: string,
): string {
  const scenario = stage.scenarios.find((item) => item.id === scenarioId);
  const args = scenario?.args ?? stage.examples[0]?.args ?? [];
  return JSON.stringify(args, null, 2);
}

function initialPanelState(
  stage: PlaygroundStageDetail,
  resetKey: number,
): PanelState {
  const selectedId = defaultScenarioId(stage);
  return {
    resetKey,
    selectedId,
    customArgs: selectedId === "custom" ? defaultCustomArgs(stage, "") : "",
    response: null,
    inputError: null,
    requestError: null,
  };
}

export function TracePanel({
  stage,
  code,
  resetKey,
  onProgress,
  onScenarioChange,
}: {
  stage: PlaygroundStageDetail;
  code: string;
  resetKey: number;
  onProgress: (progress: PlaygroundStageProgress) => void;
  onScenarioChange?: (id: string | null) => void;
}) {
  const trace = useTracePlaygroundStage(stage.project_slug, stage.slug);
  const [panel, setPanel] = useState<PanelState>(() =>
    initialPanelState(stage, resetKey),
  );
  const requestIdRef = useRef(0);
  const activeRef = useRef(true);
  const resetKeyRef = useRef(resetKey);

  useEffect(() => {
    activeRef.current = true;
    resetKeyRef.current = resetKey;
    return () => {
      activeRef.current = false;
    };
  }, [resetKey]);

  if (stage.visualization === null) {
    return null;
  }

  const synced = panel.resetKey === resetKey;
  const current = synced ? panel : initialPanelState(stage, resetKey);
  const { selectedId, customArgs, response, inputError, requestError } =
    current;

  const updatePanel = (patch: Partial<Omit<PanelState, "resetKey">>) => {
    setPanel((prev) => {
      const base =
        prev.resetKey === resetKey
          ? prev
          : initialPanelState(stage, resetKey);
      return { ...base, ...patch };
    });
  };

  const handleScenarioChange = (value: string) => {
    onScenarioChange?.(value === "custom" ? null : value);
    if (value === "custom") {
      updatePanel({
        selectedId: value,
        customArgs: defaultCustomArgs(stage, selectedId),
        inputError: null,
      });
      return;
    }
    updatePanel({ selectedId: value, inputError: null });
  };

  const handleTrace = async () => {
    let payload: { code: string; scenarioId?: string; args?: unknown[] };
    if (selectedId === "custom") {
      let parsed: unknown;
      try {
        parsed = JSON.parse(customArgs);
      } catch {
        updatePanel({
          response: null,
          inputError: "Input must be a JSON array of arguments.",
          requestError: null,
        });
        return;
      }
      if (!Array.isArray(parsed)) {
        updatePanel({
          response: null,
          inputError: "Input must be a JSON array of arguments.",
          requestError: null,
        });
        return;
      }
      payload = { code, args: parsed };
    } else {
      payload = { code, scenarioId: selectedId };
    }
    updatePanel({ response: null, inputError: null, requestError: null });
    const capturedResetKey = resetKey;
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const canApply = () =>
      activeRef.current &&
      resetKeyRef.current === capturedResetKey &&
      requestIdRef.current === requestId;
    try {
      const next = await trace.mutateAsync(payload);
      if (!canApply()) return;
      updatePanel({ response: next, requestError: null });
      onProgress(next.progress);
    } catch (err) {
      if (!canApply()) return;
      updatePanel({
        requestError: err instanceof Error ? err.message : "Trace failed.",
      });
    }
  };

  return (
    <section
      data-testid="trace-panel"
      className="space-y-3 rounded-xl border border-white/10 bg-panel p-4"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
        Execution trace
      </h2>
      <div className="space-y-2">
        <select
          aria-label="Scenario"
          value={selectedId}
          onChange={(event) => handleScenarioChange(event.target.value)}
          className="w-full rounded-lg border border-white/15 bg-ink px-3 py-2 text-sm"
        >
          {stage.scenarios.map((scenario) => (
            <option key={scenario.id} value={scenario.id}>
              {scenario.title}
            </option>
          ))}
          <option value="custom">Custom JSON</option>
        </select>
        {selectedId === "custom" ? (
          <textarea
            aria-label="Custom input (JSON array)"
            value={customArgs}
            onChange={(event) => {
              const value = event.target.value;
              updatePanel({ customArgs: value });
            }}
            rows={5}
            className="w-full rounded-lg border border-white/15 bg-ink px-3 py-2 font-mono text-xs"
          />
        ) : null}
        <button
          type="button"
          onClick={() => void handleTrace()}
          disabled={trace.isPending}
          className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-ink disabled:opacity-40"
        >
          Trace
        </button>
      </div>
      {inputError ? (
        <p role="alert" className="text-sm text-rose">
          {inputError}
        </p>
      ) : null}
      {requestError ? (
        <p role="alert" className="text-sm text-rose">
          {requestError}
        </p>
      ) : null}
      {response && response.status === "error" ? (
        <p role="alert" className="text-sm text-rose">
          {`Trace failed: ${
            response.error
              ? `${response.error.type}: ${response.error.message}`
              : "Execution failed."
          }`}
        </p>
      ) : null}
      {response && response.status === "timeout" ? (
        <p role="alert" className="text-sm text-rose">
          Trace timed out.
        </p>
      ) : null}
      {response && response.status === "ok" ? (
        <TracePlayer
          events={response.events}
          truncated={response.truncated}
          eventLimit={response.event_limit}
          renderAt={(event) => {
            const payload = response.visualization;
            if (stage.visualization === "graph") {
              return payload?.graph ? (
                <GraphVisualizer graph={payload.graph} event={event} />
              ) : null;
            }
            if (stage.visualization === "tree") {
              return payload?.tree ? (
                <TreeVisualizer tree={payload.tree} event={event} />
              ) : null;
            }
            if (stage.visualization === "heap") {
              return <HeapVisualizer event={event} />;
            }
            return null;
          }}
        />
      ) : null}
    </section>
  );
}
