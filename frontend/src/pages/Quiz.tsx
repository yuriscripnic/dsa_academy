import { useState } from "react";

import type { QuizQuestion, QuizOptionKind } from "../api/types";
import { EmptyState } from "../components/EmptyState";
import { usePatterns, useQuiz } from "../hooks/queries";

const KIND_LABELS: Record<QuizOptionKind, string> = {
  wrong: "Wrong",
  brute: "Brute force",
  interview: "Interview level",
};

function QuestionCard({
  question,
  selected,
  onSelect,
}: {
  question: QuizQuestion;
  selected: number | undefined;
  onSelect: (index: number) => void;
}) {
  const answered = selected !== undefined;
  return (
    <article className="rounded-xl border border-white/10 bg-panel p-5">
      <p className="font-medium text-parchment">{question.prompt}</p>
      <div className="mt-4 grid gap-2">
        {question.options.map((option, index) => {
          const isSelected = selected === index;
          const isInterview = option.kind === "interview";
          const tone = !answered
            ? "border-white/10 hover:border-gold/60"
            : isInterview
              ? "border-emerald/60 bg-emerald/10"
              : isSelected
                ? "border-gold/60 bg-gold/10"
                : "border-white/10 opacity-60";
          return (
            <button
              key={option.text}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(index)}
              className={`touch-target-y flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm transition ${tone}`}
            >
              <span className="min-w-0 break-words">{option.text}</span>
              {answered && (
                <span
                  className={`shrink-0 text-xs font-medium ${
                    isInterview ? "text-emerald" : "text-muted"
                  }`}
                >
                  {KIND_LABELS[option.kind]}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {answered && (
        <p className="mt-3 text-sm text-muted">{question.explanation}</p>
      )}
    </article>
  );
}

export function Quiz() {
  const quiz = useQuiz();
  const patterns = usePatterns();
  const [answers, setAnswers] = useState<Record<string, number>>({});

  if (quiz.isLoading || patterns.isLoading) {
    return <p className="text-muted">Loading quiz…</p>;
  }
  if (quiz.isError || patterns.isError || !quiz.data || !patterns.data) {
    return (
      <EmptyState
        title="Quiz unavailable"
        body="The quiz could not be loaded. Try again shortly."
      />
    );
  }

  const questions = quiz.data;
  const answeredCount = Object.keys(answers).length;
  const correctCount = Object.entries(answers).filter(([id, index]) => {
    const question = questions.find((item) => item.id === id);
    return question?.options[index]?.kind === "interview";
  }).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold">Pattern Quiz</h1>
        <span className="text-sm text-muted">
          {answeredCount} / {questions.length} answered · {correctCount} correct
        </span>
      </div>
      <p className="max-w-3xl text-sm text-muted">
        Each question contrasts a wrong answer, a brute-force plan, and the
        approach worth presenting in an interview. Click a choice to compare all
        three.
      </p>
      {patterns.data.map((pattern) => {
        const branch = questions.filter(
          (question) => question.pattern === pattern.slug,
        );
        if (branch.length === 0) {
          return null;
        }
        return (
          <section key={pattern.slug} className="space-y-3">
            <h2 className="text-lg font-semibold text-parchment">
              {pattern.title}
            </h2>
            {branch.map((question) => (
              <QuestionCard
                key={question.id}
                question={question}
                selected={answers[question.id]}
                onSelect={(index) =>
                  setAnswers((current) => ({
                    ...current,
                    [question.id]: index,
                  }))
                }
              />
            ))}
          </section>
        );
      })}
    </div>
  );
}
