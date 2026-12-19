import type { TraceEvent } from "../../api/types";
import { cellRef, stateOf } from "./traceState";

type CellStatus = "current" | "dep";

const CELL_CLASS: Record<"none" | CellStatus, string> = {
  none: "border-white/10 bg-ink text-muted",
  dep: "border-emerald/40 bg-emerald/10 text-parchment",
  current: "border-gold bg-gold/10 text-parchment",
};

function parseTable(table: unknown): string[][] | null {
  if (!Array.isArray(table) || table.length === 0) return null;
  const rows: string[][] = [];
  let hasCell = false;
  for (const rawRow of table) {
    if (!Array.isArray(rawRow)) return null;
    if (rawRow.length > 0) hasCell = true;
    rows.push(rawRow.map((cell) => String(cell)));
  }
  return hasCell ? rows : null;
}

function refKey(value: unknown): string | null {
  const ref = cellRef(value);
  return ref ? `${ref[0]}-${ref[1]}` : null;
}

export function DpTableVisualizer({ event }: { event: TraceEvent | null }) {
  const state = stateOf(event);
  const rows = parseTable(state.table);
  if (!rows) {
    return (
      <p data-testid="dp-empty" className="text-sm text-muted">
        No DP table state recorded. Emit state.table snapshots with emit_event.
      </p>
    );
  }
  const currentKey = refKey(state.current);
  const depKeys = new Set<string>();
  if (Array.isArray(state.deps)) {
    for (const dep of state.deps) {
      const key = refKey(dep);
      if (key !== null) depKeys.add(key);
    }
  }

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-lg border border-white/10 bg-ink p-2">
        <table
          aria-label="Dynamic programming table"
          className="border-collapse text-sm"
        >
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, colIndex) => {
                  const key = `${rowIndex}-${colIndex}`;
                  const status: CellStatus | null =
                    key === currentKey
                      ? "current"
                      : depKeys.has(key)
                        ? "dep"
                        : null;
                  return (
                    <td
                      key={colIndex}
                      data-testid={`dp-cell-${rowIndex}-${colIndex}`}
                      data-status={status ?? undefined}
                      className={`border px-2 py-1 text-center ${
                        CELL_CLASS[status ?? "none"]
                      }`}
                      style={{ fontFamily: "var(--font-mono)" }}
                    >
                      {cell}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div
        data-testid="dp-legend"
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
            className="inline-block h-2.5 w-2.5 rounded-sm border border-emerald/40 bg-emerald/10"
          />
          Dependency
        </span>
      </div>
    </div>
  );
}
