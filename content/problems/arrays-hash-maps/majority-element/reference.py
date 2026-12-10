def majority_element(nums: list[int]) -> int:
    candidate: int | None = None
    score = 0
    for value in nums:
        if score == 0:
            candidate = value
        score += 1 if value == candidate else -1
    return candidate if candidate is not None else nums[0]
