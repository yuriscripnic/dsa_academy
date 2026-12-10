# Remove Duplicates in Place

`nums` is sorted in non-decreasing order. Remove the duplicates **in place** so
that each distinct value appears once at the beginning of the list, and return
the number of distinct values.

The order of the kept values must be preserved. Values after the returned length
may be anything; tests compare only the prefix `nums[:length]`.

## Constraints

- `1 <= len(nums) <= 100000`
- `-10^9 <= nums[i] <= 10^9`
- `nums` is sorted.
- Use `O(1)` extra space.

## Examples

The examples below are also the visible test cases. The expected value is the
returned length; the mutated prefix is checked separately.
