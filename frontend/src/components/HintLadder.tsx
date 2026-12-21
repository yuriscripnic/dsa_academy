import type { Hint } from "../api/types";

interface HintLadderProps {
  hints: Hint[];
  referenceRevealed: boolean;
  referenceCode?: string | null;
  onReveal: (level: number) => void;
  onRevealReference: () => void;
}

export function HintLadder({
  hints,
  referenceRevealed,
  referenceCode,
  onReveal,
  onRevealReference,
}: HintLadderProps) {
  const revealed = new Map(hints.map((hint) => [hint.level, hint.text]));
  const nextLevel = hints.length + 1;
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
        Hints
      </h2>
      {[1, 2, 3, 4].map((level) => {
        const text = revealed.get(level);
        const enabled = text === undefined && level === nextLevel;
        return (
          <div key={level} className="rounded-lg border border-white/10 bg-panel p-3">
            <button
              type="button"
              disabled={!enabled}
              onClick={() => onReveal(level)}
              className="touch-target-y w-full rounded-md text-left text-sm font-medium text-gold disabled:text-muted"
            >
              Hint {level}
            </button>
            {text ? <p className="mt-2 text-sm text-parchment">{text}</p> : null}
          </div>
        );
      })}
      <button
        type="button"
        disabled={hints.length < 4 || referenceRevealed}
        onClick={() => {
          if (window.confirm("Reveal the reference solution? This ends independent credit.")) {
            onRevealReference();
          }
        }}
        className="touch-target-y w-full rounded-lg border border-rose/40 px-3 py-2 text-sm text-rose disabled:opacity-40"
      >
        {referenceRevealed ? "Reference revealed" : "Reveal reference solution"}
      </button>
      {referenceRevealed ? (
        <pre
          data-testid="reference-code"
          className="overflow-x-auto rounded-lg border border-white/10 bg-ink p-3 text-xs text-parchment"
        >
          {referenceCode ?? "Reference revealed."}
        </pre>
      ) : null}
    </section>
  );
}
