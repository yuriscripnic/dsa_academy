import type { PlaygroundGraph, TraceEvent } from "../../api/types";

const CENTER_X = 200;
const CENTER_Y = 150;
const RADIUS = 110;

type NodeStatus = "current" | "frontier" | "visited" | "unvisited";

const STATUS_FILL: Record<NodeStatus, string> = {
  current: "var(--color-gold)",
  frontier: "var(--color-gold)",
  visited: "var(--color-emerald)",
  unvisited: "var(--color-panel)",
};

const LEGEND: { label: string; status: NodeStatus }[] = [
  { label: "Current", status: "current" },
  { label: "Frontier", status: "frontier" },
  { label: "Visited", status: "visited" },
  { label: "Unvisited", status: "unvisited" },
];

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function edgePair(value: unknown): [string, string] | null {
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

function nodeStatus(
  id: string,
  visited: string[],
  frontier: string[],
  current: string | null,
): NodeStatus {
  if (visited.includes(id)) return "visited";
  if (current === id) return "current";
  if (frontier.includes(id)) return "frontier";
  return "unvisited";
}

function nodePosition(index: number, count: number) {
  if (count <= 1) return { x: CENTER_X, y: CENTER_Y };
  const angle = ((-90 + (index * 360) / count) * Math.PI) / 180;
  return {
    x: CENTER_X + RADIUS * Math.cos(angle),
    y: CENTER_Y + RADIUS * Math.sin(angle),
  };
}

function activeEdgeFrom(event: TraceEvent | null): [string, string] | null {
  if (!event) return null;
  const state =
    event.state && typeof event.state === "object" ? event.state : {};
  const fromState = edgePair(state.edge);
  if (fromState) return fromState;
  if (event.type === "edge_examined") return edgePair(event.ids);
  return null;
}

export function GraphVisualizer({
  graph,
  event,
}: {
  graph: PlaygroundGraph;
  event: TraceEvent | null;
}) {
  const nodes = stringList(graph.nodes);
  const edges = Array.isArray(graph.edges)
    ? graph.edges
        .map((edge) => edgePair(edge))
        .filter((edge): edge is [string, string] => edge !== null)
    : [];
  const state =
    event && event.state && typeof event.state === "object"
      ? event.state
      : {};
  const visited = stringList(state.visited);
  const frontier = stringList(state.frontier);
  const current = typeof state.current === "string" ? state.current : null;
  const activeEdge = activeEdgeFrom(event);
  const positions = new Map<string, { x: number; y: number }>();
  nodes.forEach((id, index) => {
    positions.set(id, nodePosition(index, nodes.length));
  });

  return (
    <div className="space-y-2">
      <svg
        viewBox="0 0 400 300"
        role="img"
        aria-label="Graph visualization"
        className="h-auto w-full rounded-lg border border-white/10 bg-ink"
      >
        {edges.map(([from, to], index) => {
          const start = positions.get(from);
          const end = positions.get(to);
          if (!start || !end) return null;
          const active =
            activeEdge !== null &&
            ((activeEdge[0] === from && activeEdge[1] === to) ||
              (activeEdge[0] === to && activeEdge[1] === from));
          return (
            <line
              key={`${from}-${to}-${index}`}
              data-testid={`edge-${from}-${to}`}
              data-active={active ? "true" : "false"}
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              stroke={
                active ? "var(--color-gold)" : "rgba(154, 163, 178, 0.35)"
              }
              strokeWidth={active ? 3 : 1.5}
            />
          );
        })}
        {nodes.map((id) => {
          const position = positions.get(id) ?? { x: CENTER_X, y: CENTER_Y };
          const status = nodeStatus(id, visited, frontier, current);
          return (
            <g key={id} data-testid={`node-${id}`} data-status={status}>
              <circle
                cx={position.x}
                cy={position.y}
                r={22}
                fill={STATUS_FILL[status]}
                stroke="var(--color-parchment)"
                strokeOpacity={0.35}
                strokeWidth={1.5}
              />
              <text
                x={position.x}
                y={position.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="var(--color-parchment)"
                fontSize={13}
                fontFamily="var(--font-mono)"
              >
                {id}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
        {LEGEND.map((item) => (
          <span key={item.status} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-full border border-white/20"
              style={{ backgroundColor: STATUS_FILL[item.status] }}
            />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}
