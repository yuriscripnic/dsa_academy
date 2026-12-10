def check_inclusion(s1: str, s2: str) -> bool:
    size = len(s1)
    if size == 0:
        return True
    if size > len(s2):
        return False

    def counts(text: str) -> dict[str, int]:
        result: dict[str, int] = {}
        for char in text:
            result[char] = result.get(char, 0) + 1
        return result

    window = counts(s2[:size])
    target = counts(s1)
    if window == target:
        return True
    for right in range(size, len(s2)):
        entering = s2[right]
        leaving = s2[right - size]
        window[entering] = window.get(entering, 0) + 1
        window[leaving] -= 1
        if window[leaving] == 0:
            del window[leaving]
        if window == target:
            return True
    return False
