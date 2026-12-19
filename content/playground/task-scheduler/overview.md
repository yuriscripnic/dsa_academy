# Task Scheduler

Before a build pipeline can run, it has to answer two practical questions:
which task should start next, and can every task ever become ready? This
project builds a small scheduling engine around those questions. You will
start by dispatching tasks from a priority queue, add cycle detection over
task dependencies, and finish by combining dependencies and priorities into a
deterministic topological schedule.

## Why heaps and dependency graphs?

A priority queue keeps the next most urgent task available without scanning
and sorting the entire list on every step. A plain heap alone is not enough for
real work, though: a task usually depends on other tasks finishing first. A
dependency graph captures those relationships, and a depth-first search can
tell you when the dependencies contradict each other. Once the graph is known
to be acyclic, Kahn's algorithm orders the tasks while a priority queue breaks
ties among everything that is ready.

## Stages

1. **Priority task queue** — store `(-priority, name)` pairs in a min-heap and
   return task names highest priority first, alphabetically for ties.
2. **Cycle detection** — run depth-first search over dependency edges and
   return one cycle as a path that starts and ends on the same task, or `[]`.
3. **Priority schedule** — combine Kahn's algorithm with a priority queue to
   order tasks by dependencies and priority, returning `[]` when a cycle
   blocks the schedule.

Each stage is deterministic: the same inputs always produce the same order and
the same trace events.

## What comes next

The three stages mirror a real scheduling pipeline: prioritize work, validate
that dependencies are acyclic, then produce a valid execution order. Try the
cycle scenario on the schedule stage to see why cycle detection is a
prerequisite for building any schedule.
