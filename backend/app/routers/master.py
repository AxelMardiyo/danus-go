"""Data master read-only untuk filter dan formulir (FR-A04)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query

from ..db import fetch_all
from ..deps import get_current_user

router = APIRouter(prefix="/master", tags=["Master"])


@router.get("/fakultas")
def list_fakultas():
    return fetch_all("SELECT id_fakultas, nama_fakultas FROM fakultas ORDER BY nama_fakultas")


@router.get("/prodi")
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
         WHERE p.id_fakultas = %s
         ORDER BY p.nama_prodi
        """,
        (id_fakultas,),
    )


@router.get("/spot", dependencies=[Depends(get_current_user)])
def list_spot(id_fakultas: int | None = Query(default=None)):
    base = """
        SELECT s.id_spot, s.nama_spot, s.patokan_lokasi,
               s.id_fakultas, f.nama_fakultas
          FROM spot_lokasi s JOIN fakultas f ON f.id_fakultas = s.id_fakultas
    """
    if id_fakultas is None:
        return fetch_all(base + " ORDER BY f.nama_fakultas, s.nama_spot")
    return fetch_all(
        base + " WHERE s.id_fakultas = %s ORDER BY s.nama_spot", (id_fakultas,)
    )


@router.get("/organisasi", dependencies=[Depends(get_current_user)])
def list_organisasi(id_fakultas: int | None = Query(default=None)):
    base = """
        SELECT o.id_organisasi, o.nama_organisasi, o.nama_proker,
               o.id_fakultas_induk, f.nama_fakultas, o.rekening_tujuan
          FROM organisasi_danus o JOIN fakultas f ON f.id_fakultas = o.id_fakultas_induk
    """
    if id_fakultas is None:
        return fetch_all(base + " ORDER BY o.nama_organisasi")
    return fetch_all(
        base + " WHERE o.id_fakultas_induk = %s ORDER BY o.nama_organisasi", (id_fakultas,)
    )
