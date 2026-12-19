import { Fragment } from "react";

import type { PlaygroundGraph, TraceEvent } from "../../api/types";

const CENTER_X = 200;
const CENTER_Y = 150;
const RADIUS = 110;

type NodeStatus = "current" | "frontier" | "visited" | "unvisited";

type NodeStyle = {
  fill: string;
  fillOpacity?: number;
  stroke: string;
  strokeOpacity: number;
  strokeWidth: number;
  strokeDasharray?: string;
  radius: number;
};

const STATUS_STYLE: Record<NodeStatus, NodeStyle> = {
  current: {
    fill: "var(--color-gold)",
    stroke: "var(--color-parchment)",
    strokeOpacity: 1,
    strokeWidth: 3,
    radius: 26,
  },
  frontier: {
    fill: "var(--color-gold)",
    fillOpacity: 0.35,
    stroke: "var(--color-gold)",
    strokeOpacity: 0.9,
    strokeWidth: 2,
    strokeDasharray: "4 3",
    radius: 22,
  },
  visited: {
    fill: "var(--color-emerald)",
    stroke: "var(--color-parchment)",
    strokeOpacity: 0.35,
    strokeWidth: 1.5,
    radius: 22,
  },
  unvisited: {
    fill: "var(--color-panel)",
    stroke: "var(--color-parchment)",
    strokeOpacity: 0.35,
    strokeWidth: 1.5,
    radius: 22,
  },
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

function distMap(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, number> = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === "number" && Number.isFinite(item)) result[key] = item;
  }
  return result;
}

function pqEntries(value: unknown): [number, string][] {
  if (!Array.isArray(value)) return [];
  const result: [number, string][] = [];
  for (const item of value) {
    if (
      Array.isArray(item) &&
      item.length === 2 &&
      typeof item[0] === "number" &&
      Number.isFinite(item[0]) &&
      typeof item[1] === "string"
    ) {
      result.push([item[0], item[1]]);
    }
  }
  return result;
}

function weightFor(
  weights: PlaygroundGraph["weights"],
  from: string,
  to: string,
): number | null {
  const direct = weights?.[from]?.[to];
  if (typeof direct === "number" && Number.isFinite(direct)) return direct;
  const reverse = weights?.[to]?.[from];
  if (typeof reverse === "number" && Number.isFinite(reverse)) return reverse;
  return null;
}

function nodeStatus(
  id: string,
  visited: string[],
  frontier: string[],
  current: string | null,
): NodeStatus {
  if (current === id) return "current";
  if (frontier.includes(id)) return "frontier";
  if (visited.includes(id)) return "visited";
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
  const dist = distMap(state.dist);
  const pq = pqEntries(state.pq);
  const path = stringList(state.path);
  const pathNodes = new Set(path);
  const pathEdges = new Set<string>();
  for (let index = 0; index < path.length - 1; index += 1) {
    pathEdges.add(`${path[index]}>${path[index + 1]}`);
    pathEdges.add(`${path[index + 1]}>${path[index]}`);
  }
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
          const inPath = pathEdges.has(`${from}>${to}`);
          const highlighted = active || inPath;
          const weight = weightFor(graph.weights, from, to);
          return (
            <Fragment key={`${from}-${to}-${index}`}>
              <line
                data-testid={`edge-${from}-${to}`}
                data-active={active ? "true" : "false"}
                data-path={inPath ? "true" : "false"}
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                stroke={
                  highlighted ? "var(--color-gold)" : "rgba(154, 163, 178, 0.35)"
                }
                strokeWidth={highlighted ? 3 : 1.5}
              />
              {weight !== null && (
                <text
                  data-testid={`weight-${from}-${to}`}
                  x={(start.x + end.x) / 2}
                  y={(start.y + end.y) / 2 - 6}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="var(--color-parchment)"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                >
                  {weight}
                </text>
              )}
            </Fragment>
          );
        })}
        {nodes.map((id) => {
          const position = positions.get(id) ?? { x: CENTER_X, y: CENTER_Y };
          const status = nodeStatus(id, visited, frontier, current);
          const style = STATUS_STYLE[status];
          const inPath = pathNodes.has(id);
          const distance = Object.prototype.hasOwnProperty.call(dist, id)
            ? dist[id]
            : null;
          return (
            <g
              key={id}
              data-testid={`node-${id}`}
              data-status={status}
              data-in-path={inPath ? "true" : "false"}
            >
              <circle
                cx={position.x}
                cy={position.y}
                r={style.radius}
                fill={style.fill}
                fillOpacity={style.fillOpacity}
                stroke={style.stroke}
                strokeOpacity={style.strokeOpacity}
                strokeWidth={style.strokeWidth}
                strokeDasharray={style.strokeDasharray}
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
              {distance !== null && (
                <text
                  data-testid={`dist-${id}`}
                  x={position.x}
                  y={position.y + style.radius + 12}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="var(--color-gold)"
                  fontSize={11}
                  fontFamily="var(--font-mono)"
                >
                  {distance}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {pq.length > 0 && (
        <div
          data-testid="pq-display"
          className="flex flex-wrap items-center gap-2 text-xs text-muted"
        >
          <span>Priority queue</span>
          {pq.map(([priority, id], index) => (
            <span
              key={`${index}-${id}`}
              data-testid={`pq-entry-${index}`}
              className="rounded border border-white/10 px-1.5 py-0.5"
              style={{ fontFamily: "var(--font-mono)" }}
            >
              ({priority}, {id})
            </span>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
        {LEGEND.map((item) => {
          const style = STATUS_STYLE[item.status];
          return (
            <span key={item.status} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 rounded-full border"
                style={{
                  backgroundColor: style.fill,
                  opacity: style.fillOpacity ?? 1,
                  borderColor: style.stroke,
                  borderStyle: style.strokeDasharray ? "dashed" : "solid",
                }}
              />
              {item.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
