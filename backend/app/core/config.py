from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "TraceMind"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: str = "development"

    # Default to local SQLite when Postgres is not configured; Docker Compose sets PostgreSQL URL.
    DATABASE_URL: str = "sqlite:///./tracemind.db"

    # AI Provider settings
    AI_PROVIDER: str = "gemini"  # "gemini" | "mock"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    AI_TIMEOUT_SECONDS: int = 45
    AI_MAX_RETRIES: int = 2

    # Security & Uploads
    TRACEMIND_API_KEY: str = ""
    MAX_UPLOAD_SIZE_MB: int = 10
    MAX_FILES_PER_INCIDENT: int = 20
    UPLOAD_DIR: str = "./storage/uploads"
    ALLOWED_EXTENSIONS: List[str] = [".log", ".txt", ".jsonl", ".json"]

    # CORS
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def upload_path(self) -> Path:
        p = Path(self.UPLOAD_DIR)
        p.mkdir(parents=True, exist_ok=True)
        return p


@lru_cache
def get_settings() -> Settings:
    return Settings()
