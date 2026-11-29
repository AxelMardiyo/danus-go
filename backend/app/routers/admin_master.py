"""Kelola data master oleh admin (FR-D02)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status

from ..db import fetch_all, fetch_one, transaction
from ..deps import require_admin
from ..errors import not_found, validation_error
from ..schemas import (
    FakultasCreate,
    FakultasUpdate,
    OrganisasiCreate,
    OrganisasiUpdate,
    ProdiCreate,
    ProdiUpdate,
    SpotCreate,
    SpotUpdate,
)

router = APIRouter(prefix="/admin", tags=["Admin - Master"])
admin_only = Depends(require_admin)


# --- Fakultas -------------------------------------------------------------
@router.get("/fakultas", dependencies=[admin_only])
def list_fakultas():
    return fetch_all("SELECT id_fakultas, nama_fakultas FROM fakultas ORDER BY nama_fakultas")


@router.post("/fakultas", status_code=status.HTTP_201_CREATED, dependencies=[admin_only])
def tambah_fakultas(body: FakultasCreate):
    with transaction() as conn:
        row = conn.execute(
            "INSERT INTO fakultas (nama_fakultas) VALUES (%s) RETURNING id_fakultas, nama_fakultas",
            (body.nama_fakultas.strip(),),
        ).fetchone()
    return row


@router.patch("/fakultas/{id_fakultas}", dependencies=[admin_only])
def ubah_fakultas(id_fakultas: int, body: FakultasUpdate):
    with transaction() as conn:
        row = conn.execute(
            "UPDATE fakultas SET nama_fakultas = %s WHERE id_fakultas = %s "
            "RETURNING id_fakultas, nama_fakultas",
            (body.nama_fakultas.strip(), id_fakultas),
        ).fetchone()
        if row is None:
            raise not_found("Fakultas tidak ditemukan")
    return row


# --- Prodi ----------------------------------------------------------------
@router.get("/prodi", dependencies=[admin_only])
def list_prodi(id_fakultas: int | None = Query(default=None)):
    if id_fakultas is None:
        return fetch_all(
            """
            SELECT p.id_prodi, p.nama_prodi, p.id_fakultas, f.nama_fakultas
              FROM prodi p JOIN fakultas f ON f.id_fakultas = p.id_fakultas
             ORDER BY f.nama_fakultas, p.nama_prodi
            """
        )
    return fetch_all(
        """
        SELECT p.id_prodi, p.nama_prodi, p.id_fakultas, f.nama_fakultas
          FROM prodi p JOIN fakultas f ON f.id_fakultas = p.id_fakultas
         WHERE p.id_fakultas = %s ORDER BY p.nama_prodi
        """,
        (id_fakultas,),
    )


@router.post("/prodi", status_code=status.HTTP_201_CREATED, dependencies=[admin_only])
def tambah_prodi(body: ProdiCreate):
    with transaction() as conn:
        row = conn.execute(
            """
            INSERT INTO prodi (id_fakultas, nama_prodi) VALUES (%s, %s)
            RETURNING id_prodi, id_fakultas, nama_prodi
            """,
            (body.id_fakultas, body.nama_prodi.strip()),
        ).fetchone()
    return row


@router.patch("/prodi/{id_prodi}", dependencies=[admin_only])
def ubah_prodi(id_prodi: int, body: ProdiUpdate):
    fields: list[str] = []
    params: list = []
    if body.id_fakultas is not None:
        fields.append("id_fakultas = %s")
        params.append(body.id_fakultas)
    if body.nama_prodi is not None:
        fields.append("nama_prodi = %s")
        params.append(body.nama_prodi.strip())
    if not fields:
        raise validation_error("Tidak ada field yang diubah")

    params.append(id_prodi)
    with transaction() as conn:
        row = conn.execute(
            f"UPDATE prodi SET {', '.join(fields)} WHERE id_prodi = %s "
            "RETURNING id_prodi, id_fakultas, nama_prodi",
            params,
        ).fetchone()
        if row is None:
            raise not_found("Prodi tidak ditemukan")
    return row


# --- Organisasi -----------------------------------------------------------
@router.get("/organisasi", dependencies=[admin_only])
def list_organisasi():
    return fetch_all(
        """
        SELECT o.id_organisasi, o.nama_organisasi, o.nama_proker,
               o.id_fakultas_induk, f.nama_fakultas, o.rekening_tujuan
          FROM organisasi_danus o JOIN fakultas f ON f.id_fakultas = o.id_fakultas_induk
         ORDER BY o.nama_organisasi
        """
    )


@router.post("/organisasi", status_code=status.HTTP_201_CREATED, dependencies=[admin_only])
def tambah_organisasi(body: OrganisasiCreate):
    with transaction() as conn:
        row = conn.execute(
            """
            INSERT INTO organisasi_danus
                (nama_organisasi, nama_proker, id_fakultas_induk, rekening_tujuan)
            VALUES (%s, %s, %s, %s)
            RETURNING id_organisasi, nama_organisasi, nama_proker,
                      id_fakultas_induk, rekening_tujuan
            """,
            (
                body.nama_organisasi.strip(),
                body.nama_proker.strip(),
                body.id_fakultas_induk,
                body.rekening_tujuan.strip(),
            ),
        ).fetchone()
    return row


@router.patch("/organisasi/{id_organisasi}", dependencies=[admin_only])
def ubah_organisasi(id_organisasi: int, body: OrganisasiUpdate):
    fields: list[str] = []
    params: list = []
    if body.nama_organisasi is not None:
        fields.append("nama_organisasi = %s")
        params.append(body.nama_organisasi.strip())
    if body.nama_proker is not None:
        fields.append("nama_proker = %s")
        params.append(body.nama_proker.strip())
    if body.id_fakultas_induk is not None:
        fields.append("id_fakultas_induk = %s")
        params.append(body.id_fakultas_induk)
    if body.rekening_tujuan is not None:
        fields.append("rekening_tujuan = %s")
        params.append(body.rekening_tujuan.strip())
    if not fields:
        raise validation_error("Tidak ada field yang diubah")

    params.append(id_organisasi)
    with transaction() as conn:
        row = conn.execute(
            f"UPDATE organisasi_danus SET {', '.join(fields)} WHERE id_organisasi = %s "
            "RETURNING id_organisasi, nama_organisasi, nama_proker, "
            "id_fakultas_induk, rekening_tujuan",
            params,
        ).fetchone()
        if row is None:
            raise not_found("Organisasi tidak ditemukan")
    return row


# --- Spot -----------------------------------------------------------------
@router.get("/spot", dependencies=[admin_only])
def list_spot():
    return fetch_all(
        """
        SELECT s.id_spot, s.nama_spot, s.patokan_lokasi,
               s.id_fakultas, f.nama_fakultas
          FROM spot_lokasi s JOIN fakultas f ON f.id_fakultas = s.id_fakultas
         ORDER BY f.nama_fakultas, s.nama_spot
        """
    )


@router.post("/spot", status_code=status.HTTP_201_CREATED, dependencies=[admin_only])
def tambah_spot(body: SpotCreate):
    with transaction() as conn:
        row = conn.execute(
            """
            INSERT INTO spot_lokasi (id_fakultas, nama_spot, patokan_lokasi)
            VALUES (%s, %s, %s)
            RETURNING id_spot, id_fakultas, nama_spot, patokan_lokasi
            """,
            (body.id_fakultas, body.nama_spot.strip(), body.patokan_lokasi),
        ).fetchone()
    return row


@router.patch("/spot/{id_spot}", dependencies=[admin_only])
def ubah_spot(id_spot: int, body: SpotUpdate):
    fields: list[str] = []
    params: list = []
    if body.id_fakultas is not None:
        fields.append("id_fakultas = %s")
        params.append(body.id_fakultas)
    if body.nama_spot is not None:
        fields.append("nama_spot = %s")
        params.append(body.nama_spot.strip())
    if body.patokan_lokasi is not None:
        fields.append("patokan_lokasi = %s")
        params.append(body.patokan_lokasi)
    if not fields:
        raise validation_error("Tidak ada field yang diubah")

    params.append(id_spot)
    with transaction() as conn:
        row = conn.execute(
            f"UPDATE spot_lokasi SET {', '.join(fields)} WHERE id_spot = %s "
            "RETURNING id_spot, id_fakultas, nama_spot, patokan_lokasi",
            params,
        ).fetchone()
        if row is None:
            raise not_found("Spot tidak ditemukan")
    return row
