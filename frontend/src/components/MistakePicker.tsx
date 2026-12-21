const MISTAKE_TYPES = [
  "pattern-recognition",
  "algorithm-choice",
  "implementation",
  "boundary",
  "complexity",
  "efficiency",
  "python-api",
  "explanation",
  "time-management",
] as const;

interface MistakePickerProps {
  selected: string | null;
  onSelect: (type: string) => void;
}

export function MistakePicker({ selected, onSelect }: MistakePickerProps) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
        Classify the mistake
      </p>
      <div className="flex flex-wrap gap-2">
        {MISTAKE_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => onSelect(type)}
            className={`touch-target-y rounded-full border px-3 py-1.5 text-xs ${
              selected === type
                ? "border-gold bg-gold/10 text-gold"
                : "border-white/10 text-muted hover:text-parchment"
            }`}
          >
            {type.replaceAll("-", " ")}
          </button>
        ))}
      </div>
    </div>
  );
}
