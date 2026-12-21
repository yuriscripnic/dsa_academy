import ReactMarkdown from "react-markdown";
import { Link } from "react-router-dom";
import remarkGfm from "remark-gfm";

import type { PlaygroundStageSummary } from "../../api/types";
import { usePlaygroundProject } from "../../hooks/playground";
import { EmptyState } from "../EmptyState";

function ChipGroup({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) {
    return null;
  }
  return (
    <div className="space-y-1">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
      </h3>
      <div className="flex flex-wrap gap-2">
        {items.map((item, index) => (
          <span
            key={`${index}-${item}`}
            className="rounded-full border border-white/10 bg-ink/60 px-2 py-0.5 text-xs text-parchment"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

function stageStatus(stage: PlaygroundStageSummary) {
  if (stage.progress.independent_completed) {
    return { label: "Independent", tone: "border-emerald/40 text-emerald" };
  }
  if (stage.progress.completed) {
    return { label: "Completed", tone: "border-emerald/40 text-emerald" };
  }
  return { label: "Not started", tone: "border-white/10 text-muted" };
}

export function PlaygroundProjectView({ projectSlug }: { projectSlug: string }) {
  const project = usePlaygroundProject(projectSlug);
  if (project.isLoading) {
    return <p className="text-muted">Loading playground…</p>;
  }
  if (project.isError || !project.data) {
    return (
      <EmptyState
        title="Project unavailable"
        body="This playground project could not be loaded. Return to the playground."
      />
    );
  }

  const data = project.data;
  const stages = [...data.stages].sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-6">
      <Link to="/playground" className="text-sm text-muted hover:text-parchment">
        ← Back to playground
      </Link>
      <header className="space-y-3 rounded-xl border border-white/10 bg-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span className="rounded-full border border-white/10 px-2 py-0.5">
            {data.domain}
          </span>
          <span>
            {data.difficulty} · {data.estimated_minutes} min
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">{data.title}</h1>
          {data.completed ? (
            <span className="rounded-full border border-emerald/40 px-2 py-0.5 text-xs text-emerald">
              Completed
            </span>
          ) : data.resume_stage_slug ? (
            <Link
              to={`/playground/${data.slug}/stages/${data.resume_stage_slug}`}
              className="rounded-full border border-gold/50 px-3 py-1 text-sm font-medium text-gold hover:bg-gold/10"
            >
              Resume
            </Link>
          ) : null}
        </div>
        <p className="text-sm text-muted">{data.short_description}</p>
      </header>

      <section className="space-y-3 rounded-xl border border-white/10 bg-panel p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Overview
        </h2>
        <div className="space-y-3 text-sm leading-relaxed text-parchment">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {data.overview}
          </ReactMarkdown>
        </div>
      </section>

      <section className="space-y-3 rounded-xl border border-white/10 bg-panel p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Objectives
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-parchment">
          {data.objectives.map((objective, index) => (
            <li key={`${index}-${objective}`}>{objective}</li>
          ))}
        </ul>
      </section>

      <section className="grid gap-4 rounded-xl border border-white/10 bg-panel p-5 md:grid-cols-3">
        <ChipGroup label="Related patterns" items={data.related_patterns} />
        <ChipGroup label="Algorithms" items={data.algorithms} />
        <ChipGroup label="Prerequisites" items={data.prerequisites} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Stages</h2>
        <ol className="space-y-3">
          {stages.map((stage) => {
            const status = stageStatus(stage);
            return (
              <li key={stage.slug} data-testid="stage-card">
                <Link
                  to={`/playground/${data.slug}/stages/${stage.slug}`}
                  className="touch-target-y flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-panel p-4 transition hover:border-gold/50"
                >
                  <span className="flex items-center gap-3">
                    <span className="text-xs tabular-nums text-muted">
                      {stage.order}
                    </span>
                    <span className="font-medium">{stage.title}</span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-xs ${status.tone}`}
                  >
                    {status.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
