"""Cari pengguna dan aktif/nonaktifkan akun (FR-D03)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query

from ..db import fetch_all, fetch_one, transaction
from ..deps import require_admin
from ..errors import not_found, validation_error
from ..schemas import UserActiveUpdate
from ..utils import paginated, parse_pagination

router = APIRouter(prefix="/admin/users", tags=["Admin - Pengguna"])

ROLES = {"BUYER", "SELLER", "ADMIN"}


@router.get("")
def cari_pengguna(
    q: str | None = Query(default=None),
    role: str | None = Query(default=None),
    page: int = Query(default=1),
    limit: int = Query(default=20),
    _admin: dict = Depends(require_admin),
):
    page, limit = parse_pagination(page, limit)
    if role is not None and role not in ROLES:
        raise validation_error("role tidak valid")

    where = "WHERE 1=1"
    params: list = []
    if q:
        where += " AND (u.nama ILIKE %s OR u.nim ILIKE %s OR u.email ILIKE %s)"
        pola = f"%{q.strip()}%"
        params.extend([pola, pola, pola])
    if role:
        where += " AND u.role = %s"
        params.append(role)

    total = fetch_one(f"SELECT COUNT(*) AS n FROM pengguna u {where}", params)["n"]
    rows = fetch_all(
        f"""
        SELECT u.id_mahasiswa, u.nim, u.nama, u.email, u.no_hp, u.role,
               u.is_aktif, u.dibuat_pada,
               pr.nama_prodi, f.nama_fakultas
          FROM pengguna u
          JOIN prodi pr ON pr.id_prodi = u.id_prodi
          JOIN fakultas f ON f.id_fakultas = pr.id_fakultas
          {where}
         ORDER BY u.nama
         LIMIT %s OFFSET %s
        """,
        [*params, limit, (page - 1) * limit],
    )
    return paginated(rows, page, total)


@router.patch("/{id_mahasiswa}/aktif")
def ubah_status_aktif(
    id_mahasiswa: int,
    body: UserActiveUpdate,
    _admin: dict = Depends(require_admin),
):
    with transaction() as conn:
        row = conn.execute(
            """
            UPDATE pengguna SET is_aktif = %s
             WHERE id_mahasiswa = %s
            RETURNING id_mahasiswa, nim, nama, role, is_aktif
            """,
            (body.is_aktif, id_mahasiswa),
        ).fetchone()
        if row is None:
            raise not_found("Pengguna tidak ditemukan")
    return row
