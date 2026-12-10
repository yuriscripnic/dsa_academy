class FakeProvider:
    async def stream(self, system, messages):
        if "interview report" in system.lower():
            yield "Verdict: Solid\n\n## What went well\nClear approach."
        else:
            yield "What is your approach?"


async def create_session(client, difficulty="senior"):
    response = await client.post(
        "/api/interview/sessions", json={"difficulty": difficulty}
    )
    assert response.status_code == 200
    return response.json()


async def test_create_session_hides_pattern_details(client):
    body = await create_session(client)
    assert body["status"] == "active"
    assert body["messages"][0]["role"] == "assistant"
    assert "pattern" not in body["problem"]
    assert "tags" not in body["problem"]
    assert "reference_code" not in body["problem"]
    assert "time_complexity" not in body["problem"]


async def test_list_and_detail(client):
    created = await create_session(client)
    listed = (await client.get("/api/interview/sessions")).json()
    assert any(item["id"] == created["id"] for item in listed)
    detail = (
        await client.get(f"/api/interview/sessions/{created['id']}")
    ).json()
    assert detail["problem"]["slug"] == created["problem"]["slug"]


async def test_chat_streams_and_persists(app, client):
    created = await create_session(client)
    app.state.tutor_provider = FakeProvider()
    response = await client.post(
        f"/api/interview/sessions/{created['id']}/chat",
        json={"message": "My approach is a hash map.", "code": "x"},
    )
    assert response.status_code == 200
    assert "What is your approach?" in response.text
    detail = (
        await client.get(f"/api/interview/sessions/{created['id']}")
    ).json()
    assert [message["role"] for message in detail["messages"]] == [
        "assistant",
        "user",
        "assistant",
    ]


async def test_finish_persists_and_replays_the_report(client):
    created = await create_session(client)
    response = await client.post(
        f"/api/interview/sessions/{created['id']}/finish",
        json={"code": "x"},
    )
    assert "Verdict:" in response.text
    detail = (
        await client.get(f"/api/interview/sessions/{created['id']}")
    ).json()
    assert detail["status"] == "finished"
    assert detail["report"] and detail["verdict"] in {"solid", "needs_work"}
    replay = await client.post(
        f"/api/interview/sessions/{created['id']}/finish",
        json={"code": "x"},
    )
    assert "Verdict:" in replay.text


async def test_chat_after_finish_conflicts(client):
    created = await create_session(client)
    await client.post(
        f"/api/interview/sessions/{created['id']}/finish",
        json={"code": "x"},
    )
    response = await client.post(
        f"/api/interview/sessions/{created['id']}/chat",
        json={"message": "again", "code": "x"},
    )
    assert response.status_code == 409


async def test_unknown_session_is_404(client):
    assert (
        await client.get("/api/interview/sessions/999")
    ).status_code == 404
