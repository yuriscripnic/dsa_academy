def decode_string(s: str) -> str:
    parts: list[str] = []
    counts: list[int] = []
    current = ""
    number = 0
    for char in s:
        if char.isdigit():
            number = number * 10 + int(char)
        elif char == "[":
            parts.append(current)
            counts.append(number)
            current = ""
            number = 0
        elif char == "]":
            current = parts.pop() + counts.pop() * current
        else:
            current += char
    return current
