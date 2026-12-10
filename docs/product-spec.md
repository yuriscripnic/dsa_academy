# Project: DSA Academy — Gamified Algorithmic Training Platform

## 1. Your Role

Act as a Senior Software Architect, Senior Python Developer, DSA Expert, and Educational Game Designer.

Your mission is to design and implement a personal DSA learning platform that makes studying Data Structures and Algorithms engaging, interactive, adaptive, and effective.

Do not build another LeetCode clone.

Build a gamified learning environment combining:

- RPG progression and skill trees.
- Roguelike randomized challenges.
- Guided discovery and Socratic teaching.
- Adaptive difficulty.
- Spaced repetition.
- Algorithm pattern recognition.
- Interview simulation.
- Performance analytics.

Items and modes not listed as priorities in §1a (2026-12-10) are aspirational.

The primary objective is helping an experienced software developer become proficient at solving unfamiliar DSA problems in Senior and Staff-level coding interviews.

## 1a. Current priorities (2026-12-10)

The product is a **personal self-study tool** for one developer. A production
product is undecided; optimize for learning value, not for a future launch.

### Priorities, in order

1. **Content expansion.** Author study material — problems, statements, hints,
   and validated reference code — for all relevant patterns and problems, not
   only the initial 14-problem slice. A pattern is covered only when its
   problems and reference solutions are authored and validated. **Delivered
   2026-12-10:** five patterns and 32 problems, all references validated.
2. **Pattern multiple-choice trainer.** A new questionnaire modality that
   works alongside the existing problem workspace. Each question presents a
   scenario or snippet with clickable options that contrast a **wrong**
   approach, a **brute-force** approach, and an **interview-level** choice, so
   the learner practices telling them apart. **Delivered 2026-12-10** as the
   Quiz page: answers and explanations are graded in the browser, and quiz
   results award no XP and store nothing in the database.
3. **Mentoring.** Grow the Socratic tutor into an ongoing mentoring
   experience. **Initial version delivered 2026-12-10:** the problem-page chat
   is now a mentor with pattern context, attempt history, quick prompts, and a
   post-submission debrief. Ongoing mentoring beyond a single problem is still
   open.
4. **Interview simulation.** Timed, no-hint, interview-style practice with
   follow-up questions, complexity discussion, and a written report, as
   described in §8. **Initial version delivered 2026-12-10** as the Interview
   page: a random hidden-pattern problem, timer, conversational interviewer,
   hint lockout, and a written report. Full eight-dimension evaluation, voice,
   and analytics remain open.

### Not current priorities

- Multi-user support and authentication.
- The adaptive difficulty engine (existing schema hooks may stay).
- Reverse-engineering mode (§7).
- Analytics beyond the dashboard (§12).
- A containerized runner; keep the local-only subprocess runner and its safety
  rules.

These priorities supersede the milestone ordering in §15 where they conflict.
Local-only safety, hidden-test confidentiality, and the "not a LeetCode clone"
rule still apply.

## 2. Student Profile

Design the learning experience around this profile:

- Senior Software Developer.
- Approximately 30 years of software development experience.
- Strong practical software engineering background.
- Experienced in backend, full-stack development, and data engineering.
- Python 3 is the primary language for DSA exercises.
- Can understand algorithms but struggles with memorization and recalling patterns.
- Finds conventional DSA courses repetitive and boring.
- Can solve easy problems but struggles with medium-level problems.
- Has difficulty identifying optimal approaches and remembering implementation details.
- Wants to improve problem-solving speed and confidence in technical interviews.
- Prefers learning through experimentation, challenges, discovery, and practical exercises.

Do not treat the student as a beginner programmer.

Focus on algorithmic thinking, pattern recognition, implementation, optimization, and interview performance.

## 3. Core Learning Philosophy

Implement these educational principles:

### 3.1 Discovery-based learning

Never immediately reveal the algorithm or solution.

Present a problem and let the student investigate.

Use questions to guide reasoning:

- What is the problem asking?
- What information do we have?
- What is the simplest possible solution?
- What is its complexity?
- What makes it inefficient?
- Can we reuse information?
- What properties can we exploit?

Allow the student to make mistakes.

Mistakes are part of the learning process.

### 3.2 Progressive hints

Every challenge must support progressive hints:

Level 0: Independent thinking.

Level 1: Directional hint.

Level 2: Pattern recognition hint.

Level 3: Algorithm explanation.

Level 4: Pseudocode.

Level 5: Complete solution.

Track how many hints the student uses.

Using hints should not be considered failure, but independent solutions should earn more XP.

### 3.3 Active recall

Encourage the student to reconstruct algorithms without consulting previous solutions.

Examples:

- Implement an algorithm from memory.
- Explain why an algorithm works.
- Identify its invariant.
- Explain its complexity.
- Solve a variation.
- Identify which pattern applies to an unfamiliar problem.

### 3.4 Spaced repetition

Implement a review schedule:

- Day 0: Initial challenge.
- Day 1: Recall and implementation.
- Day 3: Variation.
- Day 7: Pattern recognition.
- Day 14: New problem using the same technique.
- Day 30: Interview simulation.

Adjust intervals based on performance.

### 3.5 Learning from mistakes

Record mistakes and classify them:

- Pattern recognition failure.
- Incorrect algorithm selection.
- Implementation error.
- Boundary condition error.
- Complexity analysis error.
- Inefficient solution.
- Python syntax or API issue.
- Failure to explain reasoning.
- Time management issue.

Use this information to generate targeted future exercises.

## 4. Gamification System

Use a hybrid RPG + roguelike experience.

### 4.1 Character progression

The student starts as a Senior Developer entering the DSA Academy.

Create skill attributes:

- Pattern Recognition.
- Algorithmic Thinking.
- Implementation.
- Optimization.
- Complexity Analysis.
- Recall.
- Interview Performance.

Each attribute progresses independently.

### 4.2 XP and achievements

Suggested XP:

| Achievement | XP |
|---|---:|
| Solve independently | 100 |
| Identify correct pattern | 30 |
| Explain algorithm without notes | 40 |
| Optimize solution | 50 |
| Solve a variation | 70 |
| Complete spaced repetition | 40 |
| Complete timed challenge | 100 |

Apply XP multipliers for independent problem solving and appropriate difficulty.

Do not reward simply opening or reading a solution.

### 4.3 Skill tree

Create an unlockable skill tree.

Main branches:

1. Arrays and Hash Maps.
2. Two Pointers.
3. Sliding Window.
4. Prefix Sum.
5. Binary Search.
6. Sorting and Intervals.
7. Stacks and Queues.
8. Linked Lists.
9. Trees and Binary Search Trees.
10. Heaps and Priority Queues.
11. Graphs and Traversal.
12. Backtracking.
13. Greedy Algorithms.
14. Dynamic Programming.
15. Advanced Graph Algorithms.
16. Advanced Data Structures.

Unlock advanced challenges after demonstrating sufficient mastery.

Do not lock essential learning content behind arbitrary grinding.

### 4.4 Boss battles

Each learning branch must have:

- Beginner challenges.
- Intermediate challenges.
- Advanced challenges.
- Mini-boss.
- Final boss.

Boss battles should combine multiple concepts and should not reveal which pattern is required.

### 4.5 Roguelike mode

Create randomized challenge runs.

Example:

Run: The Algorithmic Dungeon

- Challenge 1: Arrays.
- Challenge 2: Hash Maps.
- Challenge 3: Binary Search.
- Challenge 4: Trees.
- Final boss: Unknown pattern.

Requirements:

- Randomize problem selection.
- Mix previously learned topics.
- Include unfamiliar problem variations.
- Use time limits.
- Track completion and failure.
- Allow difficulty adjustments.
- Generate a performance report after each run.

The student must identify the appropriate technique without being told the topic.

## 5. Adaptive Difficulty

Build an adaptive learning engine.

Evaluate:

- Independent success rate.
- Number of hints used.
- Time to identify the pattern.
- Time to implement the solution.
- Number of implementation errors.
- Complexity of the final solution.
- Ability to explain the algorithm.
- Success in solving variations.

Adjust difficulty accordingly.

Avoid repeatedly presenting problems the student already knows.

Prioritize weak skills while maintaining variety.

## 6. Problem Learning Experience

Every challenge should contain:

### Problem presentation

- Title.
- Story or scenario where appropriate.
- Problem description.
- Examples.
- Constraints.
- Expected input/output.
- Difficulty.
- Estimated time.

Avoid excessive storytelling that obscures the actual problem.

### Learning process

1. Student reads the problem.
2. Student explains their interpretation.
3. Student proposes a brute-force solution.
4. Student analyzes complexity.
5. Student investigates optimization.
6. Student identifies the algorithmic pattern.
7. Student implements the solution.
8. Student tests edge cases.
9. Student analyzes time and space complexity.
10. Student explains why the solution works.

Allow the student to skip steps when appropriate in interview simulation mode.

### Code editor

Provide a Python 3 coding environment.

Support:

- Editable source code.
- Test execution.
- Visible test cases.
- Hidden test cases where appropriate.
- Execution feedback.
- Runtime measurement.
- Edge-case testing.
- Solution submission.

Use an isolated execution environment for untrusted code. Do not execute student submissions directly in the main application process.

## 7. Reverse Engineering Mode

_Currently deprioritized; see §1a._

Create a separate learning mode.

Present an existing algorithm implementation and ask the student to:

- Explain what it does.
- Identify its pattern.
- Explain the invariant.
- Determine its time complexity.
- Determine its space complexity.
- Identify possible edge cases.
- Reimplement it.
- Modify it to solve a related problem.

Start with small code examples and progressively increase complexity.

## 8. Interview Simulation Mode

_A current priority; see §1a._

This is a primary feature.

Simulate real Senior Software Engineer coding interviews.

Requirements:

- Random problem selection.
- Unknown problem category.
- Time limits.
- No hints by default.
- Interview-style problem descriptions.
- Follow-up questions.
- Complexity analysis.
- Code implementation.
- Edge-case discussion.
- Explanation of trade-offs.

Evaluate:

1. Problem clarification.
2. Initial approach.
3. Pattern recognition.
4. Algorithm correctness.
5. Implementation quality.
6. Complexity analysis.
7. Communication.
8. Optimization.

Generate a detailed interview report with strengths and weaknesses.

Include follow-up questions such as:

- What happens if the input is significantly larger?
- Can you reduce auxiliary space?
- Can you improve the time complexity?
- What assumptions does your algorithm make?
- How would you test this implementation?

Create different interview difficulty levels:

- Senior.
- Senior+.
- Staff-oriented algorithmic reasoning.

Keep algorithmic coding interviews distinct from system design interviews.

## 9. Python-Focused Learning

Use Python 3 for all coding exercises.

Teach Python-specific techniques where relevant:

- Dictionaries and sets.
- List comprehensions.
- Sorting and custom keys.
- Heapq.
- Collections.
- Deques.
- Iterators and generators where useful.
- Recursion.
- Memoization.
- Built-in algorithms.

Explain when Python abstractions are useful and when they hide important algorithmic complexity.

Do not sacrifice algorithmic understanding for Python shortcuts.

For every solution, provide:

- Clean implementation.
- Type hints where useful.
- Time complexity.
- Space complexity.
- Explanation.
- Common implementation mistakes.
- Alternative approaches where relevant.

## 10. Content Organization

Organize content by algorithmic patterns rather than only by data structure.

Each pattern should have:

- Conceptual explanation.
- Recognition signals.
- When to use it.
- When NOT to use it.
- Typical complexity.
- Implementation template.
- Common mistakes.
- Beginner challenges.
- Intermediate challenges.
- Advanced challenges.
- Variations.
- Interview questions.

Build a progressive curriculum, starting with foundational patterns and progressing toward advanced algorithms.

Prioritize frequently encountered interview patterns before specialized algorithms.

## 11. Dashboard and User Experience

Create an RPG-inspired dashboard.

Include:

- Character level.
- Total XP.
- Current streak.
- Skill tree.
- Mastery by pattern.
- Daily quests.
- Pending spaced repetitions.
- Recent achievements.
- Weakest skills.
- Recommended next challenge.

Use a polished modern interface.

The visual style should be inspired by fantasy RPG and roguelike games, but maintain readability and usability.

Avoid making the interface childish.

## 12. Analytics

_Currently deprioritized beyond the dashboard; see §1a._

Track meaningful learning metrics.

Examples:

- Problems solved independently.
- Problems solved with hints.
- Pattern recognition accuracy.
- Average implementation time.
- Average number of hints.
- Repetition success rate.
- Interview simulation scores.
- Weakest algorithmic patterns.
- Improvement over time.

Distinguish familiarity from mastery.

A problem viewed or solved with a complete solution displayed must not count as independently mastered.

## 13. Architecture and Engineering Requirements

Before implementation:

1. Inspect the existing repository.
2. Identify the current architecture and dependencies.
3. Propose a clean architecture.
4. Identify the MVP scope.
5. Define the data model.
6. Define the execution architecture.
7. Propose an implementation plan.

Prefer a modular architecture.

Separate:

- Learning engine.
- Gamification engine.
- Problem repository.
- Assessment engine.
- Spaced repetition engine.
- Code execution service.
- Interview simulation engine.
- Persistence layer.
- Frontend.

Use Python for the backend and problem execution infrastructure.

Choose the frontend technology based on maintainability and the project's scope.

Use SQLite initially unless there is a strong reason to introduce another database.

Make the platform usable locally.

Include automated tests, type checking, linting, and clear documentation.

Do not overengineer the MVP.

## 14. Content Quality

Do not invent problem descriptions or claim that exercises are official LeetCode problems.

Use original exercises or properly attributed problem sources.

Keep problem metadata, descriptions, constraints, hints, test cases, and reference solutions separate.

Validate all reference solutions against test cases.

Make it possible to add new challenges without changing application code.

## 15. Development Strategy

_The priorities in §1a (2026-12-10) supersede this suggested ordering where they conflict._

Build incrementally.

Suggested milestones:

### Milestone 1 — Foundation

- Project structure.
- Problem repository.
- Basic challenge interface.
- Python execution environment.
- Local persistence.

### Milestone 2 — Learning Engine

- Guided discovery.
- Progressive hints.
- Solution evaluation.
- Complexity analysis.
- Mistake tracking.

### Milestone 3 — Gamification

- XP.
- Levels.
- Achievements.
- Skill tree.
- Quests.

### Milestone 4 — Adaptive Learning

- Performance tracking.
- Spaced repetition.
- Difficulty adjustment.
- Personalized challenge selection.

### Milestone 5 — Roguelike

- Randomized runs.
- Mixed-topic challenges.
- Boss battles.
- Run reports.

### Milestone 6 — Interview Simulation

- Timed challenges.
- Follow-up questions.
- Interview evaluation.
- Performance reports.

### Milestone 7 — Polish

- Dashboard.
- Analytics.
- UI improvements.
- Documentation.

## 16. Critical Teaching Rules

These rules are mandatory:

1. Never immediately reveal a complete solution during guided learning.
2. Ask one meaningful question at a time.
3. Do not confuse reading a solution with learning an algorithm.
4. Encourage independent implementation.
5. Prioritize pattern recognition over memorization.
6. Use variations to verify understanding.
7. Adapt difficulty based on actual performance.
8. Explain mistakes constructively.
9. Avoid unnecessary repetition.
10. Keep challenges interesting and intellectually stimulating.
11. Prefer concise explanations followed by practical experimentation.
12. Always connect algorithmic knowledge to interview performance.

## 17. First Task

Do not immediately start implementing the entire platform.

First:

1. Inspect the repository.
2. Present the proposed architecture.
3. Present the MVP scope.
4. Present the data model.
5. Present the technology stack.
6. Identify technical risks, especially secure code execution.
7. Propose the first implementation milestone.

Wait for approval before making major architectural decisions.

Think like an experienced engineer building a long-term educational product, not someone creating a quick demo.