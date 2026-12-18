"""Antrean pesanan seller dan transisi status (FR-S03, FR-S04, Bagian 8.1)."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query

from ..db import fetch_all, fetch_one, transaction
from ..deps import seller_context
from ..errors import AppError, not_found, status_invalid, validation_error
from ..schemas import OrderAction
from ..services import restore_quota
from ..utils import paginated, parse_pagination

router = APIRouter(prefix="/seller/pesanan", tags=["Seller - Pesanan"])

STATUS_PESANAN = {"PENDING", "PAID", "READY_TO_PICKUP", "COMPLETED", "CANCELLED"}


def _order_org(conn, id_pesanan: int, id_organisasi: int) -> dict:
    row = conn.execute(
        """
        SELECT p.id_pesanan, p.waktu_pesan, p.id_sesi, p.status_pesanan,
               p.metode_bayar, p.kode_pengambilan, p.kedaluwarsa_pada
          FROM pesanan_danus p
          JOIN sesi_jualan s ON s.id_sesi = p.id_sesi
         WHERE p.id_pesanan = %s AND s.id_organisasi = %s
         FOR UPDATE OF p
        """,
        (id_pesanan, id_organisasi),
    ).fetchone()
    if row is None:
        raise not_found("Pesanan tidak ditemukan pada organisasi ini")
    return row


def _ubah_status(conn, order: dict, baru: str, kolom_waktu: str) -> dict:
    """Transisi dengan guard status lama; 0 baris = STATUS_TIDAK_VALID (Bagian 8.1)."""
    updated = conn.execute(
        f"""
        UPDATE pesanan_danus
           SET status_pesanan = %s, {kolom_waktu} = now()
         WHERE id_pesanan = %s AND waktu_pesan = %s AND status_pesanan = %s
        RETURNING id_pesanan, status_pesanan, {kolom_waktu}
        """,
        (baru, order["id_pesanan"], order["waktu_pesan"], order["status_pesanan"]),
    ).fetchone()
    if updated is None:
        raise status_invalid()
    return updated


@router.get("")
def antrean_pesanan(
    status_pesanan: str | None = Query(default=None),
    id_sesi: int | None = Query(default=None),
    dari: date | None = Query(default=None),
    sampai: date | None = Query(default=None),
    q: str = "",
    kode: str | None = Query(default=None),
    page: int = Query(default=1),
    limit: int = Query(default=20),
    ctx: dict = Depends(seller_context),
):
    page, limit = parse_pagination(page, limit)
    if status_pesanan is not None and status_pesanan not in STATUS_PESANAN:
        raise validation_error("status_pesanan tidak valid")
    if dari is not None and sampai is not None and dari > sampai:
        raise validation_error("dari tidak boleh setelah sampai")

    base_where = "WHERE s.id_organisasi = %s"
    base_params: list = [ctx["id_organisasi"]]
    if dari is not None:
        base_where += " AND p.waktu_pesan >= (%s::date::timestamp AT TIME ZONE 'Asia/Jakarta')"
        base_params.append(dari)
    if sampai is not None:
        base_where += " AND p.waktu_pesan < ((%s::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')"
        base_params.append(sampai)
    if id_sesi is not None:
        base_where += " AND p.id_sesi = %s"
        base_params.append(id_sesi)

    where = base_where
    params: list = [*base_params]
    if status_pesanan:
        where += " AND p.status_pesanan = %s"
        params.append(status_pesanan)
    if q.strip():
        like = f"%{q.strip()}%"
        where += " AND (CAST(p.id_pesanan AS TEXT) ILIKE %s OR u.nama ILIKE %s OR u.nim ILIKE %s)"
        params.extend([like, like, like])
    if kode and kode.strip():
        where += " AND UPPER(p.kode_pengambilan) = UPPER(%s)"
        params.append(kode.strip())

    ringkasan = fetch_one(
        f"""
        SELECT COUNT(*) FILTER (WHERE p.status_pesanan = 'PENDING') AS pending,
               COUNT(*) FILTER (WHERE p.status_pesanan = 'PAID') AS paid,
               COUNT(*) FILTER (WHERE p.status_pesanan = 'READY_TO_PICKUP') AS ready
          FROM pesanan_danus p
          JOIN sesi_jualan s ON s.id_sesi = p.id_sesi
          {base_where}
        """,
        base_params,
    )

    total = fetch_one(
        f"""
        SELECT COUNT(*) AS n
          FROM pesanan_danus p
          JOIN sesi_jualan s ON s.id_sesi = p.id_sesi
          JOIN pengguna u ON u.id_mahasiswa = p.id_mahasiswa
          {where}
        """,
        params,
    )["n"]

    rows = fetch_all(
        f"""
        SELECT p.id_pesanan, p.waktu_pesan, p.status_pesanan, p.metode_bayar,
               p.kode_pengambilan, p.kedaluwarsa_pada, p.buyer_konfirmasi_bayar_pada, p.id_sesi,
               u.nama AS nama_buyer, u.nim,
               s.tanggal_jualan, s.jam_mulai, s.jam_selesai,
               COALESCE(v.total_bayar, 0) AS total_bayar,
               (SELECT COUNT(*) FROM detail_pesanan d
                 WHERE d.id_pesanan = p.id_pesanan
                   AND d.waktu_pesan = p.waktu_pesan) AS jumlah_item
          FROM pesanan_danus p
          JOIN sesi_jualan s ON s.id_sesi = p.id_sesi
          JOIN pengguna u ON u.id_mahasiswa = p.id_mahasiswa
          LEFT JOIN v_total_pesanan v
                 ON v.id_pesanan = p.id_pesanan AND v.waktu_pesan = p.waktu_pesan
          {where}
         ORDER BY p.waktu_pesan DESC
         LIMIT %s OFFSET %s
        """,
        [*params, limit, (page - 1) * limit],
    )
    return {**paginated(rows, page, total), "ringkasan": ringkasan}


@router.post("/{id_pesanan}/bayar")
def konfirmasi_bayar(id_pesanan: int, ctx: dict = Depends(seller_context)):
    with transaction() as conn:
        order = _order_org(conn, id_pesanan, ctx["id_organisasi"])
        if order["status_pesanan"] != "PENDING":
            raise status_invalid("Hanya pesanan PENDING yang bisa dikonfirmasi bayar")
        return _ubah_status(conn, order, "PAID", "dibayar_pada")


@router.post("/{id_pesanan}/siap")
def siap_diambil(id_pesanan: int, ctx: dict = Depends(seller_context)):
    with transaction() as conn:
        order = _order_org(conn, id_pesanan, ctx["id_organisasi"])
        if order["status_pesanan"] not in ("PENDING", "PAID"):
            raise status_invalid("Hanya PENDING (CASH_COD) atau PAID yang bisa disiapkan")
        if order["status_pesanan"] == "PENDING" and order["metode_bayar"] != "CASH_COD":
            raise status_invalid("Pesanan QRIS harus PAID sebelum siap diambil")
        return _ubah_status(conn, order, "READY_TO_PICKUP", "siap_pada")


@router.post("/{id_pesanan}/selesai")
def selesaikan_pesanan(
    id_pesanan: int, body: OrderAction, ctx: dict = Depends(seller_context)
):
    if not body.kode_pengambilan:
        raise validation_error("kode_pengambilan wajib diisi")

    with transaction() as conn:
        order = _order_org(conn, id_pesanan, ctx["id_organisasi"])
        if order["status_pesanan"] != "READY_TO_PICKUP":
            raise status_invalid("Hanya pesanan READY_TO_PICKUP yang bisa diselesaikan")
        if body.kode_pengambilan.strip().upper() != order["kode_pengambilan"].strip().upper():
            raise AppError(422, "KODE_SALAH", "Kode pengambilan tidak cocok")

        updated = conn.execute(
            """
            UPDATE pesanan_danus
               SET status_pesanan = 'COMPLETED',
                   selesai_pada = now(),
                   dibayar_pada = CASE
                       WHEN metode_bayar = 'CASH_COD' THEN COALESCE(dibayar_pada, now())
                       ELSE dibayar_pada
                   END
             WHERE id_pesanan = %s AND waktu_pesan = %s
               AND status_pesanan = 'READY_TO_PICKUP'
            RETURNING id_pesanan, status_pesanan, selesai_pada, dibayar_pada
            """,
            (order["id_pesanan"], order["waktu_pesan"]),
        ).fetchone()
        if updated is None:
            raise status_invalid()
    return updated


@router.post("/{id_pesanan}/batal")
def batalkan_pesanan(
    id_pesanan: int, body: OrderAction | None = None, ctx: dict = Depends(seller_context)
):
    with transaction() as conn:
        order = _order_org(conn, id_pesanan, ctx["id_organisasi"])
        if order["status_pesanan"] not in ("PENDING", "PAID", "READY_TO_PICKUP"):
            raise status_invalid("Pesanan ini tidak bisa dibatalkan")

        updated = conn.execute(
            """
            UPDATE pesanan_danus
               SET status_pesanan = 'CANCELLED', dibatalkan_pada = now()
             WHERE id_pesanan = %s AND waktu_pesan = %s AND status_pesanan = %s
            RETURNING id_pesanan, status_pesanan, dibatalkan_pada
            """,
            (order["id_pesanan"], order["waktu_pesan"], order["status_pesanan"]),
        ).fetchone()
        if updated is None:
            raise status_invalid()

        restore_quota(conn, order["id_pesanan"], order["waktu_pesan"], "PEMBATALAN")

    updated["alasan"] = body.alasan if body else None
    return updated
