def min_eating_rate(piles: list[int], h: int) -> int:
    def feasible(rate: int) -> bool:
        return sum((pile + rate - 1) // rate for pile in piles) <= h

    low = 1
    high = max(piles)
    while low < high:
        mid = low + (high - low) // 2
        if feasible(mid):
            high = mid
        else:
            low = mid + 1
    return low
