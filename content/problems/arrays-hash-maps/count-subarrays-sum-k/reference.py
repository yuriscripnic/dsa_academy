from collections import defaultdict


def count_subarrays_sum_k(nums: list[int], k: int) -> int:
    counts: dict[int, int] = defaultdict(int)
    counts[0] = 1
    total = 0
    answer = 0
    for value in nums:
        total += value
        answer += counts[total - k]
        counts[total] += 1
    return answer
