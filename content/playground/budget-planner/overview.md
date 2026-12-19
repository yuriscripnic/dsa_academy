# Budget Planner

A budget planner answers small optimization questions: which routes avoid
blocked cells, which purchases fit within a spending limit, and which path up a
staircase costs the least. Each one can be solved by filling a table of
subproblems once and reading answers from the table instead of re-exploring the
same choices.

## Why dynamic programming?

Dynamic programming works when a large answer can be built from answers to
smaller, overlapping subproblems. Counting routes through a grid is the clearest
example: every open cell's route count depends on the cells directly above and
to the left. The knapsack stage turns that idea into a two-dimensional table
over item prefixes and capacities. The staircase stage keeps a single row of
costs, because each step only depends on the previous two cells.

Every stage visualizes its table at each step. The DP table renderer highlights
the cell being filled and the cells it reads, so you can watch dependencies
flow into each new value.

## Stages

1. **Grid routes** — count right/down paths from the top-left to the
   bottom-right of a grid while treating blocked cells as impassable.
2. **Pack budget** — choose at most one copy of each item to maximize value
   without spending more than the budget.
3. **Ladder cost** — find the cheapest way to climb a staircase one or two
   steps at a time.

All three stages are deterministic: the same input always produces the same
output and the same trace events.

## What comes next

Each stage isolates one table shape: a full grid, an item-by-capacity table,
and a single rolling row. Try the scenario inputs on each stage to watch the
current cell and its dependencies light up as the table fills.
