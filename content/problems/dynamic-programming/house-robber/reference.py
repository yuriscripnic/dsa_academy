def rob(nums: list[int]) -> int:
    previous = 0
    current = 0
    for value in nums:
        previous, current = current, max(current, previous + value)
    return current
