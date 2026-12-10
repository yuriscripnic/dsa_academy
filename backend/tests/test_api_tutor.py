from app.db.models import TutorMessage
from app.db.session import session_factory


class FakeProvider:
    async def stream(self, system, messages):
        yield "hello"
        yield " world"


class FailingProvider:
    async def stream(self, system, messages):
        raise RuntimeError("provider down")
        yield ""


async def test_tutor_disabled_returns_503(client):
    body = (await client.get("/api/config")).json()
    assert body["tutor_enabled"] is False
    response = await client.post(
        "/api/tutor/chat",
        json={"problem_slug": "pair-sum-indices", "message": "why?", "code": "x"},
    )
    assert response.status_code == 503


async def test_chat_streams_persists_and_clears(app, client):
    app.state.tutor_provider = FakeProvider()
    response = await client.post(
        "/api/tutor/chat",
        json={"problem_slug": "pair-sum-indices", "message": "why?", "code": "x"},
    )
    assert response.status_code == 200
    assert '"type": "delta"' in response.text and "hello" in response.text
    async with session_factory(app.state.settings.db_path)() as session:
        rows = (await session.execute(TutorMessage.__table__.select())).all()
    assert len(rows) == 2
    assert (
        await client.delete("/api/tutor/pair-sum-indices/messages")
    ).status_code == 204


async def test_provider_failure_emits_sse_error(app, client):
    app.state.tutor_provider = FailingProvider()
    response = await client.post(
        "/api/tutor/chat",
        json={"problem_slug": "pair-sum-indices", "message": "why?", "code": "x"},
    )
    assert response.status_code == 200
    assert '"type": "error"' in response.text
    assert "provider down" in response.text
