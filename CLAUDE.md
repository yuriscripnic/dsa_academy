# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository state

This project currently contains only `README.md` — a detailed product specification for **DSA Academy**, a personal gamified DSA training platform. There is no source code, build system, or test suite yet, and the directory is not a git repository. Do not invent build/lint/test commands; add the real ones here once tooling exists.

`README.md` is the authoritative spec. Read it in full before any architectural or implementation work.

## Before implementing: approval gate

README §17 ("First Task") explicitly forbids jumping into full implementation. The expected response to a build request is:

1. Inspect the repository (state above).
2. Propose architecture, MVP scope, data model, and technology stack.
3. Identify technical risks — especially sandboxed execution of untrusted student code.
4. Propose Milestone 1.
5. Wait for approval before major architectural decisions.

Build incrementally through the milestones below; do not scaffold the whole platform unprompted.

## Product shape

A learning environment for one expert user (≈30 years' experience, Python 3) targeting Senior/Staff algorithmic interviews. It is explicitly **not** a LeetCode clone. The user's weak points are medium-difficulty pattern recognition and recall — do not teach down to a beginner.

### Modes

- **Guided discovery** challenges with progressive hints (levels 0–5: independent → directional → pattern → algorithm → pseudocode → full solution). Hint usage is tracked, not penalized.
- **Reverse engineering**: given an implementation, explain what it does, identify pattern/invariant/complexity, then reimplement and modify it.
- **Interview simulation**: random unknown-category problem, timed, no hints by default, follow-up questions, scored report.
- **Roguelike runs**: randomized mixed-topic gauntlet ending in a boss whose pattern is not revealed.

### Learning-engine rules (README §16, non-negotiable)

- Never reveal a complete solution during guided learning.
- Ask one meaningful question at a time.
- Prioritize pattern recognition over memorization; verify understanding through variations.
- Adapt difficulty from measured performance, not from a fixed sequence.
- Reading a solution is not mastery: never count it as independent solving.

Spaced repetition intervals: Day 0, 1, 3, 7, 14, 30, adjusted by performance. Mistakes are classified (pattern recognition, algorithm choice, implementation, boundary, complexity, efficiency, Python API, explanation, time management) and used to select future exercises.

## Architecture requirements

Keep concerns separated: learning engine, gamification engine, problem repository, assessment engine, spaced repetition engine, code execution service, interview simulation engine, persistence layer, frontend.

Hard constraints:

- Python backend and execution infrastructure; SQLite first.
- **Untrusted student code must run in an isolated sandbox — never in the main application process** (README §6). This is the main technical risk.
- Problem content (metadata, statements, constraints, hints, tests, reference solutions) lives as data separate from application code, so challenges can be added without code changes.
- Reference solutions must be validated against their test cases.
- Do not invent problems or present them as official LeetCode problems; use original or attributed content.
- Include tests, type checking, linting, and docs — but do not overengineer the MVP.
- Frontend: fantasy-RPG/roguelike-inspired but modern, readable, and not childish.

## Domain vocabulary

- **Attributes** (progress independently): Pattern Recognition, Algorithmic Thinking, Implementation, Optimization, Complexity Analysis, Recall, Interview Performance.
- **XP**: independent solve 100; correct pattern 30; explain without notes 40; optimize 50; solve variation 70; spaced repetition 40; timed challenge 100. Multipliers for independent work and appropriate difficulty; no XP for merely viewing a solution.
- **Skill-tree branches** (16): arrays/hash maps, two pointers, sliding window, prefix sum, binary search, sorting/intervals, stacks/queues, linked lists, trees/BSTs, heaps, graphs/traversal, backtracking, greedy, dynamic programming, advanced graphs, advanced data structures. Each branch runs beginner → intermediate → advanced → mini-boss → final boss.
- **Analytics** must distinguish familiarity from mastery.

## Milestones (README §15)

1. **Foundation** — project structure, problem repository, basic challenge interface, Python execution environment, local persistence.
2. **Learning engine** — guided discovery, progressive hints, solution evaluation, complexity analysis, mistake tracking.
3. **Gamification** — XP, levels, achievements, skill tree, quests.
4. **Adaptive learning** — performance tracking, spaced repetition, difficulty adjustment, personalized selection.
5. **Roguelike** — randomized runs, mixed topics, boss battles, run reports.
6. **Interview simulation** — timed challenges, follow-ups, evaluation, reports.
7. **Polish** — dashboard, analytics, UI, documentation.
