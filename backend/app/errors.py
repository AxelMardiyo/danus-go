"""Objek error dan pemetaan error PostgreSQL ke kode PRD Bagian 9.3."""

from __future__ import annotations

import logging

import psycopg
from fastapi import HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

log = logging.getLogger("danusgo")

# Kode error yang didefinisikan PRD Bagian 9.3
ERROR_CODES = {
    "VALIDASI_GAGAL": 400,
    "TIDAK_TERAUTENTIKASI": 401,
    "AKSES_DITOLAK": 403,
    "TIDAK_DITEMUKAN": 404,
    "STOK_HABIS": 409,
    "SESI_TIDAK_BUKA": 409,
    "STATUS_TIDAK_VALID": 409,
    "SESI_BENTROK": 409,
    "PENGAJUAN_GANDA": 409,
    "KODE_SALAH": 422,
}


class AppError(Exception):
    def __init__(self, status_code: int, code: str, message: str):
        self.status_code = status_code
        self.code = code
        self.message = message
        super().__init__(message)


def validation_error(message: str) -> AppError:
    return AppError(400, "VALIDASI_GAGAL", message)


def not_found(message: str = "Data tidak ditemukan") -> AppError:
    return AppError(404, "TIDAK_DITEMUKAN", message)


def access_denied(message: str = "Akses ditolak") -> AppError:
    return AppError(403, "AKSES_DITOLAK", message)


def unauthorized(message: str = "Token hilang atau kedaluwarsa") -> AppError:
    return AppError(401, "TIDAK_TERAUTENTIKASI", message)


def status_invalid(message: str = "Transisi status tidak diizinkan") -> AppError:
    return AppError(409, "STATUS_TIDAK_VALID", message)


def map_db_error(exc: Exception) -> AppError:
    """Terjemahkan error PostgreSQL menjadi AppError sesuai PRD 9.3."""
    if isinstance(exc, AppError):
        return exc
    if not isinstance(exc, psycopg.Error):
        return AppError(500, "KESALAHAN_INTERNAL", "Terjadi kesalahan pada server")

    sqlstate = getattr(exc, "sqlstate", None)
    diag = getattr(exc, "diag", None)
    constraint = getattr(diag, "constraint_name", None) if diag else None
    primary = getattr(diag, "message_primary", None) if diag else None
    detail = primary or str(exc).strip()

    if sqlstate == "23P01":  # exclusion_violation: jadwal sesi bentrok (BR-07)
        return AppError(409, "SESI_BENTROK", "Jadwal sesi bentrok di spot yang sama")
    if sqlstate == "23505":  # unique_violation
        if constraint == "uq_pengajuan_pending":
            return AppError(
                409,
                "PENGAJUAN_GANDA",
                "Sudah ada pengajuan PENDING untuk organisasi ini",
            )
        return AppError(400, "VALIDASI_GAGAL", detail or "Data sudah ada")
    if sqlstate in {"23514", "23503", "23502", "22023", "22P02", "22007", "22008"}:
        return AppError(400, "VALIDASI_GAGAL", detail or "Data tidak valid")
    if sqlstate == "P0001":  # RAISE EXCEPTION dari trigger/fungsi
        return AppError(400, "VALIDASI_GAGAL", detail or "Operasi ditolak database")

    log.exception("Kesalahan database tak terduga", exc_info=exc)
    return AppError(500, "KESALAHAN_INTERNAL", "Terjadi kesalahan pada server")


def _payload(code: str, message: str) -> dict:
    return {"error": {"code": code, "message": message}}


async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content=_payload(exc.code, exc.message))


async def http_error_handler(request: Request, exc: HTTPException) -> JSONResponse:
    code = "VALIDASI_GAGAL"
    if exc.status_code == 401:
        code = "TIDAK_TERAUTENTIKASI"
    elif exc.status_code == 403:
        code = "AKSES_DITOLAK"
    elif exc.status_code == 404:
        code = "TIDAK_DITEMUKAN"
    elif exc.status_code == 409:
        code = "STATUS_TIDAK_VALID"
    message = exc.detail if isinstance(exc.detail, str) else "Permintaan ditolak"
    return JSONResponse(status_code=exc.status_code, content=_payload(code, message))


async def validation_error_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    errors = exc.errors()
    if errors:
        first = errors[0]
        loc = ".".join(str(p) for p in first.get("loc", []) if p != "body")
        message = f"{loc}: {first.get('msg', 'tidak valid')}" if loc else first.get(
            "msg", "Body atau parameter tidak valid"
        )
    else:
        message = "Body atau parameter tidak valid"
    return JSONResponse(
        status_code=400,
        content=_payload("VALIDASI_GAGAL", message),
    )


async def db_error_handler(request: Request, exc: psycopg.Error) -> JSONResponse:
    err = map_db_error(exc)
    return JSONResponse(status_code=err.status_code, content=_payload(err.code, err.message))


async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
    log.exception("Unhandled error", exc_info=exc)
    return JSONResponse(
        status_code=500,
        content=_payload("KESALAHAN_INTERNAL", "Terjadi kesalahan pada server"),
    )
