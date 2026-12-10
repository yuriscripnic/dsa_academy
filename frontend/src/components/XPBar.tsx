interface XPBarProps {
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
}

export function XPBar({ level, xpIntoLevel, xpForNext }: XPBarProps) {
  const total = xpIntoLevel + xpForNext;
  const percent = total > 0 ? Math.round((100 * xpIntoLevel) / total) : 0;
  return (
    <div>
      <div className="mb-2 flex justify-between text-xs text-muted">
        <span>Level {level} progress</span>
        <span>
          {xpIntoLevel} / {total} XP
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Level progress"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-white/10"
      >
        <div
          className="h-full rounded-full bg-gold transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
