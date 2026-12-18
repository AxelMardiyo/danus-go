"""ETL manual dan Panel Bukti Performa (FR-D05, FR-D06, Bab 7, Bab 13)."""

from __future__ import annotations

import time
from datetime import date

from fastapi import APIRouter, Depends, Query

from ..db import transaction
from ..deps import require_admin
from ..errors import validation_error
from ..schemas import BenchmarkRequest
from ..utils import parse_pagination

router = APIRouter(prefix="/admin", tags=["Admin - Operasional"])


def _append_date_range(
    clauses: list[str],
    params: list,
    column: str,
    dari: date | None,
    sampai: date | None,
    *,
    timestamp: bool = False,
) -> None:
    if dari is not None and sampai is not None and dari > sampai:
        raise validation_error("dari tidak boleh setelah sampai")

    if timestamp:
        if dari is not None:
            clauses.append(f"{column} >= (%s::date::timestamp AT TIME ZONE 'Asia/Jakarta')")
            params.append(dari)
        if sampai is not None:
            clauses.append(f"{column} < ((%s::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')")
            params.append(sampai)
        return

    if dari is not None:
        clauses.append(f"{column} >= %s")
        params.append(dari)
    if sampai is not None:
        clauses.append(f"{column} <= %s")
        params.append(sampai)


@router.post("/etl/run")
def jalankan_etl(_admin: dict = Depends(require_admin)):
    """Muat dimensi + fakta dari operasional ke skema dw (idempotent)."""
    mulai = time.perf_counter()
    hasil: dict = {}

    with transaction() as conn:
        t = time.perf_counter()
        conn.execute(
            """
            INSERT INTO dw.dim_spot (id_spot, spot, wilayah_fakultas, universitas)
            SELECT s.id_spot, s.nama_spot, f.nama_fakultas, 'Universitas'
              FROM spot_lokasi s
              JOIN fakultas f ON f.id_fakultas = s.id_fakultas
            ON CONFLICT (id_spot) DO UPDATE
               SET spot = EXCLUDED.spot,
                   wilayah_fakultas = EXCLUDED.wilayah_fakultas
            """
        )
        hasil["dim_spot"] = conn.execute("SELECT count(*) AS n FROM dw.dim_spot").fetchone()["n"]
        hasil["durasi_dim_spot"] = round(time.perf_counter() - t, 4)

        t = time.perf_counter()
        conn.execute(
            """
            INSERT INTO dw.dim_organisasi (id_organisasi, organisasi, fakultas_asal)
            SELECT o.id_organisasi, o.nama_organisasi, f.nama_fakultas
              FROM organisasi_danus o
              JOIN fakultas f ON f.id_fakultas = o.id_fakultas_induk
            ON CONFLICT (id_organisasi) DO UPDATE
               SET organisasi = EXCLUDED.organisasi,
                   fakultas_asal = EXCLUDED.fakultas_asal
            """
        )
        hasil["dim_organisasi"] = conn.execute(
            "SELECT count(*) AS n FROM dw.dim_organisasi"
        ).fetchone()["n"]
        hasil["durasi_dim_organisasi"] = round(time.perf_counter() - t, 4)

        t = time.perf_counter()
        conn.execute(
            """
            INSERT INTO dw.dim_produk (id_produk, id_varian, varian, produk, kategori)
            SELECT DISTINCT p.id_produk, v.id_varian, v.nama_varian,
                   p.nama_produk, p.kategori
              FROM produk_danus p
              LEFT JOIN produk_varian v ON v.id_produk = p.id_produk
            ON CONFLICT (id_produk, id_varian) DO UPDATE
               SET varian = EXCLUDED.varian,
                   produk = EXCLUDED.produk,
                   kategori = EXCLUDED.kategori
            """
        )
        hasil["dim_produk"] = conn.execute(
            "SELECT count(*) AS n FROM dw.dim_produk"
        ).fetchone()["n"]
        hasil["durasi_dim_produk"] = round(time.perf_counter() - t, 4)

        t = time.perf_counter()
        conn.execute(
            """
            INSERT INTO dw.fakta_penjualan_danus (
                id_detail, id_waktu, id_jam, id_spot_dw, id_organisasi_dw,
                id_produk_dw, kuantitas_terjual, total_omzet, total_modal,
                laba_bersih, jumlah_transaksi
            )
            SELECT d.id_detail,
                   to_char(p.waktu_pesan AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD')::int,
                   (EXTRACT(HOUR FROM p.waktu_pesan AT TIME ZONE 'Asia/Jakarta')::int * 100
                    + CASE WHEN EXTRACT(MINUTE FROM p.waktu_pesan AT TIME ZONE 'Asia/Jakarta') < 30
                           THEN 0 ELSE 30 END),
                   ds.id_spot_dw,
                   do2.id_organisasi_dw,
                   dp.id_produk_dw,
                   d.jumlah_item,
                   d.jumlah_item * d.harga_satuan,
                   d.jumlah_item * d.harga_modal_satuan,
                   d.jumlah_item * (d.harga_satuan - d.harga_modal_satuan),
                   1
              FROM pesanan_danus p
              JOIN detail_pesanan d
                ON d.id_pesanan = p.id_pesanan AND d.waktu_pesan = p.waktu_pesan
              JOIN sesi_jualan sj ON sj.id_sesi = p.id_sesi
              JOIN sesi_produk sp ON sp.id_sesi_produk = d.id_sesi_produk
              JOIN dw.dim_spot ds ON ds.id_spot = sj.id_spot
              JOIN dw.dim_organisasi do2 ON do2.id_organisasi = sj.id_organisasi
              JOIN dw.dim_produk dp ON dp.id_produk = sp.id_produk
                   AND (d.id_varian = dp.id_varian
                        OR (d.id_varian IS NULL AND dp.id_varian IS NULL))
             WHERE p.status_pesanan = 'COMPLETED'
            ON CONFLICT (id_detail) DO NOTHING
            """
        )
        fakta = conn.execute(
            """
            SELECT count(*) AS baris,
                   COALESCE(SUM(total_omzet), 0) AS omzet,
                   COALESCE(SUM(laba_bersih), 0) AS laba
              FROM dw.fakta_penjualan_danus
            """
        ).fetchone()
        hasil["fakta_baris"] = fakta["baris"]
        hasil["fakta_omzet"] = float(fakta["omzet"])
        hasil["fakta_laba"] = float(fakta["laba"])
        hasil["durasi_fakta"] = round(time.perf_counter() - t, 4)

        t = time.perf_counter()
        conn.execute("REFRESH MATERIALIZED VIEW dw.mv_omzet_bulanan")
        hasil["mv_omzet_bulanan"] = conn.execute(
            "SELECT count(*) AS n FROM dw.mv_omzet_bulanan"
        ).fetchone()["n"]
        hasil["durasi_mv"] = round(time.perf_counter() - t, 4)

    hasil["durasi_total"] = round(time.perf_counter() - mulai, 4)
    return hasil


# --- Panel Bukti Performa: hanya kueri baca yang sudah ditentukan (PRD 9.2) ---
def _skenario_radar(p: dict) -> tuple[str, tuple]:
    return (
        """
        SELECT s.id_sesi, s.id_organisasi, s.id_spot, s.status_sesi
          FROM sesi_jualan s
         WHERE s.tanggal_jualan = %s AND s.status_sesi = 'OPEN'
         ORDER BY s.jam_selesai
        """,
        (p.get("tanggal") or date.today(),),
    )


def _skenario_riwayat(p: dict) -> tuple[str, tuple]:
    return (
        """
        SELECT p.id_pesanan, p.waktu_pesan, p.status_pesanan, p.kode_pengambilan
          FROM pesanan_danus p
         WHERE p.id_mahasiswa = %s
         ORDER BY p.waktu_pesan DESC
         LIMIT 50
        """,
        (p.get("id_mahasiswa", 1),),
    )


def _skenario_omzet(p: dict) -> tuple[str, tuple]:
    return (
        """
        SELECT date_trunc('month', p.waktu_pesan) AS bulan,
               SUM(d.harga_satuan * d.jumlah_item) AS omzet
          FROM pesanan_danus p
          JOIN detail_pesanan d
            ON d.id_pesanan = p.id_pesanan AND d.waktu_pesan = p.waktu_pesan
         WHERE p.waktu_pesan >= %s::date
           AND p.waktu_pesan < %s::date
         GROUP BY 1
         ORDER BY 1
        """,
        (p.get("dari", "2026-01-01"), p.get("sampai", "2027-01-01")),
    )


def _skenario_join(p: dict) -> tuple[str, tuple]:
    return (
        """
        SELECT p.id_pesanan, u.nama, s.tanggal_jualan, o.nama_organisasi
          FROM pesanan_danus p
          JOIN pengguna u ON u.id_mahasiswa = p.id_mahasiswa
          JOIN sesi_jualan s ON s.id_sesi = p.id_sesi
          JOIN organisasi_danus o ON o.id_organisasi = s.id_organisasi
         WHERE s.id_spot = %s AND p.status_pesanan = 'COMPLETED'
         ORDER BY p.waktu_pesan DESC
         LIMIT 100
        """,
        (p.get("id_spot", 1),),
    )


def _skenario_sargability_buruk(p: dict) -> tuple[str, tuple]:
    return (
        "SELECT count(*) AS n FROM pesanan_danus WHERE date(waktu_pesan) = %s",
        (p.get("tanggal") or date.today(),),
    )


def _skenario_sargability_baik(p: dict) -> tuple[str, tuple]:
    return (
        """
        SELECT count(*) AS n
          FROM pesanan_danus
         WHERE waktu_pesan >= %s::date
           AND waktu_pesan < (%s::date + 1)
        """,
        (p.get("tanggal") or date.today(), p.get("tanggal") or date.today()),
    )


SKENARIO = {
    "radar_harian": _skenario_radar,
    "riwayat_pesanan": _skenario_riwayat,
    "omzet_bulanan": _skenario_omzet,
    "join_filter": _skenario_join,
    "sargability_buruk": _skenario_sargability_buruk,
    "sargability_baik": _skenario_sargability_baik,
}


@router.post("/benchmark")
def benchmark(body: BenchmarkRequest, _admin: dict = Depends(require_admin)):
    fn = SKENARIO.get(body.skenario)
    if fn is None:
        raise validation_error(
            f"skenario tidak dikenal. Pilihan: {', '.join(sorted(SKENARIO))}"
        )
    sql, params = fn(body.params or {})

    with transaction() as conn:
        if body.mode == "tanpa_indeks":
            conn.execute("SET LOCAL enable_indexscan = off")
            conn.execute("SET LOCAL enable_bitmapscan = off")
        mulai = time.perf_counter()
        rows = conn.execute(f"EXPLAIN (ANALYZE, BUFFERS) {sql}", params).fetchall()
        durasi_ms = round((time.perf_counter() - mulai) * 1000, 3)

    return {
        "skenario": body.skenario,
        "mode": body.mode,
        "waktu_ms": durasi_ms,
        "plan": [row["QUERY PLAN"] for row in rows],
        "catatan": "Jalankan dua kali; run pertama terpengaruh cache (PRD Bagian 11).",
    }


@router.get("/stand")
def list_stand(
    q: str = "",
    status: str = "ALL",
    page: int = Query(default=1),
    limit: int = Query(default=20),
    dari: date | None = Query(default=None),
    sampai: date | None = Query(default=None),
    _admin: dict = Depends(require_admin),
):
    """Daftar sesi jualan (stand) beserta ringkasan status."""
    page, limit = parse_pagination(page, limit)
    if status not in ("ALL", "OPEN", "UPCOMING", "CLOSED"):
        raise validation_error("status harus ALL, OPEN, UPCOMING, atau CLOSED")
    with transaction() as conn:
        clauses = ["1=1"]
        params: list = []
        date_clauses: list[str] = []
        date_params: list = []
        _append_date_range(date_clauses, date_params, "sj.tanggal_jualan", dari, sampai)
        clauses.extend(date_clauses)
        params.extend(date_params)
        if q.strip():
            like = f"%{q.strip()}%"
            clauses.append(
                "(o.nama_organisasi ILIKE %s OR o.nama_proker ILIKE %s OR sp.nama_spot ILIKE %s)"
            )
            params.extend([like, like, like])
        if status != "ALL":
            clauses.append("sj.status_sesi = %s")
            params.append(status)

        where_sql = " AND ".join(clauses)
        total = conn.execute(
            f"""
            SELECT COUNT(*) AS n
              FROM sesi_jualan sj
              JOIN organisasi_danus o ON o.id_organisasi = sj.id_organisasi
              JOIN spot_lokasi sp ON sp.id_spot = sj.id_spot
             WHERE {where_sql}
            """,
            params,
        ).fetchone()["n"]
        rows = conn.execute(
            f"""
            SELECT sj.id_sesi, sj.id_organisasi, o.nama_organisasi, o.nama_proker,
                   sj.id_spot, sp.nama_spot, sj.tanggal_jualan,
                   to_char(sj.jam_mulai, 'HH24:MI') AS jam_mulai,
                   to_char(sj.jam_selesai, 'HH24:MI') AS jam_selesai,
                   sj.status_sesi,
                   COALESCE(COUNT(p.id_pesanan), 0) AS total_pesanan
              FROM sesi_jualan sj
              JOIN organisasi_danus o ON o.id_organisasi = sj.id_organisasi
              JOIN spot_lokasi sp ON sp.id_spot = sj.id_spot
              LEFT JOIN pesanan_danus p ON p.id_sesi = sj.id_sesi
             WHERE {where_sql}
             GROUP BY sj.id_sesi, o.nama_organisasi, o.nama_proker, sp.nama_spot
             ORDER BY sj.tanggal_jualan DESC, sj.jam_mulai DESC
             LIMIT %s OFFSET %s
            """,
            [*params, limit, (page - 1) * limit],
        ).fetchall()

        date_where = " AND ".join(date_clauses) if date_clauses else "1=1"
        summary = conn.execute(
            f"""
            SELECT
              COUNT(*) FILTER (WHERE status_sesi = 'OPEN') AS open_count,
              COUNT(*) FILTER (WHERE status_sesi = 'UPCOMING') AS upcoming_count,
              COUNT(*) FILTER (WHERE status_sesi = 'CLOSED') AS closed_count
            FROM sesi_jualan sj
            WHERE {date_where}
            """,
            date_params,
        ).fetchone()

    return {"items": rows, "summary": summary, "page": page, "total": total}


@router.patch("/stand/{id_sesi}")
def update_stand_status(
    id_sesi: int,
    body: dict,
    _admin: dict = Depends(require_admin),
):
    """Ubah status_sesi (UPCOMING, OPEN, CLOSED) untuk moderasi stand."""
    new_status = str(body.get("status_sesi", "")).upper()
    if new_status not in ("UPCOMING", "OPEN", "CLOSED"):
        raise validation_error("status_sesi harus UPCOMING, OPEN, atau CLOSED")

    with transaction() as conn:
        row = conn.execute(
            """
            UPDATE sesi_jualan
               SET status_sesi = %s
             WHERE id_sesi = %s
            RETURNING id_sesi, status_sesi
            """,
            [new_status, id_sesi],
        ).fetchone()
    if row is None:
        raise validation_error("Sesi tidak ditemukan")
    return row


@router.get("/transaksi")
def list_transaksi(
    q: str = "",
    status: str = "ALL",
    page: int = Query(default=1),
    limit: int = Query(default=20),
    dari: date | None = Query(default=None),
    sampai: date | None = Query(default=None),
    _admin: dict = Depends(require_admin),
):
    """Daftar transaksi pesanan platform beserta ringkasan GMV."""
    page, limit = parse_pagination(page, limit)
    with transaction() as conn:
        clauses = ["1=1"]
        params: list = []
        _append_date_range(clauses, params, "p.waktu_pesan", dari, sampai, timestamp=True)
        if q.strip():
            like = f"%{q.strip()}%"
            clauses.append(
                "(CAST(p.id_pesanan AS TEXT) ILIKE %s OR u.nama ILIKE %s OR o.nama_organisasi ILIKE %s OR p.kode_pengambilan ILIKE %s)"
            )
            params.extend([like, like, like, like])
        if status != "ALL":
            clauses.append("p.status_pesanan = %s")
            params.append(status)

        where_sql = " AND ".join(clauses)
        total = conn.execute(
            f"""
            SELECT COUNT(*) AS n
              FROM pesanan_danus p
              JOIN pengguna u ON u.id_mahasiswa = p.id_mahasiswa
              JOIN sesi_jualan sj ON sj.id_sesi = p.id_sesi
              JOIN organisasi_danus o ON o.id_organisasi = sj.id_organisasi
             WHERE {where_sql}
            """,
            params,
        ).fetchone()["n"]
        rows = conn.execute(
            f"""
            SELECT p.id_pesanan, p.kode_pengambilan, p.waktu_pesan,
                   p.metode_bayar, p.status_pesanan,
                   u.nama AS nama_pembeli,
                   o.nama_organisasi,
                   COALESCE(SUM(d.jumlah_item * d.harga_satuan), 0) AS total_nominal
              FROM pesanan_danus p
              JOIN pengguna u ON u.id_mahasiswa = p.id_mahasiswa
              JOIN sesi_jualan sj ON sj.id_sesi = p.id_sesi
              JOIN organisasi_danus o ON o.id_organisasi = sj.id_organisasi
              LEFT JOIN detail_pesanan d
                ON d.id_pesanan = p.id_pesanan AND d.waktu_pesan = p.waktu_pesan
             WHERE {where_sql}
             GROUP BY p.id_pesanan, p.kode_pengambilan, p.waktu_pesan,
                      p.metode_bayar, p.status_pesanan, u.nama, o.nama_organisasi
             ORDER BY p.waktu_pesan DESC
             LIMIT %s OFFSET %s
            """,
            [*params, limit, (page - 1) * limit],
        ).fetchall()

        date_clauses: list[str] = []
        date_params: list = []
        _append_date_range(date_clauses, date_params, "p.waktu_pesan", dari, sampai, timestamp=True)
        date_where = " AND ".join(date_clauses) if date_clauses else "1=1"
        summary = conn.execute(
            f"""
            SELECT
              COALESCE(SUM(d.jumlah_item * d.harga_satuan) FILTER (
                WHERE p.status_pesanan IN ('PAID', 'READY_TO_PICKUP', 'COMPLETED')
                  AND (p.waktu_pesan AT TIME ZONE 'Asia/Jakarta')::date = (now() AT TIME ZONE 'Asia/Jakarta')::date
              ), 0) AS gmv_hari_ini,
              COALESCE(SUM(d.jumlah_item * d.harga_satuan) FILTER (
                WHERE p.status_pesanan IN ('PAID', 'READY_TO_PICKUP', 'COMPLETED')
              ), 0) AS gmv_rentang,
              COUNT(DISTINCT p.id_pesanan) FILTER (WHERE p.status_pesanan = 'PENDING') AS pending_count,
              COUNT(DISTINCT p.id_pesanan) FILTER (WHERE p.status_pesanan = 'COMPLETED') AS completed_count,
              COUNT(DISTINCT p.id_pesanan) AS total_count
            FROM pesanan_danus p
            LEFT JOIN detail_pesanan d
              ON d.id_pesanan = p.id_pesanan AND d.waktu_pesan = p.waktu_pesan
            WHERE {date_where}
            """,
            date_params,
        ).fetchone()

    return {"items": rows, "summary": summary, "page": page, "total": total}


def _ensure_pengaturan_table(conn) -> None:
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS pengaturan_platform (
            id INT PRIMARY KEY DEFAULT 1,
            nama_kampus VARCHAR(150) NOT NULL DEFAULT 'UPN Veteran Jawa Timur',
            biaya_layanan INT NOT NULL DEFAULT 1000,
            jam_mulai_pickup VARCHAR(10) NOT NULL DEFAULT '10:00',
            jam_selesai_pickup VARCHAR(10) NOT NULL DEFAULT '15:00',
            batas_kedaluwarsa_menit INT NOT NULL DEFAULT 15,
            diperbarui_pada TIMESTAMPTZ NOT NULL DEFAULT now()
        )
        """
    )
    conn.execute(
        """
        INSERT INTO pengaturan_platform (id)
        VALUES (1)
        ON CONFLICT (id) DO NOTHING
        """
    )


@router.get("/pengaturan")
def get_pengaturan(_admin: dict = Depends(require_admin)):
    """Ambil pengaturan platform."""
    with transaction() as conn:
        _ensure_pengaturan_table(conn)
        row = conn.execute("SELECT * FROM pengaturan_platform WHERE id = 1").fetchone()
    return row


@router.patch("/pengaturan")
def update_pengaturan(body: dict, _admin: dict = Depends(require_admin)):
    """Simpan pengaturan platform."""
    with transaction() as conn:
        _ensure_pengaturan_table(conn)
        row = conn.execute(
            """
            UPDATE pengaturan_platform
               SET nama_kampus = COALESCE(%s, nama_kampus),
                   biaya_layanan = COALESCE(%s, biaya_layanan),
                   jam_mulai_pickup = COALESCE(%s, jam_mulai_pickup),
                   jam_selesai_pickup = COALESCE(%s, jam_selesai_pickup),
                   batas_kedaluwarsa_menit = COALESCE(%s, batas_kedaluwarsa_menit),
                   diperbarui_pada = now()
             WHERE id = 1
            RETURNING *
            """,
            [
                body.get("nama_kampus"),
                body.get("biaya_layanan"),
                body.get("jam_mulai_pickup"),
                body.get("jam_selesai_pickup"),
                body.get("batas_kedaluwarsa_menit"),
            ],
        ).fetchone()
    return row
