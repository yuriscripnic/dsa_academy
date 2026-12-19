import type { TraceEvent } from "../../api/types";
import { displayList, stateOf } from "./traceState";

const ITEM_CLASS: Record<"current" | "top" | "idle", string> = {
  current: "border-gold bg-gold/10 text-parchment",
  top: "border-parchment/70 bg-panel text-parchment",
  idle: "border-white/10 bg-panel text-muted",
};

function scalarLabel(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return String(value);
  return null;
}

export function StackVisualizer({ event }: { event: TraceEvent | null }) {
  const state = stateOf(event);
  const rawStack = state.stack;
  const items = displayList(rawStack);
  const unusable =
    Array.isArray(rawStack) && rawStack.length > 0 && items.length === 0;
  if (!Array.isArray(rawStack) || unusable) {
    return (
      <p data-testid="stack-empty" className="text-sm text-muted">
        No stack state recorded. Emit state.stack snapshots with emit_event.
      </p>
    );
  }
  const current = scalarLabel(state.current);
  const popped = scalarLabel(state.popped);
  const ordered = items
    .map((value, index) => ({ value, index }))
    .reverse();

  return (
    <div className="space-y-2">
      <ul
        aria-label="Stack contents"
        className="flex w-40 flex-col gap-1.5 list-none"
      >
        {ordered.map(({ value, index }) => {
          const isTop = index === items.length - 1;
          const isCurrent = current !== null && value === current;
          const status = isCurrent ? "current" : isTop ? "top" : "idle";
          return (
            <li
              key={index}
              data-testid={`stack-item-${index}`}
              data-top={isTop ? "true" : "false"}
              data-current={isCurrent ? "true" : "false"}
              className={`rounded border px-3 py-1.5 text-sm ${ITEM_CLASS[status]}`}
              style={{ fontFamily: "var(--font-mono)" }}
            >
              {value}
            </li>
          );
        })}
      </ul>
      {popped !== null ? (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <span>Popped</span>
          <p
            data-testid="stack-popped"
            className="rounded border border-gold px-1.5 py-0.5 text-gold"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            {popped}
          </p>
        </div>
      ) : null}
      <div
        data-testid="stack-legend"
        className="flex flex-wrap items-center gap-3 text-xs text-muted"
      >
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-sm border border-gold bg-gold/10"
          />
          Current
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-sm border border-parchment/70 bg-panel"
          />
          Top
        </span>
      </div>
    </div>
  );
}
