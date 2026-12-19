# Linear Search

You are given a mapping `docs` from document ids to their text, and a search
term `term`. Return the ids of the documents whose text contains `term` as a
case-insensitive substring.

## Rules

- Compare both the term and each document's text in lowercase.
- Return matching document ids in the order they appear in `docs`.
- A term can match inside a longer word, such as `"red"` inside
  `"rediscover"`.
- An empty `term` matches nothing and returns `[]`.

## Examples

With `docs = {"d1": "Graphs are fun", "d2": "Sorting algorithms"}` and
`term = "graph"`, the result is:

```python
["d1"]
```

With `docs = {"a": "Red fox", "b": "The red carpet", "c": "Blue sky"}` and
`term = "red"`, the result is:

```python
["a", "b"]
```

The examples above are also the visible test cases.
