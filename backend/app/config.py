"""Konfigurasi backend DanusGo (dibaca dari environment / .env)."""

from __future__ import annotations

import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "y", "on"}


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        return int(raw)
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    database_url: str
    jwt_secret: str
    jwt_algorithm: str
    jwt_expire_minutes: int
    api_prefix: str
    db_pool_min: int
    db_pool_max: int
    scheduler_enabled: bool
    scheduler_interval: int
    app_name: str
    upload_dir: str
    max_upload_bytes: int
    cors_origins: tuple[str, ...]
    supabase_url: str
    supabase_service_key: str
    supabase_storage_bucket: str
    cron_secret: str
    is_vercel: bool


def _env_list(name: str, default: tuple[str, ...]) -> tuple[str, ...]:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    items = tuple(part.strip() for part in raw.split(",") if part.strip())
    return items or default


_IS_VERCEL = _env_bool("VERCEL", False)

settings = Settings(
    database_url=os.getenv(
        "DATABASE_URL",
        "postgresql://danusgo:danusgo_dev@localhost:5432/danusgo",
    ),
    jwt_secret=os.getenv("JWT_SECRET", "ganti-di-env"),
    jwt_algorithm=os.getenv("JWT_ALGORITHM", "HS256"),
    jwt_expire_minutes=_env_int("JWT_EXPIRE_MINUTES", 720),
    api_prefix=os.getenv("API_PREFIX", "/api/v1"),
    db_pool_min=_env_int("DB_POOL_MIN", 0 if _IS_VERCEL else 1),
    db_pool_max=_env_int("DB_POOL_MAX", 2 if _IS_VERCEL else 10),
    scheduler_enabled=_env_bool("SCHEDULER_ENABLED", not _IS_VERCEL),
    scheduler_interval=_env_int("SCHEDULER_INTERVAL", 60),
    app_name=os.getenv("APP_NAME", "DanusGo API"),
    upload_dir=os.getenv("UPLOAD_DIR", os.path.abspath("uploads")),
    max_upload_bytes=_env_int("MAX_UPLOAD_BYTES", 5 * 1024 * 1024),
    cors_origins=_env_list("CORS_ORIGINS", ("*",)),
    supabase_url=os.getenv("SUPABASE_URL", "").strip().rstrip("/"),
    supabase_service_key=os.getenv("SUPABASE_SERVICE_KEY", "").strip(),
    supabase_storage_bucket=os.getenv("SUPABASE_STORAGE_BUCKET", "danusgo-uploads").strip() or "danusgo-uploads",
    cron_secret=os.getenv("CRON_SECRET", "").strip(),
    is_vercel=_IS_VERCEL,
)
