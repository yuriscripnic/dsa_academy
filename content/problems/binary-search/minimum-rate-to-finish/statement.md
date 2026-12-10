# Minimum Eating Rate

You have `piles` of positive integers and `h` hours. Each hour you choose one
pile and eat up to a fixed rate of items from it. If a pile has fewer items than
the rate, you finish it and stop for that hour. Return the smallest integer rate
that lets you finish every pile within `h` hours.

It is always possible because `h >= len(piles)`.

## Constraints

- `1 <= len(piles) <= 100000`
- `1 <= piles[i] <= 10^9`
- `len(piles) <= h <= 10^9`

## Examples

The examples below are also the visible test cases.
