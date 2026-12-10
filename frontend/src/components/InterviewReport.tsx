import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function InterviewReport({ report }: { report: string }) {
  return (
    <section className="rounded-xl border border-white/10 bg-panel p-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
        Interview report
      </h2>
      <div className="mt-2 space-y-3 text-sm leading-relaxed text-parchment">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{report}</ReactMarkdown>
      </div>
    </section>
  );
}
