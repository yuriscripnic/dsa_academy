interface StreakPillProps {
  current: number;
  longest: number;
}

export function StreakPill({ current, longest }: StreakPillProps) {
  return (
    <div className="flex items-center gap-2 rounded-full border border-white/10 bg-panel px-3 py-1 text-sm">
      <span aria-hidden="true">🔥</span>
      <span className="font-medium text-gold">{current}-day streak</span>
      <span className="text-muted">best {longest}</span>
    </div>
  );
}
