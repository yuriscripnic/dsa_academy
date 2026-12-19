# Balanced Stream

Given `stream`, a string of telemetry payload characters, return `true` when
every opening bracket `(`, `[`, or `{` is closed by the matching `)`, `]`, or
`}` in the correct nested order. Characters other than brackets are ignored.

## Rules

- Only `(`, `)`, `[`, `]`, `{`, and `}` matter; skip every other character.
- Each closing bracket must match the most recent unmatched opening bracket.
- A closing bracket with no unmatched opening bracket returns `false`.
- Any opening bracket still unmatched at the end returns `false`.
- The empty string returns `true`.

## Trace state

Push opening brackets onto a stack. When a closing bracket matches the top,
pop it; when it does not match, reject the stream. Emit `push`, `pop`,
`reject`, and `complete` events whose `state` carries `stack` (bottom first,
top last), `current` (the bracket being examined, or `null`), and `popped` (the
opening bracket just removed, or `null`).

## Examples

With `stream = "()"`, the result is:

```python
True
```

With `stream = "[{()}]"`, the result is:

```python
True
```

The examples above are also the visible test cases.
