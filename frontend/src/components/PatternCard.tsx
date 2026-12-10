import type { PatternSummary } from "../api/types";

export function PatternCard({ pattern }: { pattern: PatternSummary }) {
  const percent = pattern.total_problems
    ? Math.round((100 * pattern.mastered) / pattern.total_problems)
    : 0;
  return (
    <article className="rounded-xl border border-white/10 bg-panel p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold text-parchment">{pattern.title}</h2>
        <span className="text-sm text-muted">
          {pattern.mastered}/{pattern.total_problems} mastered
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-muted">{pattern.description}</p>
      {pattern.notes.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs text-muted">
          {pattern.notes.slice(0, 3).map((note) => (
            <li key={note} className="flex gap-2">
              <span aria-hidden="true" className="text-emerald">•</span>
              <span>{note}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-emerald" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-3 text-xs text-muted">
        {pattern.solved_with_hints} with hints · {pattern.in_progress} in progress ·{" "}
        {pattern.average_hint_level.toFixed(1)} avg hint
      </p>
    </article>
  );
}
