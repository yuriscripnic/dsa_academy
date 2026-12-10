import type { CaseResult, RunSummary } from "../api/types";
import { MistakePicker } from "./MistakePicker";

interface ResultsPanelProps {
  status: string;
  cases: CaseResult[];
  summary: RunSummary;
  mistakeType: string | null;
  onClassify: (type: string) => void;
  onDebrief?: () => void;
}

export function ResultsPanel({
  status,
  cases,
  summary,
  mistakeType,
  onClassify,
  onDebrief,
}: ResultsPanelProps) {
  return (
    <section className="space-y-3 rounded-xl border border-white/10 bg-panel p-4">
      <div className="flex items-center justify-between text-sm">
        <span className={status === "passed" ? "text-emerald" : "text-rose"}>
          {status}
        </span>
        <span className="text-muted">
          {summary.passed}/{summary.total} passed · {summary.duration_ms} ms
        </span>
      </div>
      {onDebrief ? (
        <button
          type="button"
          onClick={onDebrief}
          className="rounded-lg border border-white/15 px-3 py-2 text-sm hover:border-gold hover:text-gold"
        >
          Debrief with mentor
        </button>
      ) : null}
      <ul className="space-y-2">
        {cases.map((testCase) => (
          <li
            key={testCase.name}
            data-testid={`case-${testCase.name}`}
            className="rounded-lg border border-white/5 px-3 py-2 text-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <span>{testCase.name}</span>
              <span className={testCase.passed ? "text-emerald" : "text-rose"}>
                {testCase.passed ? "pass" : "fail"}
              </span>
              <span className="text-muted">{testCase.duration_ms} ms</span>
            </div>
            {testCase.visible ? (
              <div className="mt-1 space-y-1 text-xs text-muted">
                <p>Expected: {JSON.stringify(testCase.expected)}</p>
                <p>Actual: {JSON.stringify(testCase.actual)}</p>
                {testCase.error_type ? (
                  <p className="text-rose">
                    {testCase.error_type}: {testCase.error_message}
                  </p>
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
      {status !== "passed" ? (
        <MistakePicker selected={mistakeType} onSelect={onClassify} />
      ) : null}
    </section>
  );
}
