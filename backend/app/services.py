"""Operasi bersama untuk transaksi pesanan."""

from __future__ import annotations

import secrets
from typing import Any

KODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # tanpa I, O, 0, 1


def generate_kode(conn: Any, id_sesi: int, max_coba: int = 30) -> str:
    """Kode 6 karakter unik per sesi, dicek di dalam transaksi (BR-15)."""
    for _ in range(max_coba):
        kode = "".join(secrets.choice(KODE_CHARS) for _ in range(6))
        ada = conn.execute(
            """
            SELECT 1 FROM pesanan_danus
             WHERE id_sesi = %s AND kode_pengambilan = %s
             LIMIT 1
            """,
            (id_sesi, kode),
        ).fetchone()
        if ada is None:
            return kode
    raise RuntimeError("Gagal membuat kode pengambilan unik")


def restore_quota(conn: Any, id_pesanan: int, waktu_pesan, alasan: str) -> int:
    """Kembalikan kuota untuk semua item pesanan dan tulis log_kuota (BR-10)."""
    details = conn.execute(
        """
        SELECT id_sesi_produk, jumlah_item
          FROM detail_pesanan
         WHERE id_pesanan = %s AND waktu_pesan = %s
        """,
        (id_pesanan, waktu_pesan),
    ).fetchall()

    for item in details:
        conn.execute(
            """
            UPDATE sesi_produk
               SET kuota_sisa = kuota_sisa + %s,
                   status_stok = 'AVAILABLE'
             WHERE id_sesi_produk = %s
            """,
            (item["jumlah_item"], item["id_sesi_produk"]),
        )
        conn.execute(
            """
            INSERT INTO log_kuota (id_sesi_produk, id_pesanan, delta, alasan)
            VALUES (%s, %s, %s, %s)
            """,
            (item["id_sesi_produk"], id_pesanan, item["jumlah_item"], alasan),
        )
    return len(details)


def hitung_total(conn: Any, id_pesanan: int, waktu_pesan) -> float:
    row = conn.execute(
        """
        SELECT COALESCE(SUM(harga_satuan * jumlah_item), 0) AS total
          FROM detail_pesanan
         WHERE id_pesanan = %s AND waktu_pesan = %s
        """,
        (id_pesanan, waktu_pesan),
    ).fetchone()
    return float(row["total"])
