"""Kas danus otomatis, ekspor CSV, dan rekomendasi kuota (FR-S05, FR-S06)."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, File, Query, Response, UploadFile, status

from ..config import settings
from ..db import fetch_all, fetch_one, transaction
from ..deps import seller_context
from ..errors import validation_error
from ..utils import save_uploaded_image, to_csv

router = APIRouter(prefix="/seller", tags=["Seller - Kas"])

GROUP_COLUMNS = {
    "hari": (
        ["(p.waktu_pesan AT TIME ZONE 'Asia/Jakarta')::date AS tanggal"],
        ["tanggal"],
        [("tanggal", "tanggal")],
    ),
    "produk": (
        ["pr.id_produk", "pr.nama_produk"],
        ["pr.id_produk", "pr.nama_produk"],
        [("id_produk", "id_produk"), ("nama_produk", "nama_produk")],
    ),
    "sesi": (
        ["s.id_sesi", "s.tanggal_jualan", "s.jam_mulai", "s.jam_selesai"],
        ["s.id_sesi", "s.tanggal_jualan", "s.jam_mulai", "s.jam_selesai"],
        [
            ("id_sesi", "id_sesi"),
            ("tanggal_jualan", "tanggal_jualan"),
            ("jam_mulai", "jam_mulai"),
            ("jam_selesai", "jam_selesai"),
        ],
    ),
}


def _kas_query(group: str, id_organisasi: int, dari: date, sampai: date):
    select_cols, group_cols, csv_cols = GROUP_COLUMNS[group]
    sql = f"""
        SELECT {', '.join(select_cols)},
               SUM(d.jumlah_item * d.harga_satuan) AS omzet,
               SUM(d.jumlah_item * d.harga_modal_satuan) AS modal,
               SUM(d.jumlah_item * (d.harga_satuan - d.harga_modal_satuan)) AS laba,
               COUNT(DISTINCT p.id_pesanan) AS jumlah_transaksi,
               SUM(d.jumlah_item) AS kuantitas
          FROM pesanan_danus p
          JOIN detail_pesanan d
            ON d.id_pesanan = p.id_pesanan AND d.waktu_pesan = p.waktu_pesan
          JOIN sesi_jualan s ON s.id_sesi = p.id_sesi
          JOIN sesi_produk x ON x.id_sesi_produk = d.id_sesi_produk
          JOIN produk_danus pr ON pr.id_produk = x.id_produk
         WHERE s.id_organisasi = %s
           AND p.status_pesanan = 'COMPLETED'
           AND p.waktu_pesan >= (%s::date::timestamp AT TIME ZONE 'Asia/Jakarta')
           AND p.waktu_pesan < ((%s::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')
         GROUP BY {', '.join(group_cols)}
         ORDER BY omzet DESC
    """
    rows = fetch_all(sql, (id_organisasi, dari, sampai))
    return rows, csv_cols


WIB = timezone(timedelta(hours=7))


def _rentang(dari: date | None, sampai: date | None) -> tuple[date, date]:
    if sampai is None:
        sampai = datetime.now(WIB).date()
    if dari is None:
        dari = sampai - timedelta(days=30)
    if dari > sampai:
        raise validation_error("dari tidak boleh setelah sampai")
    return dari, sampai


@router.get("/kas")
def kas_danus(
    dari: date | None = Query(default=None),
    sampai: date | None = Query(default=None),
    group: str = Query(default="hari", pattern="^(hari|produk|sesi)$"),
    ctx: dict = Depends(seller_context),
):
    dari, sampai = _rentang(dari, sampai)
    rows, _ = _kas_query(group, ctx["id_organisasi"], dari, sampai)
    total = fetch_one(
        """
        SELECT COALESCE(SUM(d.jumlah_item * d.harga_satuan), 0) AS omzet,
               COALESCE(SUM(d.jumlah_item * d.harga_modal_satuan), 0) AS modal,
               COALESCE(SUM(d.jumlah_item * (d.harga_satuan - d.harga_modal_satuan)), 0) AS laba
          FROM pesanan_danus p
          JOIN detail_pesanan d
            ON d.id_pesanan = p.id_pesanan AND d.waktu_pesan = p.waktu_pesan
          JOIN sesi_jualan s ON s.id_sesi = p.id_sesi
         WHERE s.id_organisasi = %s
           AND p.status_pesanan = 'COMPLETED'
           AND p.waktu_pesan >= (%s::date::timestamp AT TIME ZONE 'Asia/Jakarta')
           AND p.waktu_pesan < ((%s::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')
        """,
        (ctx["id_organisasi"], dari, sampai),
    )
    return {"group": group, "dari": dari, "sampai": sampai, "ringkasan": total, "data": rows}


@router.get("/kas/export.csv")
def ekspor_kas(
    dari: date | None = Query(default=None),
    sampai: date | None = Query(default=None),
    group: str = Query(default="hari", pattern="^(hari|produk|sesi)$"),
    ctx: dict = Depends(seller_context),
):
    dari, sampai = _rentang(dari, sampai)
    rows, csv_cols = _kas_query(group, ctx["id_organisasi"], dari, sampai)
    columns = [
        *csv_cols,
        ("omzet", "omzet"),
        ("modal", "modal"),
        ("laba", "laba"),
        ("jumlah_transaksi", "jumlah_transaksi"),
        ("kuantitas", "kuantitas"),
    ]
    content = to_csv(rows, columns)
    filename = f"kas-danus-{group}-{dari}-{sampai}.csv"
    return Response(
        content=content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/rekomendasi-kuota")
def rekomendasi_kuota(
    id_produk: int = Query(...),
    id_spot: int = Query(...),
    jam: int = Query(..., ge=0, le=23),
    ctx: dict = Depends(seller_context),
):
    """Rata-rata penjualan 4 minggu terakhir per produk, spot, jam (window function)."""
    rows = fetch_all(
        """
        WITH penjualan AS (
            SELECT s.id_sesi, s.id_spot,
                   EXTRACT(HOUR FROM s.jam_mulai)::int AS jam,
                   SUM(d.jumlah_item) AS qty
              FROM pesanan_danus p
              JOIN detail_pesanan d
                ON d.id_pesanan = p.id_pesanan AND d.waktu_pesan = p.waktu_pesan
              JOIN sesi_produk x ON x.id_sesi_produk = d.id_sesi_produk
              JOIN sesi_jualan s ON s.id_sesi = p.id_sesi
             WHERE p.status_pesanan = 'COMPLETED'
               AND s.id_organisasi = %s
               AND x.id_produk = %s
               AND s.id_spot = %s
               AND EXTRACT(HOUR FROM s.jam_mulai)::int = %s
               AND s.tanggal_jualan >= (now() AT TIME ZONE 'Asia/Jakarta')::date - 28
             GROUP BY s.id_sesi, s.id_spot, s.jam_mulai
        ),
        agregat AS (
            SELECT id_spot, jam, COUNT(*) AS jumlah_sesi, AVG(qty) AS rata
              FROM penjualan
             GROUP BY id_spot, jam
        )
        SELECT id_spot, jam, jumlah_sesi,
               ROUND(rata, 2) AS rata_rata_terjual,
               CEIL(rata)::int AS saran_kuota,
               ROUND(AVG(rata) OVER (PARTITION BY id_spot), 2) AS rata_rata_spot
          FROM agregat
        """,
        (ctx["id_organisasi"], id_produk, id_spot, jam),
    )
    if not rows:
        return {
            "id_produk": id_produk,
            "id_spot": id_spot,
            "jam": jam,
            "jumlah_sesi": 0,
            "rata_rata_terjual": None,
            "saran_kuota": None,
            "catatan": "Belum ada penjualan COMPLETED pada 4 minggu terakhir",
        }
    return {"id_produk": id_produk, **rows[0]}


@router.post("/organisasi/qris", status_code=status.HTTP_201_CREATED)
async def upload_qris_organisasi(
    file: UploadFile = File(...),
    ctx: dict = Depends(seller_context),
):
    raw = await file.read(settings.max_upload_bytes + 1)
    qris_url = save_uploaded_image(raw, "qris", settings.upload_dir, settings.max_upload_bytes)
    with transaction() as conn:
        row = conn.execute(
            """
            UPDATE organisasi_danus
               SET qris_url = %s
             WHERE id_organisasi = %s
            RETURNING id_organisasi, qris_url
            """,
            (qris_url, ctx["id_organisasi"]),
        ).fetchone()
    return row


@router.delete("/organisasi/qris")
def hapus_qris_organisasi(ctx: dict = Depends(seller_context)):
    with transaction() as conn:
        row = conn.execute(
            """
            UPDATE organisasi_danus
               SET qris_url = NULL
             WHERE id_organisasi = %s
            RETURNING id_organisasi, qris_url
            """,
            (ctx["id_organisasi"],),
        ).fetchone()
    return row
