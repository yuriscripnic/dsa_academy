import type {
  PlaygroundStageDetail,
  PlaygroundVisualization,
  TraceEvent,
} from "../../api/types";
import { BacktrackingVisualizer } from "./BacktrackingVisualizer";
import { DpTableVisualizer } from "./DpTableVisualizer";
import { GraphVisualizer } from "./GraphVisualizer";
import { HeapVisualizer } from "./HeapVisualizer";
import { ListVisualizer } from "./ListVisualizer";
import { QueueVisualizer } from "./QueueVisualizer";
import { StackVisualizer } from "./StackVisualizer";
import { TreeVisualizer } from "./TreeVisualizer";

export function VisualizationCanvas({
  stage,
  payload,
  event,
}: {
  stage: PlaygroundStageDetail;
  payload: PlaygroundVisualization | null;
  event: TraceEvent | null;
}) {
  if (stage.visualization === "graph" && payload?.graph) {
    return <GraphVisualizer graph={payload.graph} event={event} />;
  }
  if (stage.visualization === "tree" && payload?.tree) {
    return <TreeVisualizer tree={payload.tree} event={event} />;
  }
  if (stage.visualization === "backtracking" && payload?.tree) {
    return <BacktrackingVisualizer tree={payload.tree} event={event} />;
  }
  if (stage.visualization === "heap") {
    return <HeapVisualizer event={event} />;
  }
  if (stage.visualization === "list" && payload?.items) {
    return <ListVisualizer items={payload.items} event={event} />;
  }
  if (stage.visualization === "stack") {
    return <StackVisualizer event={event} />;
  }
  if (stage.visualization === "queue") {
    return <QueueVisualizer event={event} />;
  }
  if (stage.visualization === "dp_table") {
    return <DpTableVisualizer event={event} />;
  }
  return (
    <p data-testid="visualization-fallback" className="text-sm text-muted">
      No visualization for this step. {event?.explanation}
    </p>
  );
}
