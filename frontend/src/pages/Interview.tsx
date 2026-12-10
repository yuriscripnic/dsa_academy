import { useNavigate, useParams } from "react-router-dom";

import { InterviewSetup } from "../components/InterviewSetup";
import { InterviewWorkspace } from "../components/InterviewWorkspace";
import {
  useCreateInterviewSession,
  useInterviewSessions,
} from "../hooks/queries";

export function Interview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const sessions = useInterviewSessions();
  const create = useCreateInterviewSession();
  const sessionId = id ? Number(id) : null;

  if (sessionId !== null) {
    return <InterviewWorkspace sessionId={sessionId} />;
  }

  return (
    <InterviewSetup
      sessions={sessions.data ?? []}
      starting={create.isPending}
      onStart={(difficulty) =>
        create.mutate(difficulty, {
          onSuccess: (session) => navigate(`/interview/${session.id}`),
        })
      }
    />
  );
}
