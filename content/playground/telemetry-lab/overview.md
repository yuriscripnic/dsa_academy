# Telemetry Lab

A telemetry pipeline receives a continuous stream of device status messages and
numeric sensor readings. Before it can raise alerts or summarize recent
activity, it needs a few small, dependable building blocks: a delimiter checker
for structured payloads, a monotonic stack for next-greater lookahead, and
sliding-window helpers backed by a queue or deque.

## Why stacks and queues?

A stack is the right tool whenever the most recent unfinished item must be
resolved first. Nested delimiters work that way, and so does the monotonic
stack in the next-greater stage: each new reading resolves every waiting
reading that is smaller than it.

A queue keeps items in arrival order. Sliding windows work that way too: one
end of the structure admits the newest reading while the other end releases
readings that have aged out of the window. A deque generalizes the queue so the
window maximum stage can also drop dominated readings from the back.

Every stage visualizes its data structure at each step. Stack stages show the
stack with the top at the end of the array, and queue stages show the queue
with the front at index 0.

## Stages

1. **Balanced stream** — scan a string of brackets and other characters, using a
   stack to confirm that every opener closes in the right order.
2. **Next greater signal** — for each reading, find the next strictly greater
   reading to its right using a monotonic stack of pending indices.
3. **Window maximum** — return the maximum of every fixed-width window using a
   monotonic deque of indices.
4. **Moving sum** — return the sum of every fixed-width window using a FIFO
   queue and a running total.

All four stages are deterministic: the same input always produces the same
output and the same trace events.

## What comes next

Each stage isolates one streaming idea that appears in larger data pipelines.
Try the scenario inputs on each stage to watch the stack grow and unwind or the
queue slide across the input.
