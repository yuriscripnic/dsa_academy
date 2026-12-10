def largest_rectangle(heights: list[int]) -> int:
    stack: list[int] = []
    best = 0
    for index, height in enumerate(heights):
        while stack and heights[stack[-1]] >= height:
            popped = stack.pop()
            left = stack[-1] if stack else -1
            best = max(best, heights[popped] * (index - left - 1))
        stack.append(index)
    while stack:
        popped = stack.pop()
        left = stack[-1] if stack else -1
        best = max(best, heights[popped] * (len(heights) - left - 1))
    return best
