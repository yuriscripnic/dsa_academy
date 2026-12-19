# Inverted Index

Given `docs`, a mapping from document ids to raw text, build an inverted index
that maps each term to the sorted list of document ids that contain it.

## Rules

- Lowercase the text, then split it into tokens using runs of letters and
  digits; punctuation and whitespace separate tokens.
- A document that repeats a term contributes its id only once for that term.
- Each posting list is sorted alphabetically, and documents with no tokens
  contribute no entries.
- An empty `docs` mapping returns `{}`.

## Examples

With `docs = {"d1": "red fox", "d2": "red car"}`, the result is:

```python
{"car": ["d2"], "fox": ["d1"], "red": ["d1", "d2"]}
```

With `docs = {"a": "Hello world"}`, the result is:

```python
{"hello": ["a"], "world": ["a"]}
```

The examples above are also the visible test cases.
