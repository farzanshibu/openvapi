from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    database_url: str = "postgresql+asyncpg://localhost/openvapi"
    redis_url: str = "redis://localhost:6379/0"

    qdrant_url: str = "http://localhost:6333"
    qdrant_api_key: str | None = None

    openai_api_key: str | None = None
    openai_embed_model: str = "text-embedding-3-small"
    google_api_key: str | None = None

    deepgram_api_key: str | None = None
    elevenlabs_api_key: str | None = None

    s3_endpoint: str = "http://localhost:9000"
    s3_region: str = "us-east-1"
    s3_bucket: str = "openvapi"
    s3_access_key: str | None = None
    s3_secret_key: str | None = None

    livekit_url: str = "ws://localhost:7880"
    livekit_api_key: str | None = None
    livekit_api_secret: str | None = None

    jwt_secret: str = "dev-insecure-change-me"
    jwt_access_ttl_seconds: int = 3600
    jwt_refresh_ttl_seconds: int = 1209600

    # Comma-separated browser origins allowed by CORS (the dashboard, by default).
    cors_origins: str = "http://localhost:3000"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    def embedding_api_key(self, provider: str) -> str | None:
        """API key for an embedding provider; bge runs locally and needs none."""
        return {
            "openai": self.openai_api_key,
            "gemini": self.google_api_key,
        }.get(provider)


@lru_cache
def get_settings() -> Settings:
    return Settings()
