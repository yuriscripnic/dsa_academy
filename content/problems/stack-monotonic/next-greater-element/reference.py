def next_greater(nums: list[int]) -> list[int]:
    result = [-1] * len(nums)
    stack: list[int] = []
    for index in range(len(nums) - 1, -1, -1):
        while stack and stack[-1] <= nums[index]:
            stack.pop()
        if stack:
            result[index] = stack[-1]
        stack.append(nums[index])
    return result
