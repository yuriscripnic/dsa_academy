import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import type { Example } from "../api/types";

interface ProblemStatementProps {
  statement: string;
  examples: Example[];
  meta: {
    title: string;
    difficulty: string;
    estimated_minutes: number;
    function_name: string;
  };
}

export function ProblemStatement({
  statement,
  examples,
  meta,
}: ProblemStatementProps) {
  return (
    <article className="space-y-4 rounded-xl border border-white/10 bg-panel p-5">
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <span className="rounded-full border border-white/10 px-2 py-0.5">
          {meta.difficulty}
        </span>
        <span>{meta.estimated_minutes} min</span>
      </div>
      <h1 className="text-2xl font-semibold">{meta.title}</h1>
      <div className="space-y-3 text-sm leading-relaxed text-parchment">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{statement}</ReactMarkdown>
      </div>
      <div className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Examples
        </h2>
        {examples.map((example, index) => (
          <div
            key={index}
            className="rounded-lg border border-white/10 bg-ink/60 p-3 text-xs"
          >
            <p className="font-medium text-gold">Example {index + 1}</p>
            <pre className="mt-1 whitespace-pre-wrap text-muted">
              {JSON.stringify(example.args)} → {JSON.stringify(example.expected)}
            </pre>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">
        Implement <code>{meta.function_name}</code> in the editor.
      </p>
    </article>
  );
}
