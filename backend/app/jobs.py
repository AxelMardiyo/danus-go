"""Job sistem: kedaluwarsa pesanan (FR-X01) dan penjadwal sesi (FR-X02).

Dijalankan sebagai task latar setiap SCHEDULER_INTERVAL detik. Logika
transisi sama dengan endpoint seller, hanya pemicunya waktu.
"""

from __future__ import annotations

import logging

from .db import transaction

log = logging.getLogger("danusgo.jobs")


def expire_pending_orders() -> int:
    """PENDING yang lewat kedaluwarsa_pada -> CANCELLED, kuota dikembalikan (BR-09)."""
    with transaction() as conn:
        rows = conn.execute(
            """
            SELECT id_pesanan, waktu_pesan
              FROM pesanan_danus
             WHERE status_pesanan = 'PENDING'
               AND kedaluwarsa_pada < now()
             FOR UPDATE SKIP LOCKED
            """
        ).fetchall()

        for row in rows:
            conn.execute(
                """
                UPDATE pesanan_danus
                   SET status_pesanan = 'CANCELLED',
                       dibatalkan_pada = now()
                 WHERE id_pesanan = %s AND waktu_pesan = %s
                """,
                (row["id_pesanan"], row["waktu_pesan"]),
            )
            details = conn.execute(
                """
                SELECT id_sesi_produk, jumlah_item
                  FROM detail_pesanan
                 WHERE id_pesanan = %s AND waktu_pesan = %s
                """,
                (row["id_pesanan"], row["waktu_pesan"]),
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
                    VALUES (%s, %s, %s, 'KEDALUWARSA')
                    """,
                    (item["id_sesi_produk"], row["id_pesanan"], item["jumlah_item"]),
                )
        return len(rows)


def advance_sessions() -> dict:
    """UPCOMING -> OPEN saat jam mulai, OPEN -> CLOSED saat jam selesai (WIB)."""
    with transaction() as conn:
        opened = conn.execute(
            """
            UPDATE sesi_jualan
               SET status_sesi = 'OPEN'
             WHERE status_sesi = 'UPCOMING'
               AND (tanggal_jualan + jam_mulai) <= (now() AT TIME ZONE 'Asia/Jakarta')
               AND EXISTS (
                   SELECT 1 FROM sesi_produk sp WHERE sp.id_sesi = sesi_jualan.id_sesi
               )
            RETURNING id_sesi
            """
        ).fetchall()

        closed = conn.execute(
            """
            UPDATE sesi_jualan
               SET status_sesi = 'CLOSED'
             WHERE status_sesi = 'OPEN'
               AND (tanggal_jualan + jam_selesai) <= (now() AT TIME ZONE 'Asia/Jakarta')
            RETURNING id_sesi
            """
        ).fetchall()

        return {
            "sesi_dibuka": [r["id_sesi"] for r in opened],
            "sesi_ditutup": [r["id_sesi"] for r in closed],
        }


def run_system_jobs() -> dict:
    expired = expire_pending_orders()
    sessions = advance_sessions()
    result = {"pesanan_kedaluwarsa": expired, **sessions}
    if expired or sessions["sesi_dibuka"] or sessions["sesi_ditutup"]:
        log.info("Job sistem: %s", result)
    return result
