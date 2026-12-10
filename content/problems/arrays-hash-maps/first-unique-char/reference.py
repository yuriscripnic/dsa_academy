from collections import Counter


def first_unique_char(s: str) -> int:
    counts = Counter(s)
    for index, character in enumerate(s):
        if counts[character] == 1:
            return index
    return -1
