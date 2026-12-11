import pytest

from app.config import Settings, resolve_timezone


def test_env_file_loads_anthropic_key(tmp_path, monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("ANTHROPIC_AUTH_TOKEN", raising=False)
    env = tmp_path / ".env"
    env.write_text("ANTHROPIC_API_KEY=test-key\n")
    settings = Settings(_env_file=env)
    assert settings.anthropic_api_key is not None
    assert settings.anthropic_api_key.get_secret_value() == "test-key"


def test_invalid_timezone_raises():
    with pytest.raises(ValueError):
        resolve_timezone("Not/AZone")


def test_default_timezone_is_resolved():
    assert Settings().tz is not None


def test_openai_key_alias(monkeypatch):
    monkeypatch.setenv("OPENCODE_API_KEY", "alias-key")
    monkeypatch.delenv("DSA_OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    settings = Settings(_env_file=None)
    assert settings.openai_api_key is not None
    assert settings.openai_api_key.get_secret_value() == "alias-key"
