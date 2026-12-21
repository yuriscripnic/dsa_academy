import { Link } from "react-router-dom";

import type { PlaygroundProjectSummary } from "../../api/types";
import { usePlaygroundProjects } from "../../hooks/playground";
import { EmptyState } from "../EmptyState";
import { PlaygroundProgressPanel } from "./PlaygroundProgressPanel";

function ProjectCard({ project }: { project: PlaygroundProjectSummary }) {
  const linkLabel =
    project.started && !project.completed ? "Resume" : "Open project";
  return (
    <article className="flex flex-col gap-3 rounded-xl border border-white/10 bg-panel p-5">
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <span className="rounded-full border border-white/10 px-2 py-0.5">
          {project.difficulty}
        </span>
        <span>{project.estimated_minutes} min</span>
      </div>
      <div>
        <h3 className="text-lg font-semibold">{project.title}</h3>
        <p className="mt-1 text-sm text-muted">{project.short_description}</p>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        {project.algorithms.map((algorithm) => (
          <span
            key={algorithm}
            className="rounded-full border border-white/10 px-2 py-0.5 text-muted"
          >
            {algorithm}
          </span>
        ))}
      </div>
      <div className="mt-auto flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-xs text-muted">
          <span className="tabular-nums">
            {project.stages_completed}/{project.stages_total}
          </span>
          <span>stages</span>
          {project.completed ? (
            <span className="rounded-full border border-emerald/40 px-2 py-0.5 text-emerald">
              Completed
            </span>
          ) : project.started ? (
            <span className="rounded-full border border-gold/40 px-2 py-0.5 text-gold">
              In progress
            </span>
          ) : null}
        </span>
        <Link
          to={`/playground/${project.slug}`}
          className="touch-target-y inline-flex items-center px-1 text-sm font-medium text-gold hover:underline"
        >
          {linkLabel}
        </Link>
      </div>
    </article>
  );
}

export function PlaygroundCatalog() {
  const projects = usePlaygroundProjects();

  if (projects.isLoading) {
    return <p className="text-muted">Loading playground…</p>;
  }
  if (projects.isError || !projects.data) {
    return (
      <EmptyState
        title="Playground unavailable"
        body="The playground catalog could not be loaded. Try again shortly."
      />
    );
  }

  const domains = Array.from(new Set(projects.data.map((p) => p.domain)));

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Playground</h1>
        <p className="max-w-3xl text-sm text-muted">
          Build real algorithms stage by stage, inspect their execution, and
          see how data structures behave.
        </p>
      </div>
      <PlaygroundProgressPanel />
      {domains.map((domain) => (
        <section key={domain} className="space-y-3">
          <h2 className="text-lg font-semibold text-parchment">{domain}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {projects.data
              .filter((project) => project.domain === domain)
              .map((project) => (
                <ProjectCard key={project.slug} project={project} />
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
