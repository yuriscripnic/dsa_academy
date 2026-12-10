import json

import httpx
import pytest

from app.config import Settings
from app.services.tutor_providers import (
    DisabledProvider,
    OpenAICompatibleProvider,
    ProviderError,
    build_provider,
)


def sse(*events: str) -> bytes:
    return "".join(f"data: {event}\n\n" for event in events).encode()


async def test_openai_provider_streams_content_and_ignores_reasoning():
    captured: dict[str, object] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured["url"] = str(request.url)
        captured["headers"] = dict(request.headers)
        captured["body"] = request.read().decode()
        return httpx.Response(
            200,
            content=sse(
                '{"choices":[{"delta":{"reasoning_content":"think"}}]}',
                '{"choices":[{"delta":{"content":"hello"}}]}',
                '{"choices":[{"delta":{"content":" world"}}]}',
                "[DONE]",
            ),
            headers={"content-type": "text/event-stream"},
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    provider = OpenAICompatibleProvider(
        base_url="https://llm.test/v1",
        model="test-model",
        api_key="secret",
        extra_headers={"x-extra": "1"},
        client=client,
    )
    chunks = [
        chunk
        async for chunk in provider.stream(
            "sys", [{"role": "user", "content": "hi"}]
        )
    ]
    await client.aclose()

    assert chunks == ["hello", " world"]
    assert captured["url"] == "https://llm.test/v1/chat/completions"
    headers = captured["headers"]
    assert headers["authorization"] == "Bearer secret"
    assert headers["x-extra"] == "1"
    body = json.loads(captured["body"])
    assert body["model"] == "test-model"
    assert body["stream"] is True
    assert body["messages"][0] == {"role": "system", "content": "sys"}


async def test_openai_provider_raises_on_http_error():
    client = httpx.AsyncClient(
        transport=httpx.MockTransport(
            lambda request: httpx.Response(401, text="bad key")
        )
    )
    provider = OpenAICompatibleProvider(
        base_url="https://llm.test/v1", model="m", api_key="k", client=client
    )
    with pytest.raises(ProviderError, match="401"):
        [chunk async for chunk in provider.stream("s", [])]
    await client.aclose()


def test_remote_provider_without_a_key_is_disabled(monkeypatch):
    for name in ("OPENCODE_API_KEY", "OPENAI_API_KEY", "DSA_OPENAI_API_KEY"):
        monkeypatch.delenv(name, raising=False)
    settings = Settings(
        tutor_provider="openai",
        openai_base_url="https://llm.example/v1",
        openai_api_key=None,
    )
    assert isinstance(build_provider(settings), DisabledProvider)


def test_keyless_loopback_provider_is_allowed(monkeypatch):
    for name in ("OPENCODE_API_KEY", "OPENAI_API_KEY", "DSA_OPENAI_API_KEY"):
        monkeypatch.delenv(name, raising=False)
    settings = Settings(
        tutor_provider="openai",
        openai_base_url="http://127.0.0.1:11434/v1",
        openai_api_key=None,
    )
    assert isinstance(build_provider(settings), OpenAICompatibleProvider)


def test_opencode_provider_sends_a_session_header():
    settings = Settings(
        tutor_provider="openai",
        openai_base_url="https://opencode.ai/inference/go/openai/v1",
        openai_api_key="key",
    )
    provider = build_provider(settings)
    assert isinstance(provider, OpenAICompatibleProvider)
    assert provider.extra_headers["x-opencode-session"]


def test_openai_defaults():
    settings = Settings(_env_file=None)
    assert settings.tutor_provider == "openai"
    assert settings.openai_model == "deepseek-v4.1-flash"
    assert settings.openai_base_url == (
        "https://opencode.ai/inference/go/openai/v1"
    )
