def min_subarray_len(nums: list[int], target: int) -> int:
    best = len(nums) + 1
    left = 0
    total = 0
    for right, value in enumerate(nums):
        total += value
        while total >= target:
            best = min(best, right - left + 1)
            total -= nums[left]
            left += 1
    return 0 if best > len(nums) else best
