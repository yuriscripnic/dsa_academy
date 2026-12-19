import type {
  PlaygroundStageDetail,
  PlaygroundVisualization,
  TraceEvent,
} from "../../api/types";
import { GraphVisualizer } from "./GraphVisualizer";
import { HeapVisualizer } from "./HeapVisualizer";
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
  if (stage.visualization === "heap") {
    return <HeapVisualizer event={event} />;
  }
  return (
    <p data-testid="visualization-fallback" className="text-sm text-muted">
      No visualization for this step. {event?.explanation}
    </p>
  );
}
