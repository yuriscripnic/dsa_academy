import type { PlaygroundListItem, TraceEvent } from "../../api/types";
import { stateOf, stringList } from "./traceState";

type ItemStatus = "current" | "matched" | "unvisited";

const STATUS_CLASS: Record<ItemStatus, string> = {
  current: "border-gold bg-gold/10 text-parchment",
  matched: "border-emerald bg-emerald/10 text-parchment",
  unvisited: "border-white/10 bg-ink text-muted",
};

function itemStatus(
  id: string,
  current: string | null,
  matches: string[],
  visited: string[],
): ItemStatus {
  if (current === id) return "current";
  if (matches.includes(id) || visited.includes(id)) return "matched";
  return "unvisited";
}

export function ListVisualizer({
  items,
  event,
}: {
  items: PlaygroundListItem[];
  event: TraceEvent | null;
}) {
  const state = stateOf(event);
  const current = typeof state.current === "string" ? state.current : null;
  const matches = stringList(state.matches);
  const visited = stringList(state.visited);
  const index =
    typeof state.index === "number" && Number.isFinite(state.index)
      ? state.index
      : null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {items.map((item) => {
          const status = itemStatus(item.id, current, matches, visited);
          return (
            <div
              key={item.id}
              data-testid={`item-${item.id}`}
              data-status={status}
              className={`rounded-lg border px-3 py-2 text-sm ${STATUS_CLASS[status]}`}
            >
              {item.label}
            </div>
          );
        })}
        {index !== null ? (
          <span
            data-testid="list-index"
            className="rounded border border-gold px-1.5 py-0.5 font-mono text-xs text-gold"
          >
            {index}
          </span>
        ) : null}
      </div>
    </div>
  );
}
