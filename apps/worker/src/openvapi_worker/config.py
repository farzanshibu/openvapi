from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    livekit_url: str = "ws://localhost:7880"
    livekit_api_key: str | None = None
    livekit_api_secret: str | None = None

    openai_api_key: str | None = None
    google_api_key: str | None = None
    deepgram_api_key: str | None = None
    elevenlabs_api_key: str | None = None
    cartesia_api_key: str | None = None

    qdrant_url: str | None = None
    qdrant_api_key: str | None = None

    database_url: str | None = None

    # Object storage for call recordings (local MinIO in dev). Worker reaches it directly
    # (localhost) and uploads the mixed call audio on shutdown.
    s3_endpoint: str = "http://localhost:19000"
    s3_region: str = "us-east-1"
    s3_bucket: str = "openvapi"
    s3_access_key: str | None = None
    s3_secret_key: str | None = None

    def embedding_api_key(self, provider: str) -> str | None:
        """API key for an embedding provider; bge runs locally and needs none."""
        return {
            "openai": self.openai_api_key,
            "gemini": self.google_api_key,
        }.get(provider)


@lru_cache
def get_settings() -> Settings:
    return Settings()
