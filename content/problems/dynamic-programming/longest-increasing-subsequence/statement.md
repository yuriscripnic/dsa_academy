# Longest Increasing Subsequence

Return the length of the longest strictly increasing subsequence of `nums`.
The elements do not need to be contiguous, but their order in `nums` must be
preserved.

## Constraints

- `1 <= len(nums) <= 300`
- `-10^4 <= nums[i] <= 10^4`
- The subsequence must be strictly increasing, so equal values do not extend
  it.
- Aim for `O(n^2)` time and `O(n)` extra space.

## Examples

The examples below are also the visible test cases.

- `[10, 9, 2, 5, 3, 7, 101, 18]` → `4`
- `[0, 1, 0, 3, 2, 3]` → `4`
