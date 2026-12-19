import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import type {
  PlaygroundStageDetail,
  PlaygroundVisualization,
  TraceEvent,
} from "../../api/types";
import { VisualizationCanvas } from "./VisualizationCanvas";

function makeStage(visualization: string): PlaygroundStageDetail {
  return { visualization } as unknown as PlaygroundStageDetail;
}

function makeEvent(explanation: string): TraceEvent {
  return {
    step: 1,
    type: "node_visited",
    ids: [],
    changes: {},
    state: {},
    explanation,
  };
}

test("dispatches graph payload to GraphVisualizer", () => {
  const payload: PlaygroundVisualization = {
    type: "graph",
    graph: { nodes: ["A", "B"], edges: [["A", "B"]] },
    tree: null,
  };
  render(
    <VisualizationCanvas
      stage={makeStage("graph")}
      payload={payload}
      event={null}
    />,
  );

  expect(screen.getByTestId("node-A")).toBeInTheDocument();
  expect(screen.getByTestId("node-B")).toBeInTheDocument();
});

test("visualization_fallback_for_unknown_type", () => {
  render(
    <VisualizationCanvas
      stage={makeStage("spreadsheet")}
      payload={null}
      event={makeEvent("Examined edge A-B")}
    />,
  );

  expect(screen.getByTestId("visualization-fallback")).toHaveTextContent(
    "No visualization for this step. Examined edge A-B",
  );
});

test("fallback when graph payload missing", () => {
  render(
    <VisualizationCanvas
      stage={makeStage("graph")}
      payload={null}
      event={makeEvent("Start at A")}
    />,
  );

  expect(screen.getByTestId("visualization-fallback")).toHaveTextContent(
    "No visualization for this step. Start at A",
  );
});
