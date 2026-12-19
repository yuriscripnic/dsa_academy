# Search Engine

Finding the right document starts with two questions: which documents contain
a term, and which ones are most relevant? This project builds the small engine
behind a document search and ranking tool. You will start with a direct scan,
turn raw text into an inverted index, add prefix autocomplete with a trie, and
finish by ranking the top k documents with a heap.

## Why search structures?

Scanning every document is simple and works for tiny collections, but it
repeats work on every query. An inverted index flips the relationship around:
each token points straight to the documents that contain it. A trie takes a
different view of text, sharing prefixes so a lookup follows one character
path, and a min-heap keeps only the best candidates when you need a top-k
ranking rather than a full sort.

## Stages

1. **Linear search** — scan documents in order and collect the ids whose text
   contains a term, ignoring capitalization.
2. **Inverted index** — tokenize document text and map every term to its
   sorted list of matching document ids.
3. **Autocomplete** — build a trie from words and return every word with a
   prefix in alphabetical order, tracing the trie as it is built and searched.
4. **Top K documents** — use a min-heap of `(-score, id)` tuples to select the
   highest-scoring documents with alphabetical tie-breaking.

Each stage runs deterministically: the same input produces the same output
order, and the same trace events when a stage emits a visualization.

## What comes next

The four stages form a complete retrieval pipeline: find candidate documents,
index their terms, suggest completions, and rank the best results. Compare the
linear scan with the inverted index when thinking about query cost on a large
collection.
