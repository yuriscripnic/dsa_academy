import type { TraceEvent } from "../../api/types";

const TOP_PADDING = 36;
const BOTTOM_PADDING = 28;
const Y_SPACING = 64;
const X_PADDING = 36;
const MIN_NODE_SPACING = 56;
const MIN_WIDTH = 280;
const MIN_HEIGHT = 120;
const RADIUS = 18;

type HeapEntry = { label: string };

function entryLabel(raw: unknown): string | null {
  if (Array.isArray(raw)) {
    if (raw.length === 0) return null;
    const value = raw[0];
    const id = raw.length > 1 ? raw[1] : undefined;
    if (id !== null && id !== undefined) return String(id);
    if (value === null || value === undefined) return null;
    return String(value);
  }
  if (raw === null || raw === undefined) return null;
  return String(raw);
}

function parseEntries(heap: unknown): HeapEntry[] {
  if (!Array.isArray(heap)) return [];
  const entries: HeapEntry[] = [];
  for (const raw of heap) {
    const label = entryLabel(raw);
    if (label !== null) entries.push({ label });
  }
  return entries;
}

function poppedLabel(state: Record<string, unknown>): string | null {
  const raw = state.popped;
  if (raw === null || raw === undefined) return null;
  if (
    typeof raw === "string" ||
    typeof raw === "number" ||
    typeof raw === "boolean"
  ) {
    return String(raw);
  }
  return null;
}

export function HeapVisualizer({ event }: { event: TraceEvent | null }) {
  const state =
    event && event.state && typeof event.state === "object"
      ? event.state
      : {};
  const heap = state.heap;
  const entries = Array.isArray(heap) ? parseEntries(heap) : [];
  const hasUnusableEntries =
    Array.isArray(heap) && heap.length > 0 && entries.length === 0;
  if (!Array.isArray(heap) || hasUnusableEntries) {
    return (
      <p data-testid="heap-empty" className="text-sm text-muted">
        No heap state recorded. Emit state.heap snapshots with emit_event.
      </p>
    );
  }
  const popped = poppedLabel(state);
  const poppedInHeap =
    popped !== null && entries.some((entry) => entry.label === popped);
  const showPopped = popped !== null && !poppedInHeap;
  const count = entries.length;
  const levels = count > 0 ? Math.floor(Math.log2(count)) + 1 : 0;
  const maxSlots = count > 0 ? 2 ** (levels - 1) : 0;
  const width = Math.max(
    MIN_WIDTH,
    maxSlots * MIN_NODE_SPACING + X_PADDING * 2,
  );
  const height = Math.max(
    MIN_HEIGHT,
    TOP_PADDING + Math.max(0, levels - 1) * Y_SPACING + BOTTOM_PADDING,
  );
  const pointFor = (index: number) => {
    const depth = Math.floor(Math.log2(index + 1));
    const firstAtLevel = 2 ** depth - 1;
    const slotsAtLevel = 2 ** depth;
    const slot = index - firstAtLevel;
    return {
      x: (width * (slot + 0.5)) / slotsAtLevel,
      y: TOP_PADDING + depth * Y_SPACING,
    };
  };
  const isCurrent = (entry: HeapEntry) =>
    popped !== null && entry.label === popped;

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Heap visualization"
        className="h-auto w-full rounded-lg border border-white/10 bg-ink"
      >
        {entries.map((_, index) => {
          if (index === 0) return null;
          const parent = Math.floor((index - 1) / 2);
          const start = pointFor(parent);
          const end = pointFor(index);
          return (
            <line
              key={`edge-${parent}-${index}`}
              data-testid={`heap-edge-${parent}-${index}`}
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              stroke="rgba(154, 163, 178, 0.45)"
              strokeWidth={1.5}
            />
          );
        })}
        {entries.map((entry, index) => {
          const point = pointFor(index);
          const current = isCurrent(entry);
          return (
            <g
              key={index}
              data-testid={`heap-node-${index}`}
              data-status={current ? "current" : "unvisited"}
            >
              <circle
                cx={point.x}
                cy={point.y}
                r={RADIUS}
                fill={current ? "var(--color-gold)" : "var(--color-panel)"}
                stroke="var(--color-parchment)"
                strokeOpacity={current ? 1 : 0.35}
                strokeWidth={current ? 3 : 1.5}
              />
              <text
                x={point.x}
                y={point.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="var(--color-parchment)"
                fontSize={12}
                fontFamily="var(--font-mono)"
              >
                {entry.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        {entries.map((entry, index) => {
          const current = isCurrent(entry);
          return (
            <span
              key={index}
              data-testid={`heap-slot-${index}`}
              data-status={current ? "current" : "unvisited"}
              className={`rounded border px-1.5 py-0.5 ${
                current
                  ? "border-gold text-gold"
                  : "border-white/10 text-muted"
              }`}
              style={{ fontFamily: "var(--font-mono)" }}
            >
              {entry.label}
            </span>
          );
        })}
      </div>
      {showPopped ? (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <span>Popped</span>
          <span
            data-testid="heap-popped"
            data-status="current"
            className="rounded border border-gold px-1.5 py-0.5 text-gold"
            style={{ fontFamily: "var(--font-mono)" }}
          >
            {popped}
          </span>
        </div>
      ) : null}
    </div>
  );
}
