"""Dashboard OLAP dari skema dw (FR-D04, Bab 13)."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query

from ..db import fetch_all, fetch_one
from ..deps import require_admin
from ..errors import validation_error

router = APIRouter(prefix="/admin/olap", tags=["Admin - OLAP"])

# group_by -> (ekspresi GROUP BY, kolom SELECT)
DIMENSIONS: dict[str, tuple[list[str], list[str]]] = {
    "universitas": (["ds.universitas"], ["ds.universitas AS universitas"]),
    "fakultas": (["ds.wilayah_fakultas"], ["ds.wilayah_fakultas AS fakultas"]),
    "organisasi": (["do2.organisasi"], ["do2.organisasi AS organisasi"]),
    "kategori": (["dp.kategori"], ["dp.kategori AS kategori"]),
    "produk": (["dp.produk"], ["dp.produk AS produk"]),
    "hari": (["dw.tanggal"], ["dw.tanggal AS tanggal"]),
    "bulan": (["dw.tahun", "dw.bulan"], ["dw.tahun", "dw.bulan"]),
    "kuartal": (["dw.tahun", "dw.kuartal"], ["dw.tahun", "dw.kuartal"]),
    "tahun": (["dw.tahun"], ["dw.tahun"]),
}

BASE_FROM = """
    FROM dw.fakta_penjualan_danus f
    JOIN detail_pesanan dpo ON dpo.id_detail = f.id_detail
    JOIN dw.dim_waktu dw ON dw.id_waktu = f.id_waktu
    JOIN dw.dim_jam dj ON dj.id_jam = f.id_jam
    JOIN dw.dim_spot ds ON ds.id_spot_dw = f.id_spot_dw
    JOIN dw.dim_organisasi do2 ON do2.id_organisasi_dw = f.id_organisasi_dw
    JOIN dw.dim_produk dp ON dp.id_produk_dw = f.id_produk_dw
"""

METRIK = """
    SUM(f.kuantitas_terjual) AS kuantitas,
    SUM(f.total_omzet) AS omzet,
    SUM(f.total_modal) AS modal,
    SUM(f.laba_bersih) AS laba,
    COUNT(DISTINCT dpo.id_pesanan) AS jumlah_transaksi
"""


def _filter_sql(kategori, jam_dari, jam_sampai, nama_fakultas, dari, sampai) -> tuple[str, list]:
    sql = ""
    params: list = []
    if dari is not None:
        sql += " AND dw.tanggal >= %s"
        params.append(dari)
    if sampai is not None:
        sql += " AND dw.tanggal <= %s"
        params.append(sampai)
    if kategori:
        sql += " AND dp.kategori = %s"
        params.append(kategori)
    if jam_dari is not None:
        sql += " AND dj.jam >= %s"
        params.append(jam_dari)
    if jam_sampai is not None:
        sql += " AND dj.jam <= %s"
        params.append(jam_sampai)
    if nama_fakultas:
        sql += " AND ds.wilayah_fakultas = %s"
        params.append(nama_fakultas)
    return sql, params


def _nama_fakultas(id_fakultas: int | None) -> str | None:
    if id_fakultas is None:
        return None
    row = fetch_one(
        "SELECT nama_fakultas FROM fakultas WHERE id_fakultas = %s", (id_fakultas,)
    )
    if row is None:
        raise validation_error("id_fakultas tidak ditemukan")
    return row["nama_fakultas"]


@router.get("")
def olap(
    group_by: str = Query(default="fakultas"),
    rollup: bool = Query(default=False),
    cube: bool = Query(default=False),
    kategori: str | None = Query(default=None),
    jam_dari: int | None = Query(default=None, ge=0, le=23),
    jam_sampai: int | None = Query(default=None, ge=0, le=23),
    id_fakultas: int | None = Query(default=None),
    dari: date | None = Query(default=None),
    sampai: date | None = Query(default=None),
    _admin: dict = Depends(require_admin),
):
    if rollup and cube:
        raise validation_error("rollup dan cube tidak bisa dipakai bersamaan")
    if dari is not None and sampai is not None and dari > sampai:
        raise validation_error("dari tidak boleh setelah sampai")

    dimensi = [d.strip() for d in group_by.split(",") if d.strip()]
    if not dimensi:
        raise validation_error("group_by wajib diisi")
    for d in dimensi:
        if d not in DIMENSIONS:
            raise validation_error(
                f"group_by tidak valid: {d}. Pilihan: {', '.join(DIMENSIONS)}"
            )

    group_cols: list[str] = []
    select_cols: list[str] = []
    for d in dimensi:
        g, s = DIMENSIONS[d]
        for col in g:
            if col not in group_cols:
                group_cols.append(col)
        for col in s:
            if col not in select_cols:
                select_cols.append(col)

    filter_sql, params = _filter_sql(
        kategori, jam_dari, jam_sampai, _nama_fakultas(id_fakultas), dari, sampai
    )

    if cube:
        grouping = f"GROUP BY CUBE ({', '.join(group_cols)})"
    elif rollup:
        grouping = f"GROUP BY ROLLUP ({', '.join(group_cols)})"
    else:
        grouping = f"GROUP BY {', '.join(group_cols)}"

    rows = fetch_all(
        f"""
        SELECT {', '.join(select_cols)}, {METRIK}
        {BASE_FROM}
        WHERE 1 = 1 {filter_sql}
        {grouping}
        ORDER BY omzet DESC NULLS LAST
        """,
        params,
    )

    ringkasan = fetch_one(
        f"""
        SELECT COALESCE(SUM(f.kuantitas_terjual), 0) AS kuantitas,
               COALESCE(SUM(f.total_omzet), 0) AS total_omzet,
               COALESCE(SUM(f.total_modal), 0) AS total_modal,
               COALESCE(SUM(f.laba_bersih), 0) AS laba,
               COALESCE(COUNT(DISTINCT dpo.id_pesanan), 0) AS jumlah_transaksi
        {BASE_FROM}
        WHERE 1 = 1 {filter_sql}
        """,
        params,
    )
    terlaris = fetch_one(
        f"""
        SELECT dp.produk AS nama_produk, SUM(f.kuantitas_terjual) AS kuantitas
        {BASE_FROM}
        WHERE 1 = 1 {filter_sql}
        GROUP BY dp.produk
        ORDER BY kuantitas DESC
        LIMIT 1
        """,
        params,
    )
    ringkasan["produk_terlaris"] = terlaris

    return {
        "group_by": dimensi,
        "rollup": rollup,
        "cube": cube,
        "filter": {
            "kategori": kategori,
            "jam_dari": jam_dari,
            "jam_sampai": jam_sampai,
            "id_fakultas": id_fakultas,
            "dari": dari,
            "sampai": sampai,
        },
        "ringkasan": ringkasan,
        "data": rows,
    }


@router.get("/heatmap")
def heatmap(
    kategori: str | None = Query(default=None),
    jam_dari: int | None = Query(default=None, ge=0, le=23),
    jam_sampai: int | None = Query(default=None, ge=0, le=23),
    id_fakultas: int | None = Query(default=None),
    dari: date | None = Query(default=None),
    sampai: date | None = Query(default=None),
    _admin: dict = Depends(require_admin),
):
    if dari is not None and sampai is not None and dari > sampai:
        raise validation_error("dari tidak boleh setelah sampai")
    filter_sql, params = _filter_sql(
        kategori, jam_dari, jam_sampai, _nama_fakultas(id_fakultas), dari, sampai
    )
    rows = fetch_all(
        f"""
        SELECT dj.jam, ds.wilayah_fakultas AS fakultas,
               SUM(f.kuantitas_terjual) AS kuantitas,
               SUM(f.total_omzet) AS omzet
        {BASE_FROM}
        WHERE 1 = 1 {filter_sql}
        GROUP BY dj.jam, ds.wilayah_fakultas
        ORDER BY dj.jam, ds.wilayah_fakultas
        """,
        params,
    )
    return {"data": rows}
