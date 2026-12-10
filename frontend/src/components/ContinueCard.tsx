import { Link } from "react-router-dom";

import { EmptyState } from "./EmptyState";

export function ContinueCard({ problemSlug }: { problemSlug: string | null }) {
  if (!problemSlug) {
    return (
      <EmptyState
        title="Nothing queued"
        body="Every available challenge is mastered. Choose one to review."
      />
    );
  }
  return (
    <section className="rounded-xl border border-gold/30 bg-gold/5 p-5">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-gold">
        Continue
      </h2>
      <Link
        to={`/problems/${problemSlug}`}
        className="mt-2 block text-lg font-semibold hover:underline"
      >
        {problemSlug}
      </Link>
      <p className="mt-1 text-sm text-muted">Pick up where the curriculum left off.</p>
    </section>
  );
}
