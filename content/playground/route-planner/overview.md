# Route Planner

Every mapping and navigation tool starts with the same questions: which places
are connected, and how do you get from one place to another? This project
builds that foundation from scratch. You will turn a raw list of roads into a
clean graph representation, implement the two core traversal strategies that
almost every pathfinding algorithm is built on, extend the graph to carry
travel weights, and then find and reconstruct the cheapest routes.

## Why graphs?

A road network is a graph: locations are nodes and roads are edges. Storing it
as an adjacency list gives fast lookups of a location's neighbors and makes it
easy to explore one location at a time. Real networks are messy, though: roads
are listed in arbitrary order, the same road may appear twice, and a location
might even list a road to itself. The first stage fixes those details so every
later algorithm sees a consistent, deterministic structure.

## Stages

1. **Graph representation** — convert a list of undirected road pairs into an
   adjacency map with sorted, distinct neighbors and no self-loops.
2. **Breadth-first search** — explore outward from a start location one layer
   at a time using a queue, emitting trace events along the way.
3. **Depth-first search** — follow one route as far as possible before backing
   up using a stack or recursion, also emitting trace events.
4. **Weighted graph** — represent each road with a positive integer travel
   weight, keep both endpoints as keys, ignore self-loops, and store the
   smallest weight when the same pair appears more than once.
5. **Dijkstra's algorithm** — settle locations in increasing distance order
   with a min-heap to compute the shortest total travel distance from a start.
6. **Shortest path** — track predecessors during Dijkstra's search and rebuild
   the minimum-weight route between two locations.

The traversal stages use deterministic neighbor order, so the same graph and
start location always produce the same visit order—and the same trace.

## What comes next

The weighted graph, Dijkstra's algorithm, and path reconstruction stages form
a complete route-planning pipeline: store the roads, compute the distances,
and recover the route that achieves them. Compare Dijkstra with a plain BFS
hop count to see why ignoring weights can pick the wrong route.
