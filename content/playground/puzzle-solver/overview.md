# Puzzle Solver

A puzzle solver builds an answer one decision at a time: it makes a choice,
recurses to see whether that choice can be completed, and backs up to try the
next option when a branch cannot continue. The three stages in this project
apply the same pattern to listing subsets, listing orderings, and counting
valid N-queens boards.

## Why backtracking?

Backtracking is depth-first search over decisions rather than over a fixed
graph. A decision tree grows as the search runs: each node records a choice,
each edge records the option that led to it, and the recursion stack is the
current path from the root. When a branch reaches a complete answer it is
recorded as a solution; when a branch cannot lead to an answer it is marked as
a dead end and abandoned.

Every stage visualizes its decision tree at each event. Nodes on the current
path are highlighted, dead-end nodes are marked pruned, and completed answers
accumulate in the solutions line. Each event carries full tree snapshots, so
any event can be inspected on its own.

## Stages

1. **Subset claims** — list every subset of a list by choosing, for each item,
   to exclude it first and include it second.
2. **Permute schedules** — list every ordering of a list by choosing an unused
   item for each position in input order.
3. **Queen guards** — count placements of `n` queens on an `n` by `n` board so
   that no two share a row, column, or diagonal.

All three stages are deterministic: the same input always produces the same
output and the same sequence of decisions and backtracks.

## What comes next

Each stage pins its ordering so traces are repeatable. Try the scenario inputs
to watch the active path grow down a branch, watch dead ends become pruned
nodes, and watch completed answers appear in the solutions line.
