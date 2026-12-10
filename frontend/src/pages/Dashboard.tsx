import { ContinueCard } from "../components/ContinueCard";
import { EmptyState } from "../components/EmptyState";
import { LevelBadge } from "../components/LevelBadge";
import { PatternCard } from "../components/PatternCard";
import { RecentActivity } from "../components/RecentActivity";
import { StreakPill } from "../components/StreakPill";
import { XPBar } from "../components/XPBar";
import { useDashboard } from "../hooks/queries";
import { titleCase } from "../lib/format";

export function Dashboard() {
  const { data, isLoading, isError, error } = useDashboard();

  if (isLoading) {
    return <p className="text-muted">Loading dashboard…</p>;
  }
  if (isError || !data) {
    return (
      <EmptyState
        title="Dashboard unavailable"
        body={error instanceof Error ? error.message : "Try again shortly."}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <LevelBadge level={data.profile.level} />
          <h1 className="text-2xl font-semibold">Dashboard</h1>
        </div>
        <StreakPill
          current={data.profile.current_streak}
          longest={data.profile.longest_streak}
        />
      </div>

      <XPBar
        level={data.profile.level}
        xpIntoLevel={data.profile.xp_into_level}
        xpForNext={data.profile.xp_for_next}
      />

      <section className="grid gap-4 md:grid-cols-2">
        {data.patterns.map((pattern) => (
          <PatternCard key={pattern.slug} pattern={pattern} />
        ))}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <ContinueCard problemSlug={data.continue_problem} />
        <RecentActivity attempts={data.recent_attempts} />
      </div>

      {data.weakest_pattern ? (
        <p className="text-sm text-muted">
          Weakest pattern right now:{" "}
          <span className="text-rose">{titleCase(data.weakest_pattern)}</span>
        </p>
      ) : null}
    </div>
  );
}
