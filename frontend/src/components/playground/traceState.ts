/**
 * Canonical playground trace-state contract (renderers tolerate absence and
 * coerce malformed values rather than throwing):
 *
 * - graph (M2): `visited: [id]`, `frontier: [id]`, `current: id | null`,
 *   `edge: [u, v] | null`.
 * - graph (M3 additions): `dist: {id: number}`, `pq: [[dist, id], ...]` in
 *   heap-array order, `path: [id, ...]` (final), `parent: {id: prev | null}`.
 * - tree (M5): `tree_nodes: [[id, label], ...]`,
 *   `tree_edges: [[parent, child, label], ...]`, `matches: [id]`,
 *   `current: id | null`.
 * - heap (M5): `heap: [[value, id], ...]` in array order, `popped: id | null`.
 * - list (M6): `current: id | null`, `matches: [id]`, `index: number | null`.
 * - stack (M8): `stack: [item, ...]` (top = last entry), `current: item | null`,
 *   `popped: item | null`.
 * - queue (M8): `queue: [item, ...]` (front = first entry), `current: item | null`,
 *   `dequeued: item | null`.
 * - dp_table (M8): `table: [[cell, ...], ...]` (rows of numbers or strings;
 *   1-D stages emit a single row), `current: [row, col] | null`,
 *   `deps: [[row, col], ...]` (cells read by this step).
 * - backtracking (M8): `tree_nodes`/`tree_edges` as `tree`, plus
 *   `path: [id, ...]`, `pruned: [id, ...]`, `solutions: [label, ...]`.
 */

import type { TraceEvent } from "../../api/types";

export function stateOf(event: TraceEvent | null): Record<string, unknown> {
  const state = event?.state;
  return state && typeof state === "object" && !Array.isArray(state)
    ? state
    : {};
}

export function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function edgePair(value: unknown): [string, string] | null {
  if (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === "string" &&
    typeof value[1] === "string"
  ) {
    return [value[0], value[1]];
  }
  return null;
}

export function numberMap(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, number> = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === "number" && Number.isFinite(item)) result[key] = item;
  }
  return result;
}

export function pairList(value: unknown): unknown[][] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => (Array.isArray(item) ? item : [item]));
}

export function displayList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is string | number | boolean =>
        typeof item === "string" ||
        typeof item === "number" ||
        typeof item === "boolean",
    )
    .map((item) => String(item));
}

export function cellRef(value: unknown): [number, number] | null {
  if (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === "number" &&
    Number.isFinite(value[0]) &&
    typeof value[1] === "number" &&
    Number.isFinite(value[1])
  ) {
    return [value[0], value[1]];
  }
  return null;
}
