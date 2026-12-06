"""Koneksi PostgreSQL 16 memakai psycopg3 + connection pool.

Semua SQL ditulis mentah (tanpa ORM) sesuai PRD Bagian 11.
Sesi database dikunci ke zona waktu Asia/Jakarta agar nilai TIMESTAMPTZ
dikembalikan dengan offset +07:00 (PRD Bagian 9.1).
"""

from __future__ import annotations

from contextlib import contextmanager
from typing import Any, Iterator, Sequence

from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from .config import settings


def _configure_connection(conn: Any) -> None:
    """Kunci zona waktu tiap koneksi baru tanpa startup option agar kompatibel dengan pooler Supabase."""
    conn.execute("SET TIME ZONE 'Asia/Jakarta'")
    conn.commit()


pool = ConnectionPool(
    conninfo=settings.database_url,
    min_size=settings.db_pool_min,
    max_size=settings.db_pool_max,
    kwargs={
        "row_factory": dict_row,
        "prepare_threshold": None,
        "connect_timeout": 5,
    },
    configure=_configure_connection,
    check=ConnectionPool.check_connection,
    max_idle=5 if settings.is_vercel else 60,
    max_lifetime=60 if settings.is_vercel else 300,
    open=False,
    timeout=10,
)


_pool_open = False


def open_pool() -> None:
    global _pool_open
    if not _pool_open:
        pool.open(wait=not settings.is_vercel, timeout=10)
        _pool_open = True


def close_pool() -> None:
    global _pool_open
    if _pool_open:
        pool.close()
        _pool_open = False


@contextmanager
def db() -> Iterator[Any]:
    """Koneksi dari pool. Commit otomatis bila tidak ada exception."""
    if not _pool_open:
        open_pool()
    with pool.connection() as conn:
        yield conn


@contextmanager
def transaction() -> Iterator[Any]:
    """Blok transaksi eksplisit (BEGIN/COMMIT/ROLLBACK)."""
    if not _pool_open:
        open_pool()
    with pool.connection() as conn:
        with conn.transaction():
            yield conn


def fetch_all(sql: str, params: Sequence[Any] | None = None) -> list[dict]:
    with db() as conn:
        return conn.execute(sql, params).fetchall()


def fetch_one(sql: str, params: Sequence[Any] | None = None) -> dict | None:
    with db() as conn:
        return conn.execute(sql, params).fetchone()


def fetch_scalar(sql: str, params: Sequence[Any] | None = None):
    row = fetch_one(sql, params)
    if row is None:
        return None
    return next(iter(row.values()))


def execute(sql: str, params: Sequence[Any] | None = None) -> int:
    with db() as conn:
        cur = conn.execute(sql, params)
        return cur.rowcount
