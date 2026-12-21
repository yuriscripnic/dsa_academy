import { Link } from "react-router-dom";

import type {
  InterviewDifficulty,
  InterviewSessionSummary,
} from "../api/types";

const DIFFICULTIES: {
  id: InterviewDifficulty;
  label: string;
  minutes: number;
}[] = [
  { id: "senior", label: "Senior", minutes: 35 },
  { id: "senior_plus", label: "Senior+", minutes: 45 },
  { id: "staff", label: "Staff", minutes: 60 },
];

interface InterviewSetupProps {
  sessions: InterviewSessionSummary[];
  starting: boolean;
  onStart: (difficulty: InterviewDifficulty) => void;
}

export function InterviewSetup({
  sessions,
  starting,
  onStart,
}: InterviewSetupProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Interview practice</h1>
        <p className="mt-2 text-sm text-muted">
          A random problem, its pattern hidden, hints unavailable. Talk
          through your approach, then code and submit. Finish for a written
          report.
        </p>
      </div>
      <section className="grid gap-4 md:grid-cols-3">
        {DIFFICULTIES.map((difficulty) => (
          <button
            key={difficulty.id}
            type="button"
            disabled={starting}
            onClick={() => onStart(difficulty.id)}
            className="touch-target-y rounded-xl border border-white/10 bg-panel p-4 text-left hover:border-gold disabled:opacity-40"
          >
            <span className="text-lg font-semibold text-gold">
              {difficulty.label}
            </span>
            <span className="mt-1 block text-sm text-muted">
              {difficulty.minutes} minutes
            </span>
          </button>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
          Recent interviews
        </h2>
        {sessions.length === 0 ? (
          <p className="text-sm text-muted">No interviews yet.</p>
        ) : (
          <ul className="space-y-2">
            {sessions.map((session) => (
              <li key={session.id}>
                <Link
                  to={`/interview/${session.id}`}
                  className="touch-target-y flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-panel px-3 py-2 text-sm hover:border-gold"
                >
                  <span>{session.problem_title}</span>
                  <span className="text-muted">
                    {session.difficulty.replace("_", " ")} · {session.status}
                    {session.verdict
                      ? ` · ${session.verdict.replace("_", " ")}`
                      : ""}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
