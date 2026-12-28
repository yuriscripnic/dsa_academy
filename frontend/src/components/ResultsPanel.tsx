import type { CaseResult, RunError, RunSummary } from "../api/types";
import { MistakePicker } from "./MistakePicker";

interface ResultsPanelProps {
  status: string;
  cases: CaseResult[];
  summary: RunSummary;
  mistakeType?: string | null;
  onClassify?: (type: string) => void;
  onDebrief?: () => void;
  error?: RunError | null;
}

export function ResultsPanel({
  status,
  cases,
  summary,
  mistakeType,
  onClassify,
  onDebrief,
  error,
}: ResultsPanelProps) {
  return (
    <section className="min-w-0 space-y-3 rounded-xl border border-white/10 bg-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className={status === "passed" ? "text-emerald" : "text-rose"}>
          {status}
        </span>
        <span className="text-muted">
          {summary.passed}/{summary.total} passed · {summary.duration_ms} ms
        </span>
      </div>
      {error ? (
        <div className="max-h-64 overflow-y-auto rounded-lg border border-rose/40 bg-rose/10 px-3 py-2 text-sm">
          <p className="font-medium text-rose">{error.type}</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-muted">
            {error.message}
          </p>
          {error.traceback ? (
            <pre
              data-testid="error-traceback"
              className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-muted"
            >
              {error.traceback}
            </pre>
          ) : null}
        </div>
      ) : null}
      {onDebrief ? (
        <button
          type="button"
          onClick={onDebrief}
          className="touch-target-y rounded-lg border border-white/15 px-3 py-2 text-sm hover:border-gold hover:text-gold"
        >
          Debrief with mentor
        </button>
      ) : null}
      <ul className="space-y-2">
        {cases.map((testCase) => (
          <li
            key={testCase.name}
            data-testid={`case-${testCase.name}`}
            className="min-w-0 rounded-lg border border-white/5 px-3 py-2 text-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 break-words">{testCase.name}</span>
              <span className={testCase.passed ? "text-emerald" : "text-rose"}>
                {testCase.passed ? "pass" : "fail"}
              </span>
              <span className="text-muted">{testCase.duration_ms} ms</span>
            </div>
            {testCase.visible ? (
              <div className="mt-1 max-h-64 space-y-1 overflow-y-auto text-xs text-muted">
                <p className="break-words whitespace-pre-wrap">
                  Expected: {JSON.stringify(testCase.expected)}
                </p>
                <p className="break-words whitespace-pre-wrap">
                  Actual: {JSON.stringify(testCase.actual)}
                </p>
                {testCase.error_type ? (
                  <p className="break-words whitespace-pre-wrap text-rose">
                    {testCase.error_type}: {testCase.error_message}
                  </p>
                ) : null}
                {testCase.traceback ? (
                  <pre
                    data-testid={`case-traceback-${testCase.name}`}
                    className="max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-muted"
                  >
                    {testCase.traceback}
                  </pre>
                ) : null}
              </div>
            ) : (
              <p className="mt-1 text-xs text-muted">
                hidden {testCase.error_type ? `· ${testCase.error_type}` : "test"}
              </p>
            )}
          </li>
        ))}
      </ul>
      {onClassify && status !== "passed" ? (
        <MistakePicker selected={mistakeType ?? null} onSelect={onClassify} />
      ) : null}
    </section>
  );
}
