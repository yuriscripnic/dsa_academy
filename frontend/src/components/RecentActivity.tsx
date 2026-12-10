import { Link } from "react-router-dom";

import type { RecentAttempt } from "../api/types";
import { EmptyState } from "./EmptyState";

export function RecentActivity({ attempts }: { attempts: RecentAttempt[] }) {
  if (attempts.length === 0) {
    return (
      <EmptyState
        title="No attempts yet"
        body="Open a challenge and run your first solution."
      />
    );
  }
  return (
    <section className="rounded-xl border border-white/10 bg-panel p-5">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
        Recent activity
      </h2>
      <ul className="mt-3 space-y-2 text-sm">
        {attempts.map((attempt) => (
          <li key={attempt.id} className="flex items-center justify-between gap-3">
            <Link to={`/problems/${attempt.problem_slug}`} className="hover:text-gold">
              {attempt.problem_title}
            </Link>
            <span className="text-muted">
              {attempt.status} · {attempt.passed}/{attempt.total}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
