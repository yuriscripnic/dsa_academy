def min_window(s: str, t: str) -> str:
    if not t:
        return ""
    need: dict[str, int] = {}
    for char in t:
        need[char] = need.get(char, 0) + 1

    have: dict[str, int] = {}
    matched = 0
    left = 0
    best_start = 0
    best_len = len(s) + 1

    for right, char in enumerate(s):
        if char in need:
            have[char] = have.get(char, 0) + 1
            if have[char] == need[char]:
                matched += 1
        while matched == len(need):
            length = right - left + 1
            if length < best_len:
                best_len = length
                best_start = left
            leaving = s[left]
            if leaving in need:
                have[leaving] -= 1
                if have[leaving] < need[leaving]:
                    matched -= 1
            left += 1
    return s[best_start : best_start + best_len] if best_len <= len(s) else ""
