"""Tinjau pengajuan seller oleh admin (FR-D01, BR-12)."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query

from ..db import fetch_all, fetch_one, transaction
from ..deps import require_admin
from ..errors import not_found, status_invalid, validation_error
from ..schemas import PengajuanReject
from ..utils import paginated, parse_pagination

router = APIRouter(prefix="/admin/pengajuan-seller", tags=["Admin - Pengajuan Seller"])

STATUS = {"PENDING", "APPROVED", "REJECTED", "ALL"}


@router.get("")
def antrean_pengajuan(
    status: str = Query(default="PENDING"),
    page: int = Query(default=1),
    limit: int = Query(default=20),
    q: str = Query(default=""),
    dari: date | None = Query(default=None),
    sampai: date | None = Query(default=None),
    _admin: dict = Depends(require_admin),
):
    page, limit = parse_pagination(page, limit)
    if status not in STATUS:
        raise validation_error("status tidak valid")
    if dari is not None and sampai is not None and dari > sampai:
        raise validation_error("dari tidak boleh setelah sampai")

    clauses = ["1=1"]
    params: list = []
    if dari is not None:
        clauses.append("ps.diajukan_pada >= (%s::date::timestamp AT TIME ZONE 'Asia/Jakarta')")
        params.append(dari)
    if sampai is not None:
        clauses.append("ps.diajukan_pada < ((%s::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')")
        params.append(sampai)
    if status != "ALL":
        clauses.append("ps.status = %s")
        params.append(status)
    if q.strip():
        like = f"%{q.strip()}%"
        clauses.append(
            "(u.nama ILIKE %s OR u.nim ILIKE %s OR pr.nama_prodi ILIKE %s OR o.nama_organisasi ILIKE %s)"
        )
        params.extend([like, like, like, like])

    where_sql = " AND ".join(clauses)

    total = fetch_one(
        f"""
        SELECT COUNT(*) AS n
          FROM pengajuan_seller ps
          JOIN pengguna u ON u.id_mahasiswa = ps.id_mahasiswa
          JOIN prodi pr ON pr.id_prodi = u.id_prodi
          JOIN organisasi_danus o ON o.id_organisasi = ps.id_organisasi
         WHERE {where_sql}
        """,
        tuple(params),
    )["n"]
    rows = fetch_all(
        f"""
        SELECT ps.id_pengajuan, ps.id_mahasiswa, u.nim, u.nama, u.email,
               pr.nama_prodi, f.nama_fakultas,
               ps.id_organisasi, o.nama_organisasi,
               ps.alasan, ps.bukti_url, ps.status, ps.diajukan_pada,
               ps.ditinjau_pada, ps.catatan_admin
          FROM pengajuan_seller ps
          JOIN pengguna u ON u.id_mahasiswa = ps.id_mahasiswa
          JOIN prodi pr ON pr.id_prodi = u.id_prodi
          JOIN fakultas f ON f.id_fakultas = pr.id_fakultas
          JOIN organisasi_danus o ON o.id_organisasi = ps.id_organisasi
         WHERE {where_sql}
         ORDER BY ps.diajukan_pada ASC
         LIMIT %s OFFSET %s
        """,
        (*params, limit, (page - 1) * limit),
    )
    return paginated(rows, page, total)


@router.post("/{id_pengajuan}/setujui")
def setujui_pengajuan(id_pengajuan: int, admin: dict = Depends(require_admin)):
    with transaction() as conn:
        pengajuan = conn.execute(
            """
            SELECT id_pengajuan, id_mahasiswa, id_organisasi, status
              FROM pengajuan_seller
             WHERE id_pengajuan = %s
             FOR UPDATE
            """,
            (id_pengajuan,),
        ).fetchone()
        if pengajuan is None:
            raise not_found("Pengajuan tidak ditemukan")
        if pengajuan["status"] != "PENDING":
            raise status_invalid("Pengajuan sudah ditinjau")

        hasil = conn.execute(
            """
            UPDATE pengajuan_seller
               SET status = 'APPROVED',
                   id_admin_peninjau = %s,
                   ditinjau_pada = now()
             WHERE id_pengajuan = %s
            RETURNING id_pengajuan, status, ditinjau_pada
            """,
            (admin["id_mahasiswa"], id_pengajuan),
        ).fetchone()

        conn.execute(
            """
            INSERT INTO seller (id_mahasiswa, id_organisasi)
            VALUES (%s, %s)
            ON CONFLICT (id_mahasiswa, id_organisasi) DO NOTHING
            """,
            (pengajuan["id_mahasiswa"], pengajuan["id_organisasi"]),
        )
        conn.execute(
            "UPDATE pengguna SET role = 'SELLER' WHERE id_mahasiswa = %s AND role = 'BUYER'",
            (pengajuan["id_mahasiswa"],),
        )

    return hasil


@router.post("/{id_pengajuan}/tolak")
def tolak_pengajuan(
    id_pengajuan: int,
    body: PengajuanReject,
    admin: dict = Depends(require_admin),
):
    catatan = body.catatan_admin.strip()
    if not catatan:
        raise validation_error("catatan_admin wajib diisi saat menolak")

    with transaction() as conn:
        pengajuan = conn.execute(
            "SELECT id_pengajuan, status FROM pengajuan_seller WHERE id_pengajuan = %s FOR UPDATE",
            (id_pengajuan,),
        ).fetchone()
        if pengajuan is None:
            raise not_found("Pengajuan tidak ditemukan")
        if pengajuan["status"] != "PENDING":
            raise status_invalid("Pengajuan sudah ditinjau")

        hasil = conn.execute(
            """
            UPDATE pengajuan_seller
               SET status = 'REJECTED',
                   id_admin_peninjau = %s,
                   ditinjau_pada = now(),
                   catatan_admin = %s
             WHERE id_pengajuan = %s
            RETURNING id_pengajuan, status, ditinjau_pada, catatan_admin
            """,
            (admin["id_mahasiswa"], catatan, id_pengajuan),
        ).fetchone()
    return hasil
