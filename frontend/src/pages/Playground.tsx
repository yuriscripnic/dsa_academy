import { useParams } from "react-router-dom";

import { PlaygroundCatalog } from "../components/playground/PlaygroundCatalog";
import { PlaygroundProjectView } from "../components/playground/PlaygroundProjectView";
import { PlaygroundWorkspace } from "../components/playground/PlaygroundWorkspace";

export function Playground() {
  const { project, stage } = useParams<{ project?: string; stage?: string }>();

  if (project && stage) {
    return (
      <PlaygroundWorkspace
        key={`${project}/${stage}`}
        projectSlug={project}
        stageSlug={stage}
      />
    );
  }
  if (project) {
    return <PlaygroundProjectView projectSlug={project} />;
  }
  return <PlaygroundCatalog />;
}
