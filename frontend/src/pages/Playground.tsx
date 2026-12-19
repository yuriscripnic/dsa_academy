import { useParams } from "react-router-dom";

import { PlaygroundCatalog } from "../components/playground/PlaygroundCatalog";
import { PlaygroundProjectView } from "../components/playground/PlaygroundProjectView";

export function Playground() {
  const { project, stage } = useParams<{ project?: string; stage?: string }>();

  if (project && stage) {
    return (
      <p data-testid="workspace-placeholder" className="text-muted">
        Experiment workspace coming soon.
      </p>
    );
  }
  if (project) {
    return <PlaygroundProjectView projectSlug={project} />;
  }
  return <PlaygroundCatalog />;
}
