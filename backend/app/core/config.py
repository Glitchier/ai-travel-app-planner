from functools import lru_cache
from typing import Annotated

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/postgres"
    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:3000"]

    # Supabase Auth
    supabase_url: str = ""
    supabase_secret_key: SecretStr | None = None  # admin API (account deletion) only
    supabase_jwt_secret: SecretStr | None = None  # only for projects still on legacy HS256 signing
    jwt_audience: str = "authenticated"

    # AI
    ai_provider: str = "claude"  # "claude" | "gemini"
    anthropic_api_key: SecretStr | None = None
    gemini_api_key: SecretStr | None = None  # free key: aistudio.google.com/apikey
    gemini_model: str = "gemini-3.5-flash-lite"  # 3.8-flash is often overloaded on the free tier
    ai_model: str = "claude-opus-5-5"
    ai_effort_generate: str = "medium"
    ai_effort_chat: str = "low"
    ai_timeout_seconds: float = 180
    generation_stale_minutes: int = 10

    # Shared demo login (scripts/seed_demo.py): visitors can use it but not delete it.
    demo_email: str = ""

    # Limits
    rate_generate_per_hour: int = 10
    rate_chat_per_hour: int = 60

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_origins(cls, v: object) -> object:
        return [o.strip() for o in v.split(",") if o.strip()] if isinstance(v, str) else v

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def ai_configured(self) -> bool:
        key = self.gemini_api_key if self.ai_provider == "gemini" else self.anthropic_api_key
        return bool(key and key.get_secret_value())

    def is_demo(self, email: str | None) -> bool:
        return bool(self.demo_email and email and email.lower() == self.demo_email.lower())


@lru_cache
def get_settings() -> Settings:
    return Settings()
