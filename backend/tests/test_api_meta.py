async def test_health_and_config(client):
    assert (await client.get("/api/health")).json() == {
        "status": "ok",
        "version": "0.1.0",
    }
    config = (await client.get("/api/config")).json()
    assert config["tutor_enabled"] is False
    assert config["tutor_model"] == "claude-opus-5-5"


async def test_dashboard_starts_empty(client):
    body = (await client.get("/api/dashboard")).json()
    assert body["profile"]["total_xp"] == 0
    assert len(body["patterns"]) == 2
    assert "continue_problem" in body and "weakest_pattern" in body
