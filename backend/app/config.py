from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit

from pydantic_settings import BaseSettings, SettingsConfigDict

LLM_PRIMARY_MODEL = "openai/gpt-oss-120b"
LLM_FALLBACK_MODEL = "openai/gpt-oss-20b"
AI_LIMIT_MINUTE = 5
AI_LIMIT_DAY = 40
AI_TIMEOUT = 8
AI_DEADLINE = 18
SUPABASE_FIELDS = ("SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY")


class ConfigError(Exception):
    def __init__(self, name: str, reason: str):
        self.name, self.reason = name, reason
        super().__init__(f"Invalid {name}: {reason}")


def value_error(value: str) -> str | None:
    if not value or value == "REPLACE_ME":
        return "missing"
    if any(char.isspace() or char in "\"'" for char in value):
        return "contains whitespace or quotes"
    return None


class Settings(BaseSettings):
    SUPABASE_URL: str = ""
    SUPABASE_ANON_KEY: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    GROQ_API_KEY: str = ""
    ENV: str = "production"
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env", extra="ignore"
    )

    @property
    def supabase_host(self) -> str | None:
        if value_error(self.SUPABASE_URL):
            return None
        try:
            url = urlsplit(self.SUPABASE_URL)
            if (url.scheme == "https" and url.hostname and not (url.path or url.query or
                url.fragment or url.username or url.password) and url.port in (None, 443)):
                return url.hostname
        except ValueError:
            pass
        return None

    @property
    def groq_configured(self) -> bool:
        return value_error(self.GROQ_API_KEY) is None

    def errors(self) -> list[ConfigError]:
        errors = []
        for name in SUPABASE_FIELDS:
            reason = value_error(getattr(self, name))
            if not reason and name == "SUPABASE_URL" and not self.supabase_host:
                reason = "expected an HTTPS origin without a trailing slash"
            if reason:
                errors.append(ConfigError(name, reason))
        return errors

    def validate_required(self) -> None:
        if errors := self.errors():
            raise errors[0]


@lru_cache
def get_settings() -> Settings:
    return Settings()
