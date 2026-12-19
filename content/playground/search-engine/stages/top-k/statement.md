# Top K Documents

Given `scores`, a mapping from document ids to integer scores, return the `k`
highest-scoring document ids.

## Rules

- Order documents by score descending.
- Break ties alphabetically by document id.
- Return at most `k` ids; if `k <= 0`, return `[]`.
- If `k` is larger than the number of documents, return every document id in
  rank order.

## Examples

With `scores = {"a": 3, "b": 1, "c": 2}` and `k = 2`, the result is:

```python
["a", "c"]
```

With `scores = {"a": 1}` and `k = 5`, the result is:

```python
["a"]
```

The examples above are also the visible test cases.
