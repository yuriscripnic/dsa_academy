"""Tutor provider implementations."""

import ipaddress
import json
import os
import uuid
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any, Protocol, cast
from urllib.parse import urlsplit

import httpx

from app.config import Settings


class TutorProvider(Protocol):
    def stream(
        self, system: str, messages: list[dict[str, str]]
    ) -> AsyncIterator[str]: ...


class ProviderError(Exception):
    """Raised when an LLM endpoint rejects or breaks a request."""


class DisabledProvider:
    async def stream(
        self, system: str, messages: list[dict[str, str]]
    ) -> AsyncIterator[str]:
        if False:
            yield ""
        return


class AnthropicProvider:
    def __init__(
        self, model: str = "claude-opus-5-5", api_key: str | None = None
    ) -> None:
        self.model = model
        self.api_key = api_key

    async def stream(
        self, system: str, messages: list[dict[str, str]]
    ) -> AsyncIterator[str]:
        from anthropic import AsyncAnthropic

        client = (
            AsyncAnthropic(api_key=self.api_key)
            if self.api_key
            else AsyncAnthropic()
        )
        async with client.messages.stream(
            model=self.model,
            max_tokens=2048,
            system=system,
            messages=cast(Any, messages),
            output_config={"effort": "medium"},
        ) as stream:
            async for text in stream.text_stream:
                yield text


def _is_local_base_url(url: str) -> bool:
    host = urlsplit(url).hostname or ""
    if host in {"localhost", "127.0.0.1", "::1"} or host.endswith(".local"):
        return True
    try:
        address = ipaddress.ip_address(host)
    except ValueError:
        return False
    return address.is_private or address.is_loopback


class OpenAICompatibleProvider:
    def __init__(
        self,
        *,
        base_url: str,
        model: str,
        api_key: str | None = None,
        extra_headers: dict[str, str] | None = None,
        max_tokens: int = 2500,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.model = model
        self.api_key = api_key
        self.extra_headers = dict(extra_headers or {})
        self.max_tokens = max_tokens
        self._client = client

    async def stream(
        self, system: str, messages: list[dict[str, str]]
    ) -> AsyncIterator[str]:
        payload = {
            "model": self.model,
            "messages": [{"role": "system", "content": system}, *messages],
            "stream": True,
            "max_tokens": self.max_tokens,
        }
        headers = {"Content-Type": "application/json", **self.extra_headers}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        client = self._client or httpx.AsyncClient(
            timeout=httpx.Timeout(10.0, read=180.0)
        )
        try:
            async with client.stream(
                "POST",
                f"{self.base_url}/chat/completions",
                json=payload,
                headers=headers,
            ) as response:
                if response.status_code >= 400:
                    raw = await response.aread()
                    body = raw.decode("utf-8", "replace")[:300]
                    raise ProviderError(
                        f"provider returned {response.status_code}: {body}"
                    )
                async for line in response.aiter_lines():
                    if not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        break
                    try:
                        event = json.loads(data)
                    except json.JSONDecodeError:
                        continue
                    choices = event.get("choices") or []
                    if not choices:
                        continue
                    text = (choices[0].get("delta") or {}).get("content")
                    if text:
                        yield text
        finally:
            if self._client is None:
                await client.aclose()


_OPENCODE_SESSION_ID = str(uuid.uuid4())


def _provider_headers(
    base_url: str, extra: dict[str, str]
) -> dict[str, str]:
    headers = dict(extra)
    if (
        (urlsplit(base_url).hostname or "") == "opencode.ai"
        and "x-opencode-session" not in headers
    ):
        headers["x-opencode-session"] = _OPENCODE_SESSION_ID
    return headers


def has_anthropic_credentials(settings: Settings | None = None) -> bool:
    if settings is not None and settings.anthropic_api_key is not None:
        return True
    if os.environ.get("ANTHROPIC_API_KEY") or os.environ.get(
        "ANTHROPIC_AUTH_TOKEN"
    ):
        return True
    return (Path.home() / ".config" / "anthropic").exists()


def has_openai_configuration(settings: Settings) -> bool:
    if settings.tutor_provider != "openai":
        return False
    if not settings.openai_base_url or not settings.openai_model:
        return False
    return settings.openai_api_key is not None or _is_local_base_url(
        settings.openai_base_url
    )


def build_provider(settings: Settings) -> TutorProvider:
    if settings.tutor_provider == "openai" and has_openai_configuration(
        settings
    ):
        key = (
            settings.openai_api_key.get_secret_value()
            if settings.openai_api_key is not None
            else None
        )
        return OpenAICompatibleProvider(
            base_url=settings.openai_base_url,
            model=settings.openai_model,
            api_key=key,
            extra_headers=_provider_headers(
                settings.openai_base_url, settings.openai_extra_headers
            ),
        )
    key = (
        settings.anthropic_api_key.get_secret_value()
        if settings.anthropic_api_key is not None
        else None
    )
    if settings.tutor_provider == "anthropic" and (
        key is not None or has_anthropic_credentials(settings)
    ):
        return AnthropicProvider(settings.tutor_model, api_key=key)
    return DisabledProvider()
