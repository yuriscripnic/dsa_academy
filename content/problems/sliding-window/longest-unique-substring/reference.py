def longest_unique_substring(s: str) -> int:
    last: dict[str, int] = {}
    left = 0
    best = 0
    for right, char in enumerate(s):
        if char in last:
            left = max(left, last[char] + 1)
        last[char] = right
        best = max(best, right - left + 1)
    return best
