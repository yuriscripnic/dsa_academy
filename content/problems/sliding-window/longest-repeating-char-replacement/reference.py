def character_replacement(s: str, k: int) -> int:
    counts: dict[str, int] = {}
    left = 0
    highest = 0
    best = 0
    for right, char in enumerate(s):
        counts[char] = counts.get(char, 0) + 1
        highest = max(highest, counts[char])
        if right - left + 1 - highest > k:
            counts[s[left]] -= 1
            left += 1
        best = max(best, right - left + 1)
    return best
