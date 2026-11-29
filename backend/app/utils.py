"""Utilitas bersama: paginasi, serialisasi, dan ekspor CSV."""

from __future__ import annotations

import csv
import io
from datetime import date, datetime, time
from decimal import Decimal
from typing import Any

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
