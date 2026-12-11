# House Robber

You are planning a night of robberies on a street. Each house holds some
money, but adjacent houses share an alarm: robbing two adjacent houses triggers
it. Return the most money you can collect without robbing two adjacent houses.

## Constraints

- `1 <= len(nums) <= 100`
- `0 <= nums[i] <= 400`
- You may skip houses.
- Aim for `O(n)` time and `O(1)` extra space.

## Examples

The examples below are also the visible test cases.

- `[1, 2, 3, 1]` → `4`
- `[2, 7, 9, 3, 1]` → `12`
