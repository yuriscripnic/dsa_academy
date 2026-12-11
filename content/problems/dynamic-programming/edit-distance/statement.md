# Edit Distance

Return the minimum number of single-character insertions, deletions, and
replacements needed to turn `word1` into `word2`.

## Constraints

- `0 <= len(word1), len(word2) <= 500`
- Words contain lowercase English letters and may be empty.
- Each operation changes one character position and costs 1.
- Aim for `O(mn)` time and `O(mn)` extra space, where `m` and `n` are the word
  lengths.

## Examples

The examples below are also the visible test cases.

- `word1 = "horse"`, `word2 = "ros"` → `3`
- `word1 = "intention"`, `word2 = "execution"` → `5`
