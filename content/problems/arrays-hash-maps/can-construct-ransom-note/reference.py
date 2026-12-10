from collections import Counter


def can_construct(ransom_note: str, magazine: str) -> bool:
    available = Counter(magazine)
    for character in ransom_note:
        if available[character] == 0:
            return False
        available[character] -= 1
    return True
