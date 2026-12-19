import type { PlaygroundTree, TraceEvent } from "../../api/types";
import { pairList, stateOf, stringList } from "./traceState";

const X_SPACING = 64;
const Y_SPACING = 76;
const PAD_X = 44;
const PAD_Y = 44;
const RADIUS = 18;
const MIN_WIDTH = 240;
const MIN_HEIGHT = 140;

type NodeStatus = "path" | "pruned" | "unvisited";

const STATUS_STYLE: Record<
  NodeStatus,
  { fill: string; stroke: string; strokeOpacity: number; strokeWidth: number }
> = {
  path: {
    fill: "var(--color-gold)",
    stroke: "var(--color-parchment)",
    strokeOpacity: 1,
    strokeWidth: 3,
  },
  pruned: {
    fill: "var(--color-rose)",
    stroke: "var(--color-parchment)",
    strokeOpacity: 0.35,
    strokeWidth: 1.5,
  },
  unvisited: {
    fill: "var(--color-panel)",
    stroke: "var(--color-parchment)",
    strokeOpacity: 0.35,
    strokeWidth: 1.5,
  },
};

type ParsedNode = { id: string; label: string };
type ParsedEdge = { parent: string; child: string; label: string };

function scalarString(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function parseNodes(raw: unknown): ParsedNode[] {
  const nodes: ParsedNode[] = [];
  const seen = new Set<string>();
  for (const entry of pairList(raw)) {
    if (entry.length === 0) continue;
    const id = scalarString(entry[0]);
    if (id === null || seen.has(id)) continue;
    const rawLabel = entry.length > 1 ? entry[1] : id;
    const label =
      rawLabel === null || rawLabel === undefined
        ? id
        : (scalarString(rawLabel) ?? id);
    seen.add(id);
    nodes.push({ id, label });
  }
  return nodes;
}

function parseEdges(raw: unknown): ParsedEdge[] {
  const edges: ParsedEdge[] = [];
  for (const entry of pairList(raw)) {
    if (entry.length < 2) continue;
    const parent = scalarString(entry[0]);
    const child = scalarString(entry[1]);
    if (parent === null || child === null) continue;
    const rawLabel = entry.length > 2 ? entry[2] : "";
    const label =
      rawLabel === null || rawLabel === undefined
        ? ""
        : (scalarString(rawLabel) ?? "");
    edges.push({ parent, child, label });
  }
  return edges;
}

function layoutTree(nodes: ParsedNode[], edges: ParsedEdge[]) {
  const nodeIds = new Set(nodes.map((node) => node.id));
  const children = new Map<string, string[]>();
  const hasParent = new Set<string>();
  for (const edge of edges) {
    if (!nodeIds.has(edge.parent) || !nodeIds.has(edge.child)) continue;
    const list = children.get(edge.parent);
    if (list) {
      list.push(edge.child);
    } else {
      children.set(edge.parent, [edge.child]);
    }
    hasParent.add(edge.child);
  }
  const positions = new Map<string, { x: number; y: number }>();
  let counter = 0;
  let maxDepth = 0;
  const walk = (id: string, depth: number, active: Set<string>) => {
    if (positions.has(id) || active.has(id)) return;
    active.add(id);
    const kids = (children.get(id) ?? []).filter(
      (child) => !positions.has(child) && !active.has(child),
    );
    const mid = Math.floor(kids.length / 2);
    for (let index = 0; index < mid; index += 1) {
      walk(kids[index], depth + 1, active);
    }
    positions.set(id, { x: counter, y: depth });
    counter += 1;
    maxDepth = Math.max(maxDepth, depth);
    for (let index = mid; index < kids.length; index += 1) {
      walk(kids[index], depth + 1, active);
    }
    active.delete(id);
  };
  for (const node of nodes) {
    if (!hasParent.has(node.id)) walk(node.id, 0, new Set());
  }
  for (const node of nodes) {
    if (!positions.has(node.id)) walk(node.id, 0, new Set());
  }
  return { positions, maxDepth, nodeCount: nodes.length };
}

export function BacktrackingVisualizer({
  tree,
  event,
}: {
  tree: PlaygroundTree;
  event: TraceEvent | null;
}) {
  const rawTree = tree as unknown as {
    nodes?: unknown;
    edges?: unknown;
  } | null;
  const nodes = parseNodes(rawTree?.nodes);
  if (nodes.length === 0) {
    return (
      <p data-testid="bt-empty" className="text-sm text-muted">
        No decision tree recorded. Emit tree_nodes and tree_edges snapshots with
        emit_event.
      </p>
    );
  }
  const edges = parseEdges(rawTree?.edges);
  const state = stateOf(event);
  const path = new Set(stringList(state.path));
  const pruned = new Set(stringList(state.pruned));
  const solutions = stringList(state.solutions);
  const { positions, maxDepth, nodeCount } = layoutTree(nodes, edges);
  const width = Math.max(
    MIN_WIDTH,
    Math.max(0, nodeCount - 1) * X_SPACING + PAD_X * 2,
  );
  const height = Math.max(MIN_HEIGHT, maxDepth * Y_SPACING + PAD_Y * 2);
  const offsetX = (width - Math.max(0, nodeCount - 1) * X_SPACING) / 2;
  const pointFor = (position: { x: number; y: number }) => ({
    x: offsetX + position.x * X_SPACING,
    y: PAD_Y + position.y * Y_SPACING,
  });

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Backtracking decision tree"
        className="h-auto w-full rounded-lg border border-white/10 bg-ink"
      >
        {edges.map((edge, index) => {
          const startPosition = positions.get(edge.parent);
          const endPosition = positions.get(edge.child);
          if (!startPosition || !endPosition) return null;
          const start = pointFor(startPosition);
          const end = pointFor(endPosition);
          const inPath = path.has(edge.child);
          return (
            <g
              key={`${edge.parent}-${edge.child}-${index}`}
              data-testid={`bt-edge-${edge.parent}-${edge.child}`}
              data-in-path={inPath ? "true" : "false"}
            >
              <line
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                stroke={
                  inPath ? "var(--color-gold)" : "rgba(154, 163, 178, 0.45)"
                }
                strokeWidth={inPath ? 2.5 : 1.5}
              />
              {edge.label ? (
                <text
                  x={(start.x + end.x) / 2}
                  y={(start.y + end.y) / 2 - 6}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="var(--color-parchment)"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                >
                  {edge.label}
                </text>
              ) : null}
            </g>
          );
        })}
        {nodes.map((node) => {
          const position = positions.get(node.id);
          if (!position) return null;
          const point = pointFor(position);
          const inPath = path.has(node.id);
          const isPruned = pruned.has(node.id);
          const status: NodeStatus = inPath
            ? "path"
            : isPruned
              ? "pruned"
              : "unvisited";
          const style = STATUS_STYLE[status];
          return (
            <g
              key={node.id}
              data-testid={`bt-node-${node.id}`}
              data-in-path={inPath ? "true" : "false"}
              data-status={isPruned ? "pruned" : "unvisited"}
            >
              <circle
                cx={point.x}
                cy={point.y}
                r={RADIUS}
                fill={style.fill}
                stroke={style.stroke}
                strokeOpacity={style.strokeOpacity}
                strokeWidth={style.strokeWidth}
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
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>
      {solutions.length > 0 ? (
        <p
          data-testid="bt-solutions"
          className="text-sm text-emerald"
          style={{ fontFamily: "var(--font-mono)" }}
        >
          {solutions.join(", ")}
        </p>
      ) : null}
      <div
        data-testid="bt-legend"
        className="flex flex-wrap items-center gap-3 text-xs text-muted"
      >
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-sm border border-gold bg-gold"
          />
          Path
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-sm border border-rose bg-rose"
          />
          Pruned
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-sm border border-parchment/35 bg-panel"
          />
          Unvisited
        </span>
      </div>
    </div>
  );
}
