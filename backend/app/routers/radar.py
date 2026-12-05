"""Live Campus Radar dan Detail Stand (FR-B01, FR-B02, FR-B03)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query

from ..db import fetch_all, fetch_one
from ..deps import require_buyer_or_seller
from ..errors import not_found
from ..utils import paginated, parse_pagination

router = APIRouter(tags=["Radar"])


def _badge(kuota_sisa: int, kuota_awal: int) -> str:
    """Default PRD Bagian 17 no.3: >50% Banyak, <20% Menipis, 20-50% Sedang."""
    if kuota_sisa <= 0:
        return "Habis"
    rasio = kuota_sisa / kuota_awal if kuota_awal else 0
    if rasio > 0.5:
        return "Banyak"
    if rasio < 0.2:
        return "Menipis"
    return "Sedang"


@router.get("/radar")
def radar(
    id_fakultas: int | None = Query(default=None),
    id_spot: int | None = Query(default=None),
    kategori: str | None = Query(default=None),
    harga_min: float | None = Query(default=None),
    harga_max: float | None = Query(default=None),
    sort: str = Query(default="tutup", pattern="^(tutup|kuota)$"),
    page: int = Query(default=1),
    limit: int = Query(default=20),
    _user: dict = Depends(require_buyer_or_seller),
):
    page, limit = parse_pagination(page, limit)

    sql = """
        SELECT s.id_sesi, s.id_organisasi, o.nama_organisasi, o.qris_url,
               s.id_spot, sp.nama_spot, sp.patokan_lokasi,
               f.id_fakultas, f.nama_fakultas,
               s.tanggal_jualan, s.jam_mulai, s.jam_selesai, s.status_sesi
          FROM sesi_jualan s
          JOIN organisasi_danus o ON o.id_organisasi = s.id_organisasi
          JOIN spot_lokasi sp ON sp.id_spot = s.id_spot
          JOIN fakultas f ON f.id_fakultas = sp.id_fakultas
         WHERE s.tanggal_jualan = (now() AT TIME ZONE 'Asia/Jakarta')::date
           AND (
               s.status_sesi = 'OPEN'
               OR (
                   s.status_sesi = 'UPCOMING'
                   AND EXISTS (
                       SELECT 1
                         FROM sesi_produk x
                         JOIN produk_danus px ON px.id_produk = x.id_produk
                        WHERE x.id_sesi = s.id_sesi
                          AND px.tipe_penjualan = 'PRE_ORDER'
                          AND now() BETWEEN x.buka_pesan_pada AND x.tutup_pesan_pada
                   )
               )
           )
    """
    params: list = []
    if id_fakultas is not None:
        sql += " AND f.id_fakultas = %s"
        params.append(id_fakultas)
    if id_spot is not None:
        sql += " AND s.id_spot = %s"
        params.append(id_spot)
    sql += " ORDER BY s.jam_selesai ASC"

    sessions = fetch_all(sql, params)
    if not sessions:
        return paginated([], page, 0)

    sesi_ids = [s["id_sesi"] for s in sessions]
    produk_sql = """
        SELECT x.id_sesi, x.id_sesi_produk, x.id_produk, p.nama_produk, p.kategori,
               p.harga_jual, p.tipe_penjualan, p.foto_url, x.kuota_awal, x.kuota_sisa,
               x.status_stok, x.buka_pesan_pada, x.tutup_pesan_pada
          FROM sesi_produk x
          JOIN produk_danus p ON p.id_produk = x.id_produk
         WHERE x.id_sesi = ANY(%s)
    """
    produk_params: list = [sesi_ids]
    if kategori:
        produk_sql += " AND p.kategori = %s"
        produk_params.append(kategori)
    if harga_min is not None:
        produk_sql += " AND p.harga_jual >= %s"
        produk_params.append(harga_min)
    if harga_max is not None:
        produk_sql += " AND p.harga_jual <= %s"
        produk_params.append(harga_max)
    produk_sql += " ORDER BY p.nama_produk"

    produk_rows = fetch_all(produk_sql, produk_params)
    per_sesi: dict[int, list[dict]] = {}
    for row in produk_rows:
        row["badge_kuota"] = _badge(row["kuota_sisa"], row["kuota_awal"])
        per_sesi.setdefault(row.pop("id_sesi"), []).append(row)

    data: list[dict] = []
    for sesi in sessions:
        produk = per_sesi.get(sesi["id_sesi"], [])
        if not produk:
            continue
        sesi["produk"] = produk
        sesi["total_kuota_sisa"] = sum(p["kuota_sisa"] for p in produk)
        data.append(sesi)

    if sort == "kuota":
        data.sort(key=lambda s: s["total_kuota_sisa"], reverse=True)

    total = len(data)
    start = (page - 1) * limit
    return paginated(data[start : start + limit], page, total)


@router.get("/sesi/{id_sesi}")
def detail_sesi(id_sesi: int, _user: dict = Depends(require_buyer_or_seller)):
    sesi = fetch_one(
        """
        SELECT s.id_sesi, s.id_organisasi, o.nama_organisasi, o.nama_proker, o.qris_url,
               s.id_spot, sp.nama_spot, sp.patokan_lokasi,
               f.id_fakultas, f.nama_fakultas,
               s.tanggal_jualan, s.jam_mulai, s.jam_selesai, s.status_sesi
          FROM sesi_jualan s
          JOIN organisasi_danus o ON o.id_organisasi = s.id_organisasi
          JOIN spot_lokasi sp ON sp.id_spot = s.id_spot
          JOIN fakultas f ON f.id_fakultas = sp.id_fakultas
         WHERE s.id_sesi = %s
        """,
        (id_sesi,),
    )
    if sesi is None:
        raise not_found("Sesi tidak ditemukan")

    produk = fetch_all(
        """
        SELECT x.id_sesi_produk, x.id_produk, p.nama_produk, p.kategori,
               p.harga_jual, p.tipe_penjualan, p.foto_url, x.kuota_awal, x.kuota_sisa,
               x.status_stok, x.buka_pesan_pada, x.tutup_pesan_pada
          FROM sesi_produk x
          JOIN produk_danus p ON p.id_produk = x.id_produk
         WHERE x.id_sesi = %s
         ORDER BY p.nama_produk
        """,
        (id_sesi,),
    )
    if not produk:
        sesi["produk"] = []
        return sesi

    produk_ids = [p["id_produk"] for p in produk]
    varian = fetch_all(
        "SELECT id_varian, id_produk, nama_varian FROM produk_varian WHERE id_produk = ANY(%s)",
        (produk_ids,),
    )
    pickup = fetch_all(
        "SELECT id_pickup, id_produk, metode_pickup FROM produk_metode_pickup WHERE id_produk = ANY(%s)",
        (produk_ids,),
    )
    varian_map: dict[int, list] = {}
    for v in varian:
        varian_map.setdefault(v["id_produk"], []).append(
            {"id_varian": v["id_varian"], "nama_varian": v["nama_varian"]}
        )
    pickup_map: dict[int, list] = {}
    for p in pickup:
        pickup_map.setdefault(p["id_produk"], []).append(
            {"id_pickup": p["id_pickup"], "metode_pickup": p["metode_pickup"]}
        )

    for item in produk:
        item["badge_kuota"] = _badge(item["kuota_sisa"], item["kuota_awal"])
        item["varian"] = varian_map.get(item["id_produk"], [])
        item["pickup"] = pickup_map.get(item["id_produk"], [])

    sesi["produk"] = produk
    return sesi
