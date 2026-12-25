"""Core application configuration using environment variables."""

import os
from functools import lru_cache
from typing import List, Optional

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def normalize_database_url(url: str) -> str:
    """Normalize Render/Heroku postgres URLs for SQLAlchemy + psycopg2."""
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg2://", 1)
    if url.startswith("postgresql://") and not url.startswith("postgresql+"):
        return url.replace("postgresql://", "postgresql+psycopg2://", 1)
    return url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    environment: str = Field(default="development")
    database_url: str = Field(default="sqlite:///./krikbuzz.db")
    redis_url: Optional[str] = Field(default=None)

    jwt_secret_key: str = Field(
        default="dev-only-insecure-secret-change-in-production-min-32-chars"
    )
    jwt_algorithm: str = Field(default="HS256")
    jwt_expire_minutes: int = Field(default=1440)

    gemini_api_key: Optional[str] = Field(default=None)
    gemini_model: str = Field(default="gemini-2.5-flash")

    frontend_url: str = Field(default="http://localhost:3000")

    admin_name: str = Field(default="Match Admin")
    admin_email: Optional[str] = Field(default=None)
    admin_password: Optional[str] = Field(default=None)

    demo_match_id: str = Field(default="demo")
    simulator_interval_seconds: float = Field(default=3.0)
    simulator_overs_per_innings: int = Field(default=20)
    simulator_enabled_in_api: Optional[bool] = Field(default=None)
    local_db_relay_interval_seconds: float = Field(default=1.0)

    chat_rate_limit_max: int = Field(default=5)
    chat_rate_limit_window_seconds: int = Field(default=10)
    chat_max_length: int = Field(default=500)

    @field_validator("database_url", mode="before")
    @classmethod
    def _normalize_db(cls, value: str) -> str:
        return normalize_database_url(str(value).strip())

    @field_validator("redis_url", "gemini_api_key", "admin_email", "admin_password", mode="before")
    @classmethod
    def _empty_to_none(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = str(value).strip()
        return cleaned if cleaned else None

    @field_validator("simulator_enabled_in_api", mode="before")
    @classmethod
    def _empty_bool_to_none(cls, value):
        if value is None:
            return None
        if isinstance(value, str) and not value.strip():
            return None
        return value

    @property
    def should_run_embedded_simulator(self) -> bool:
        """
        Run the simulator inside the FastAPI process ONLY when:
          - SIMULATOR_ENABLED_IN_API is explicitly true, OR
          - In local development when REDIS_URL is not configured (so WebSocket clients
            always receive live balls without needing a separate Redis broker).
        Production, testing, and Redis-backed deployments default to False so the
        standalone simulator worker handles generation cleanly.
        """
        if self.simulator_enabled_in_api is not None:
            return bool(self.simulator_enabled_in_api)
        return self.environment.lower() == "development" and not self.redis_url

    @property
    def cors_origins(self) -> List[str]:
        origins = [o.strip().rstrip("/") for o in self.frontend_url.split(",") if o.strip()]
        if self.environment != "production":
            for local in ("http://localhost:3000", "http://127.0.0.1:3000"):
                if local not in origins:
                    origins.append(local)
        return origins

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith("postgresql")

    def validate_production_secrets(self) -> None:
        if self.is_production:
            if (
                not self.jwt_secret_key
                or "dev-only" in self.jwt_secret_key
                or "change-me" in self.jwt_secret_key
                or len(self.jwt_secret_key) < 24
            ):
                raise RuntimeError(
                    "JWT_SECRET_KEY must be set to a strong random value in production."
                )
            if self.database_url.startswith("sqlite"):
                raise RuntimeError(
                    "DATABASE_URL must point to PostgreSQL in production (SQLite is not allowed)."
                )


@lru_cache()
def get_settings() -> Settings:
    return Settings()


def reset_settings_cache() -> None:
    """Clear settings cache (useful in tests)."""
    get_settings.cache_clear()
