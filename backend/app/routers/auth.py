"""Registrasi dan login (FR-A01, FR-A02)."""

from __future__ import annotations

from fastapi import APIRouter, status

from ..db import fetch_one, transaction
from ..errors import unauthorized, validation_error
from ..schemas import LoginRequest, RegisterRequest
from ..security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["Autentikasi"])


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(body: RegisterRequest):
    """Akun baru selalu BUYER (PRD Bagian 3)."""
    prodi = fetch_one("SELECT id_prodi FROM prodi WHERE id_prodi = %s", (body.id_prodi,))
    if prodi is None:
        raise validation_error("id_prodi tidak ditemukan")

    with transaction() as conn:
        user = conn.execute(
            """
            INSERT INTO pengguna (nim, nama, email, no_hp, id_prodi, password_hash, role)
            VALUES (%s, %s, %s, %s, %s, %s, 'BUYER')
            RETURNING id_mahasiswa, nim, nama, email, role
            """,
            (
                body.nim.strip(),
                body.nama.strip(),
                body.email.strip().lower(),
                body.no_hp.strip(),
                body.id_prodi,
                hash_password(body.password),
            ),
        ).fetchone()
    return user


@router.post("/login")
def login(body: LoginRequest):
    identifier = body.identifier or body.email or body.nim
    if not identifier:
        raise validation_error("Isi identifier, email, atau nim")

    user = fetch_one(
        """
        SELECT id_mahasiswa, nim, nama, email, role, is_aktif, password_hash
          FROM pengguna
         WHERE lower(email) = lower(%s) OR nim = %s
         LIMIT 1
        """,
        (identifier.strip(), identifier.strip()),
    )

    # Pesan generik agar tidak membocorkan akun mana yang ada (FR-A02).
    if user is None or not user["is_aktif"]:
        raise unauthorized("Email/NIM atau password salah")
    if not verify_password(body.password, user["password_hash"]):
        raise unauthorized("Email/NIM atau password salah")

    token, expires_in = create_access_token(user["id_mahasiswa"], user["role"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": expires_in,
        "user": {
            "id_mahasiswa": user["id_mahasiswa"],
            "nim": user["nim"],
            "nama": user["nama"],
            "email": user["email"],
            "role": user["role"],
        },
    }
