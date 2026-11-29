"""Dependency autentikasi, otorisasi peran, dan konteks organisasi seller (BR-13)."""

from __future__ import annotations

from fastapi import Depends, Header

from .db import fetch_one
from .errors import access_denied, unauthorized, validation_error
from .security import decode_access_token


def get_current_user(authorization: str | None = Header(default=None)) -> dict:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise unauthorized("Token hilang atau kedaluwarsa")
    token = authorization.split(" ", 1)[1].strip()
    payload = decode_access_token(token)

    sub = payload.get("sub")
    if not sub:
        raise unauthorized("Token tidak valid")

    user = fetch_one(
        """
        SELECT u.id_mahasiswa, u.nim, u.nama, u.email, u.no_hp, u.id_prodi,
               u.role, u.is_aktif, u.dibuat_pada
          FROM pengguna u
         WHERE u.id_mahasiswa = %s
        """,
        (int(sub),),
    )
    if user is None or not user["is_aktif"]:
        raise unauthorized("Akun tidak aktif atau tidak ditemukan")
    return user


def require_buyer_or_seller(user: dict = Depends(get_current_user)) -> dict:
    if user["role"] not in ("BUYER", "SELLER"):
        raise access_denied("Endpoint ini hanya untuk buyer atau seller")
    return user


def require_buyer(user: dict = Depends(get_current_user)) -> dict:
    if user["role"] != "BUYER":
        raise access_denied("Endpoint ini hanya untuk buyer")
    return user


def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user["role"] != "ADMIN":
        raise access_denied("Endpoint ini hanya untuk admin")
    return user


def seller_context(
    user: dict = Depends(get_current_user),
    x_organisasi_id: str | None = Header(default=None, alias="X-Organisasi-Id"),
) -> dict:
    """Setiap request /seller/* wajib membawa X-Organisasi-Id dan dicek ke tabel seller."""
    if user["role"] != "SELLER":
        raise access_denied("Endpoint ini hanya untuk seller")
    if x_organisasi_id is None:
        raise validation_error("Header X-Organisasi-Id wajib diisi")
    try:
        id_organisasi = int(x_organisasi_id)
    except ValueError:
        raise validation_error("Header X-Organisasi-Id harus berupa angka")

    row = fetch_one(
        """
        SELECT id_seller
          FROM seller
         WHERE id_mahasiswa = %s AND id_organisasi = %s
        """,
        (user["id_mahasiswa"], id_organisasi),
    )
    if row is None:
        raise access_denied("Anda bukan seller pada organisasi ini")

    return {"user": user, "id_organisasi": id_organisasi, "id_seller": row["id_seller"]}
