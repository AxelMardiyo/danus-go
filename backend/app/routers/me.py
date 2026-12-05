"""Profil pengguna (FR-A03)."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from ..db import fetch_all, fetch_one, transaction
from ..deps import get_current_user
from ..errors import validation_error
from ..schemas import MeUpdate
from ..security import hash_password

router = APIRouter(tags=["Profil"])


@router.get("/me")
def get_me(user: dict = Depends(get_current_user)):
    organisasi = fetch_all(
        """
        SELECT o.id_organisasi, o.nama_organisasi, o.nama_proker,
               o.rekening_tujuan, o.qris_url, f.nama_fakultas
          FROM seller s
          JOIN organisasi_danus o ON o.id_organisasi = s.id_organisasi
          JOIN fakultas f ON f.id_fakultas = o.id_fakultas_induk
         WHERE s.id_mahasiswa = %s
         ORDER BY o.nama_organisasi
        """,
        (user["id_mahasiswa"],),
    )
    prodi = fetch_one(
        """
        SELECT pr.id_prodi, pr.nama_prodi, f.id_fakultas, f.nama_fakultas
          FROM prodi pr JOIN fakultas f ON f.id_fakultas = pr.id_fakultas
         WHERE pr.id_prodi = %s
        """,
        (user["id_prodi"],),
    )
    return {**user, "prodi": prodi, "organisasi": organisasi}


@router.patch("/me")
def update_me(body: MeUpdate, user: dict = Depends(get_current_user)):
    fields: list[str] = []
    params: list = []
    if body.nama is not None:
        fields.append("nama = %s")
        params.append(body.nama.strip())
    if body.no_hp is not None:
        fields.append("no_hp = %s")
        params.append(body.no_hp.strip())
    if body.password is not None:
        fields.append("password_hash = %s")
        params.append(hash_password(body.password))

    if not fields:
        raise validation_error("Tidak ada field yang diubah")

    params.append(user["id_mahasiswa"])
    with transaction() as conn:
        updated = conn.execute(
            f"""
            UPDATE pengguna SET {', '.join(fields)}
             WHERE id_mahasiswa = %s
            RETURNING id_mahasiswa, nim, nama, email, no_hp, role, is_aktif
            """,
            params,
        ).fetchone()
    return updated
