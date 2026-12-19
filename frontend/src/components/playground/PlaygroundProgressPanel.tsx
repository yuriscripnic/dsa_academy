import { usePlaygroundProgress } from "../../hooks/playground";

function StatCard({
  testId,
  value,
  label,
}: {
  testId: string;
  value: string | number;
  label: string;
}) {
  return (
    <div
      data-testid={testId}
      className="rounded-xl border border-white/10 bg-panel p-4"
    >
      <p className="text-lg font-semibold tabular-nums text-parchment">
        {value}
      </p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}

export function PlaygroundProgressPanel() {
  const progress = usePlaygroundProgress();

  if (progress.isLoading) {
    return (
      <p data-testid="progress-loading" className="text-sm text-muted">
        Loading progress…
      </p>
    );
  }
  if (progress.isError) {
    return (
      <p role="alert" className="text-sm text-rose">
        {progress.error instanceof Error
          ? progress.error.message
          : "Playground progress is unavailable."}
      </p>
    );
  }

  const data = progress.data;
  if (!data) {
    return null;
  }
  if (data.total_attempts === 0 && data.stages_completed === 0) {
    return null;
  }

  return (
    <section
      data-testid="playground-progress-summary"
      className="space-y-4 rounded-xl border border-white/10 bg-panel p-5"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
        Your progress
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          testId="progress-stages"
          value={`${data.stages_completed}/${data.stages_total} stages`}
          label="Stages completed"
        />
        <StatCard
          testId="progress-experiments"
          value={data.experiments_executed}
          label="Experiments run"
        />
        <StatCard
          testId="progress-comparisons"
          value={data.comparisons_performed}
          label="Comparisons performed"
        />
        <StatCard
          testId="progress-hints"
          value={data.hints_used}
          label="Hints used"
        />
        <StatCard
          testId="progress-references"
          value={data.reference_views}
          label="References viewed"
        />
        <StatCard
          testId="progress-attempts"
          value={data.total_attempts}
          label="Total attempts"
        />
      </div>
      <ul className="space-y-1 text-sm text-parchment">
        {data.projects.map((project) => (
          <li key={project.slug} data-testid={`progress-project-${project.slug}`}>
            {project.title}: {project.stages_completed}/{project.stages_total}
          </li>
        ))}
      </ul>
    </section>
  );
}
