"""Utilitas bersama: paginasi, serialisasi, dan ekspor CSV."""

from __future__ import annotations

import csv
import io
from datetime import date, datetime, time
from decimal import Decimal
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from uuid import uuid4

from .config import settings
from .errors import validation_error

MAX_LIMIT = 50


def parse_pagination(page: int, limit: int) -> tuple[int, int]:
    if page < 1:
        raise validation_error("page minimal 1")
    if limit < 1:
        raise validation_error("limit minimal 1")
    return page, min(limit, MAX_LIMIT)


def paginated(data: list[dict], page: int, total: int) -> dict:
    return {"data": data, "page": page, "total": total}


def jsonable(value: Any) -> Any:
    """Konversi tipe PostgreSQL ke JSON: Decimal -> float, waktu -> ISO 8601."""
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (datetime, date, time)):
        return value.isoformat()
    if isinstance(value, dict):
        return {k: jsonable(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [jsonable(v) for v in value]
    return value


def rows_jsonable(rows: list[dict]) -> list[dict]:
    return [jsonable(r) for r in rows]


def to_csv(rows: list[dict], columns: list[tuple[str, str]]) -> str:
    """columns: pasangan (kunci_dict, judul_kolom)."""
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow([title for _, title in columns])
    for row in rows:
        writer.writerow([row.get(key) for key, _ in columns])
    return buffer.getvalue()


def detect_image_ext(raw: bytes) -> str | None:
    """Deteksi tipe gambar berdasarkan header byte (JPG/PNG/WebP/GIF)."""
    if raw.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if raw.startswith(b"RIFF") and raw[8:12] == b"WEBP":
        return ".webp"
    if raw.startswith((b"GIF87a", b"GIF89a")):
        return ".gif"
    return None


_EXT_MIME = {
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
}


def _upload_to_supabase(raw: bytes, object_path: str, content_type: str) -> str:
    bucket = settings.supabase_storage_bucket
    upload_url = f"{settings.supabase_url}/storage/v1/object/{bucket}/{object_path}"
    headers = {
        "apikey": settings.supabase_service_key,
        "Content-Type": content_type,
        "x-upsert": "true",
    }
    if settings.supabase_service_key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {settings.supabase_service_key}"
    req = Request(
        upload_url,
        data=raw,
        method="POST",
        headers=headers,
    )
    try:
        with urlopen(req, timeout=20) as resp:
            if resp.status not in (200, 201):
                raise validation_error("Gagal mengunggah gambar ke Supabase Storage")
    except (HTTPError, URLError) as exc:
        raise validation_error(f"Gagal mengunggah gambar ke Supabase Storage: {exc}") from exc
    return f"{settings.supabase_url}/storage/v1/object/public/{bucket}/{object_path}"


def save_uploaded_image(raw: bytes, subfolder: str, upload_dir: str, max_bytes: int) -> str:
    """Validasi byte gambar, simpan ke Supabase Storage (jika dikonfigurasi) atau disk lokal."""
    if not raw:
        raise validation_error("File gambar kosong")
    if len(raw) > max_bytes:
        max_mb = max(1, max_bytes // (1024 * 1024))
        raise validation_error(f"Ukuran gambar maksimal {max_mb} MB")

    ext = detect_image_ext(raw)
    if ext is None:
        raise validation_error("Format gambar harus JPG, PNG, WebP, atau GIF")

    filename = f"{uuid4().hex}{ext}"
    if settings.supabase_url and settings.supabase_service_key:
        return _upload_to_supabase(
            raw,
            f"{subfolder}/{filename}",
            _EXT_MIME.get(ext, "application/octet-stream"),
        )

    target_dir = Path(upload_dir) / subfolder
    target_dir.mkdir(parents=True, exist_ok=True)
    (target_dir / filename).write_bytes(raw)
    return f"/uploads/{subfolder}/{filename}"
