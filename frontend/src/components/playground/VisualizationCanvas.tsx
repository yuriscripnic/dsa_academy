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
import { ZoomableCanvas } from "./ZoomableCanvas";

export function VisualizationCanvas({
  stage,
  payload,
  event,
}: {
  stage: PlaygroundStageDetail;
  payload: PlaygroundVisualization | null;
  event: TraceEvent | null;
}) {
  const label = stage.visualization
    ? `${stage.visualization} visualization`
    : "Visualization";
  if (stage.visualization === "graph" && payload?.graph) {
    return (
      <ZoomableCanvas label={label}>
        <GraphVisualizer graph={payload.graph} event={event} />
      </ZoomableCanvas>
    );
  }
  if (stage.visualization === "tree" && payload?.tree) {
    return (
      <ZoomableCanvas label={label}>
        <TreeVisualizer tree={payload.tree} event={event} />
      </ZoomableCanvas>
    );
  }
  if (stage.visualization === "backtracking" && payload?.tree) {
    return (
      <ZoomableCanvas label={label}>
        <BacktrackingVisualizer tree={payload.tree} event={event} />
      </ZoomableCanvas>
    );
  }
  if (stage.visualization === "heap") {
    return (
      <ZoomableCanvas label={label}>
        <HeapVisualizer event={event} />
      </ZoomableCanvas>
    );
  }
  if (stage.visualization === "list" && payload?.items) {
    return (
      <ZoomableCanvas label={label}>
        <ListVisualizer items={payload.items} event={event} />
      </ZoomableCanvas>
    );
  }
  if (stage.visualization === "stack") {
    return (
      <ZoomableCanvas label={label}>
        <StackVisualizer event={event} />
      </ZoomableCanvas>
    );
  }
  if (stage.visualization === "queue") {
    return (
      <ZoomableCanvas label={label}>
        <QueueVisualizer event={event} />
      </ZoomableCanvas>
    );
  }
  if (stage.visualization === "dp_table") {
    return (
      <ZoomableCanvas label={label}>
        <DpTableVisualizer event={event} />
      </ZoomableCanvas>
    );
  }
  return (
    <p data-testid="visualization-fallback" className="text-sm text-muted">
      No visualization for this step. {event?.explanation}
    </p>
  );
}
