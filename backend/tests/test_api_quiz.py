async def test_quiz_lists_questions_for_every_pattern(client):
    body = (await client.get("/api/quiz")).json()
    assert len(body) == 12
    assert {question["pattern"] for question in body} == {
        "arrays-hash-maps",
        "two-pointers",
        "sliding-window",
        "binary-search",
        "stack-monotonic",
        "dynamic-programming",
    }
    for question in body:
        assert question["id"]
        assert question["prompt"]
        assert question["explanation"]
        assert sorted(option["kind"] for option in question["options"]) == [
            "brute",
            "interview",
            "wrong",
        ]
