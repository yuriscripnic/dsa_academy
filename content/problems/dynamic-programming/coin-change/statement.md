# Coin Change

You are given coin denominations and a target `amount`. Each denomination can
be used any number of times. Return the fewest coins needed to make exactly
`amount`, or `-1` when it cannot be made.

## Constraints

- `1 <= len(coins) <= 12`
- `1 <= coins[i] <= 10^4`
- `0 <= amount <= 10^4`
- Coins are not necessarily sorted or unique.
- Aim for `O(amount * len(coins))` time and `O(amount)` extra space.

## Examples

The examples below are also the visible test cases.

- `coins = [1, 2, 5]`, `amount = 11` → `3`
- `coins = [2]`, `amount = 3` → `-1`
