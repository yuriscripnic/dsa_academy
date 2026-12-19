# Autocomplete

Given a list of `words` and a `prefix`, build a trie from the words and return
every word that starts with `prefix`, sorted alphabetically.

## Rules

- Each word is stored along a path of characters in a trie; words that share a
  prefix share the same path, and duplicate words are stored once.
- Return every word that starts with `prefix`, sorted alphabetically, with each
  word appearing once.
- A word that equals `prefix` is a match.
- An empty `prefix` or an empty `words` list returns `[]`.

## Examples

With `words = ["car", "cat"]` and `prefix = "ca"`, the result is:

```python
["car", "cat"]
```

With `words = ["dog"]` and `prefix = "x"`, the result is:

```python
[]
```

The examples above are also the visible test cases.
