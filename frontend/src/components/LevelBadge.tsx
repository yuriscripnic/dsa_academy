export function LevelBadge({ level }: { level: number }) {
  return (
    <span className="inline-flex items-center rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-sm font-semibold text-gold">
      Level {level}
    </span>
  );
}
