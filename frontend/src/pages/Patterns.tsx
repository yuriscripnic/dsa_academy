import { Link } from "react-router-dom";

import { EmptyState } from "../components/EmptyState";
import { PatternCard } from "../components/PatternCard";
import { usePatterns, useProblems } from "../hooks/queries";

export function Patterns() {
  const patterns = usePatterns();
  const problems = useProblems();

  if (patterns.isLoading || problems.isLoading) {
    return <p className="text-muted">Loading patterns…</p>;
  }
  if (patterns.isError || problems.isError || !patterns.data || !problems.data) {
    return (
      <EmptyState
        title="Patterns unavailable"
        body="The catalog could not be loaded. Try again shortly."
      />
    );
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Patterns</h1>
      {patterns.data.map((pattern) => {
        const branchProblems = problems.data.filter(
          (problem) => problem.pattern === pattern.slug,
        );
        return (
          <section key={pattern.slug} className="space-y-3">
            <PatternCard pattern={pattern} />
            <ul className="divide-y divide-white/5 rounded-xl border border-white/10">
              {branchProblems.map((problem) => (
                <li
                  key={problem.slug}
                  className="flex items-center justify-between gap-4 px-4 py-3"
                >
                  <Link
                    to={`/problems/${problem.slug}`}
                    className="font-medium hover:text-gold"
                  >
                    {problem.title}
                  </Link>
                  <span className="text-xs text-muted">
                    {problem.difficulty} · {problem.mastery_state} ·{" "}
                    {problem.estimated_minutes} min
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
