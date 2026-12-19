import type { TraceEvent } from "../../api/types";
import { displayList, stateOf } from "./traceState";

const ITEM_CLASS: Record<"current" | "front" | "idle", string> = {
  current: "border-gold bg-gold/10 text-parchment",
  front: "border-parchment/70 bg-panel text-parchment",
  idle: "border-white/10 bg-panel text-muted",
};

function scalarLabel(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return String(value);
  return null;
}

export function QueueVisualizer({ event }: { event: TraceEvent | null }) {
  const state = stateOf(event);
  const rawQueue = state.queue;
  const items = displayList(rawQueue);
  const unusable =
    Array.isArray(rawQueue) && rawQueue.length > 0 && items.length === 0;
  if (!Array.isArray(rawQueue) || unusable) {
    return (
      <p data-testid="queue-empty" className="text-sm text-muted">
        No queue state recorded. Emit state.queue snapshots with emit_event.
      </p>
    );
  }
  const current = scalarLabel(state.current);
  const dequeued = scalarLabel(state.dequeued);

  return (
    <div className="space-y-2">
      <ul
        aria-label="Queue contents"
        className="flex flex-wrap items-center gap-2 list-none"
      >
        {items.map((value, index) => {
          const isFront = index === 0;
          const isCurrent = current !== null && value === current;
          const status = isCurrent ? "current" : isFront ? "front" : "idle";
          return (
            <li
              key={index}
              data-testid={`queue-item-${index}`}
              data-front={isFront ? "true" : "false"}
              data-current={isCurrent ? "true" : "false"}
              className={`rounded border px-3 py-1.5 text-sm ${ITEM_CLASS[status]}`}
              style={{ fontFamily: "var(--font-mono)" }}
            >
              {value}
            </li>
          );
        })}
      </ul>
      {dequeued !== null ? (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <span>Dequeued</span>
          <p
            data-testid="queue-dequeued"
            className="rounded border border-gold px-1.5 py-0.5 text-gold"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            {dequeued}
          </p>
        </div>
      ) : null}
      <div
        data-testid="queue-legend"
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
          Front
        </span>
      </div>
    </div>
  );
}
