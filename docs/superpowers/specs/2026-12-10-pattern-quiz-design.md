# Pattern Quiz — Design

**Date:** 2026-12-10
**Status:** Implemented 2026-12-10
**Scope:** Content, API, and a frontend page

## Intent

Give the learner a fast way to practice telling apart a wrong approach, a
brute-force approach, and the approach worth presenting in an interview. The
quiz sits beside the problem workspace as a separate recall exercise.

## Content

Each pattern has `content/quizzes/<pattern>.yaml`:

```yaml
questions:
  - id: unique-question-id
    prompt: Scenario or question text.
    options:
      - kind: wrong
        text: A clearly incorrect plan.
      - kind: brute
        text: A correct but costly plan.
      - kind: interview
        text: The approach to present.
    explanation: Why the interview choice wins and the others lose.
```

Rules, enforced by the loader:

- exactly one `wrong`, one `brute`, and one `interview` option per question;
- globally unique question ids;
- the file name is an existing pattern slug; the loader fills `pattern`;
- options are authored in varied order so the answer position carries no signal.

## API

`GET /api/quiz` returns `id`, `pattern`, `prompt`, `options` (`kind`, `text`),
and `explanation`. The server does not grade; the client compares the selected
option's kind with `interview`.

## UI

`/quiz` groups questions by pattern. Clicking an option reveals all three kind
labels, highlights the interview-level option, and shows the explanation. The
header reports answered and correct counts for the session. Re-answering
updates the counts.

## Decisions

- **Browser-graded, stateless.** No new tables, no XP, no mastery interaction;
  the quiz is a study aid, not an assessment record.
- **Conceptual questions, not per-problem snippets.** Two questions per
  pattern keep authoring proportional to value; `reference.py` remains the
  interview-level code asset for a future code-reading quiz.
- **No shuffling at runtime.** Authors control option order, which keeps the
  quiz deterministic and testable.

## Non-goals

Per-question code snippets, scoring history, spaced repetition, XP integration,
and pattern detail pages.

## Verification

- Backend: `tests/test_api_quiz.py` checks every pattern and the three kinds;
  `tests/test_content.py` rejects a question missing a kind.
- Frontend: `src/pages/Quiz.test.tsx` clicks an option and checks labels,
  explanation, and score.
- `make check` and `make validate-content`.
