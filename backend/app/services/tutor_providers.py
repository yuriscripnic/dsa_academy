"""Tutor provider implementations."""

import os
from collections.abc import AsyncIterator
from pathlib import Path
from typing import Any, Protocol, cast

from app.config import Settings


class TutorProvider(Protocol):
    def stream(
        self, system: str, messages: list[dict[str, str]]
    ) -> AsyncIterator[str]: ...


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


def has_anthropic_credentials(settings: Settings | None = None) -> bool:
    if settings is not None and settings.anthropic_api_key is not None:
        return True
    if os.environ.get("ANTHROPIC_API_KEY") or os.environ.get(
        "ANTHROPIC_AUTH_TOKEN"
    ):
        return True
    return (Path.home() / ".config" / "anthropic").exists()


def build_provider(settings: Settings) -> TutorProvider:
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
