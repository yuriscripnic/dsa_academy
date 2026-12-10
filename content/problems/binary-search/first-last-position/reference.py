def search_range(nums: list[int], target: int) -> list[int]:
    def lower_bound(value: int) -> int:
        low = 0
        high = len(nums)
        while low < high:
            mid = low + (high - low) // 2
            if nums[mid] < value:
                low = mid + 1
            else:
                high = mid
        return low

    start = lower_bound(target)
    if start == len(nums) or nums[start] != target:
        return [-1, -1]
    return [start, lower_bound(target + 1) - 1]
