import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import type { PlaygroundStageDetail } from "../../api/types";

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
        {title}
      </h2>
      {children}
    </section>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5 text-sm text-parchment">
      {items.map((item, index) => (
        <li key={`${index}-${item}`}>{item}</li>
      ))}
    </ul>
  );
}

export function StageBrief({ stage }: { stage: PlaygroundStageDetail }) {
  const parameters = stage.parameters
    .map((parameter) => `${parameter.name}: ${parameter.type}`)
    .join(", ");
  return (
    <section
      data-testid="stage-brief"
      className="space-y-4 rounded-xl border border-white/10 bg-panel p-4"
    >
      <Section title="Objective">
        <p className="text-sm text-parchment">{stage.objective}</p>
      </Section>
      <Section title="Statement">
        <div className="space-y-2 text-sm leading-relaxed text-parchment">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {stage.statement}
          </ReactMarkdown>
        </div>
      </Section>
      <Section title="Signature">
        <pre
          data-testid="stage-signature"
          className="overflow-x-auto rounded-lg border border-white/10 bg-ink p-3 text-xs text-parchment"
        >
          {`${stage.function_name}(${parameters}) -> ${stage.return_type}`}
        </pre>
        <p className="text-xs text-muted">
          Time complexity: {stage.time_complexity} · Space complexity:{" "}
          {stage.space_complexity}
        </p>
      </Section>
      {stage.constraints.length > 0 ? (
        <Section title="Constraints">
          <BulletList items={stage.constraints} />
        </Section>
      ) : null}
      {stage.exploration_questions.length > 0 ? (
        <Section title="Exploration questions">
          <BulletList items={stage.exploration_questions} />
        </Section>
      ) : null}
      {stage.completion_criteria.length > 0 ? (
        <Section title="Completion criteria">
          <BulletList items={stage.completion_criteria} />
        </Section>
      ) : null}
    </section>
  );
}
