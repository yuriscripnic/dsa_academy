import { useRef, useState } from "react";
import type { ReactNode } from "react";

import type {
  PlaygroundApproachResult,
  PlaygroundComparisonResult,
  PlaygroundStageDetail,
} from "../../api/types";
import { useComparePlaygroundStage } from "../../hooks/playground";

const RUN_OPTIONS = [1, 3, 5, 10];
const SELECT_CLASS =
  "touch-target-y w-full rounded-lg border border-white/15 bg-ink px-3 py-2 text-sm text-parchment";

function defaultApproachB(stage: PlaygroundStageDetail, approachA: string): string {
  const other = stage.comparison.find((approach) => approach.id !== approachA);
  return other?.id ?? approachA;
}

function statusLabel(approach: PlaygroundApproachResult): string {
  const parts: string[] = [];
  if (approach.status !== "ok") parts.push(approach.status);
  if (approach.truncated) parts.push("(truncated)");
  return parts.length > 0 ? parts.join(" ") : "ok";
}

function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "undefined";
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableSerialize(item)).join(",")}]`;
  }
  const record = value as Record<string, unknown>;
  const entries = Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableSerialize(record[key])}`);
  return `{${entries.join(",")}}`;
}

function CompareSelect({
  label,
  value,
  disabled,
  onChange,
  children,
}: {
  label: string;
  value: string | number;
  disabled: boolean;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="space-y-1 text-xs text-muted">
      <span>{label}</span>
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className={SELECT_CLASS}
      >
        {children}
      </select>
    </label>
  );
}

export function ComparisonPanel({ stage }: { stage: PlaygroundStageDetail }) {
  const compare = useComparePlaygroundStage(stage.project_slug, stage.slug);
  const [approachA, setApproachA] = useState(
    () => stage.comparison[0]?.id ?? "",
  );
  const [approachB, setApproachB] = useState(() =>
    defaultApproachB(stage, stage.comparison[0]?.id ?? ""),
  );
  const [datasetId, setDatasetId] = useState(
    () => stage.scenarios[0]?.id ?? "",
  );
  const [runs, setRuns] = useState(5);
  const [response, setResponse] =
    useState<PlaygroundComparisonResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const handleCompare = async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setError(null);
    setResponse(null);
    try {
      const next = await compare.mutateAsync({
        approachA,
        approachB,
        datasetId,
        runs,
      });
      if (requestIdRef.current !== requestId) return;
      setResponse(next);
    } catch (err) {
      if (requestIdRef.current !== requestId) return;
      setError(err instanceof Error ? err.message : "Comparison failed.");
    }
  };

  const sameResult =
    response !== null &&
    response.approaches.length >= 2 &&
    stableSerialize(response.approaches[0].result) ===
      stableSerialize(response.approaches[1].result);

  return (
    <section
      data-testid="comparison-panel"
      className="space-y-3 rounded-xl border border-white/10 bg-panel p-4"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
        Compare approaches
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <CompareSelect
          label="Approach A"
          value={approachA}
          disabled={compare.isPending}
          onChange={setApproachA}
        >
          {stage.comparison.map((approach) => (
            <option key={approach.id} value={approach.id}>
              {approach.title}
            </option>
          ))}
        </CompareSelect>
        <CompareSelect
          label="Approach B"
          value={approachB}
          disabled={compare.isPending}
          onChange={setApproachB}
        >
          {stage.comparison.map((approach) => (
            <option key={approach.id} value={approach.id}>
              {approach.title}
            </option>
          ))}
        </CompareSelect>
        <CompareSelect
          label="Dataset"
          value={datasetId}
          disabled={compare.isPending}
          onChange={setDatasetId}
        >
          {stage.scenarios.map((scenario) => (
            <option key={scenario.id} value={scenario.id}>
              {scenario.title}
            </option>
          ))}
        </CompareSelect>
        <CompareSelect
          label="Runs"
          value={runs}
          disabled={compare.isPending}
          onChange={(value) => setRuns(Number(value))}
        >
          {RUN_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </CompareSelect>
      </div>
      <button
        type="button"
        onClick={() => void handleCompare()}
        disabled={compare.isPending}
        className="touch-target-y rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-ink disabled:opacity-40"
      >
        Compare
      </button>
      {compare.isPending ? (
        <p role="status" className="text-xs text-muted">
          Comparing…
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-rose">
          {error}
        </p>
      ) : null}
      {response ? (
        <div className="space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="py-1 pr-3">Approach</th>
                  <th className="py-1 pr-3">Theory</th>
                  <th className="py-1 pr-3">Measured</th>
                  <th className="py-1 pr-3">Visited</th>
                  <th className="py-1 pr-3">Memory</th>
                  <th className="py-1">Status</th>
                </tr>
              </thead>
              <tbody>
                {response.approaches.map((approach) => (
                  <tr
                    key={approach.id}
                    data-testid={`comparison-row-${approach.id}`}
                    className="border-t border-white/5 align-top"
                  >
                    <td className="py-2 pr-3">{approach.title}</td>
                    <td className="py-2 pr-3">
                      <div>{approach.time_complexity} time</div>
                      <div>{approach.space_complexity} space</div>
                    </td>
                    <td className="py-2 pr-3">
                      <div>
                        <span>{approach.median_ms}</span> ms
                      </div>
                      <div>
                        <span>{approach.median_events}</span> events
                      </div>
                    </td>
                    <td
                      data-testid={`comparison-visited-${approach.id}`}
                      className="py-2 pr-3"
                    >
                      {approach.median_visited}
                    </td>
                    <td
                      data-testid={`comparison-memory-${approach.id}`}
                      className="py-2 pr-3"
                    >
                      {approach.median_memory_kb} KB
                    </td>
                    <td className="py-2">{statusLabel(approach)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p
            data-testid="comparison-verdict"
            className={sameResult ? "text-sm text-emerald" : "text-sm text-rose"}
          >
            {sameResult ? "Same result" : "Different results"}
          </p>
          <p data-testid="comparison-note" className="text-xs text-muted">
            {response.note}
          </p>
        </div>
      ) : null}
    </section>
  );
}
