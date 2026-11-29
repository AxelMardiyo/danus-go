"""Pengajuan menjadi seller oleh buyer (FR-B07, BR-12)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status

from ..db import fetch_all, fetch_one, transaction
from ..deps import require_buyer, require_buyer_or_seller
from ..errors import not_found
from ..schemas import PengajuanCreate

router = APIRouter(prefix="/pengajuan-seller", tags=["Pengajuan Seller"])


@router.post("", status_code=status.HTTP_201_CREATED)
def ajukan_seller(body: PengajuanCreate, user: dict = Depends(require_buyer)):
    with transaction() as conn:
        org = conn.execute(
            "SELECT 1 FROM organisasi_danus WHERE id_organisasi = %s",
            (body.id_organisasi,),
        ).fetchone()
        if org is None:
            raise not_found("Organisasi tidak ditemukan")

        row = conn.execute(
            """
            INSERT INTO pengajuan_seller (id_mahasiswa, id_organisasi, alasan, bukti_url)
            VALUES (%s, %s, %s, %s)
            RETURNING id_pengajuan, id_organisasi, alasan, bukti_url,
                      status, diajukan_pada
            """,
            (user["id_mahasiswa"], body.id_organisasi, body.alasan.strip(), body.bukti_url),
        ).fetchone()
    return row


@router.get("")
def daftar_pengajuan(user: dict = Depends(require_buyer_or_seller)):
    """Buyer memantau pengajuan; SELLER tetap bisa melihat riwayat setelah disetujui (FR-B07)."""
    return fetch_all(
        """
        SELECT ps.id_pengajuan, ps.id_organisasi, o.nama_organisasi,
               ps.alasan, ps.bukti_url, ps.status, ps.diajukan_pada,
               ps.ditinjau_pada, ps.catatan_admin
          FROM pengajuan_seller ps
          JOIN organisasi_danus o ON o.id_organisasi = ps.id_organisasi
         WHERE ps.id_mahasiswa = %s
         ORDER BY ps.diajukan_pada DESC
        """,
        (user["id_mahasiswa"],),
    )
