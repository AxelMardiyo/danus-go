"""Manajemen sesi jualan seller (FR-S02, Bagian 8.2)."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query, status

from ..db import fetch_all, fetch_one, transaction
from ..deps import seller_context
from ..errors import not_found, status_invalid, validation_error
from ..schemas import SesiCreate, SesiUpdate
from ..utils import paginated, parse_pagination

router = APIRouter(prefix="/seller/sesi", tags=["Seller - Sesi"])

STATUS_SESI = {"UPCOMING", "OPEN", "CLOSED"}


def _sesi_org(conn, id_sesi: int, id_organisasi: int) -> dict:
    row = conn.execute(
        """
        SELECT id_sesi, id_organisasi, id_spot, tanggal_jualan,
               jam_mulai, jam_selesai, status_sesi
          FROM sesi_jualan
         WHERE id_sesi = %s AND id_organisasi = %s
        """,
        (id_sesi, id_organisasi),
    ).fetchone()
    if row is None:
        raise not_found("Sesi tidak ditemukan pada organisasi ini")
    return row


def _detail_sesi(conn, id_sesi: int) -> dict:
    sesi = conn.execute(
        """
        SELECT s.id_sesi, s.id_organisasi, o.nama_organisasi,
               s.id_spot, sp.nama_spot, sp.patokan_lokasi,
               s.tanggal_jualan, s.jam_mulai, s.jam_selesai, s.status_sesi
          FROM sesi_jualan s
          JOIN organisasi_danus o ON o.id_organisasi = s.id_organisasi
          JOIN spot_lokasi sp ON sp.id_spot = s.id_spot
         WHERE s.id_sesi = %s
        """,
        (id_sesi,),
    ).fetchone()
    sesi["items"] = conn.execute(
        """
        SELECT x.id_sesi_produk, x.id_produk, p.nama_produk, p.kategori,
               p.harga_jual, p.tipe_penjualan,
               x.kuota_awal, x.kuota_sisa, x.status_stok,
               x.buka_pesan_pada, x.tutup_pesan_pada
          FROM sesi_produk x
          JOIN produk_danus p ON p.id_produk = x.id_produk
         WHERE x.id_sesi = %s
         ORDER BY p.nama_produk
        """,
        (id_sesi,),
    ).fetchall()
    return sesi


@router.get("")
def daftar_sesi(
    status_sesi: str | None = Query(default=None),
    dari: date | None = Query(default=None),
    sampai: date | None = Query(default=None),
    page: int = Query(default=1),
    limit: int = Query(default=20),
    ctx: dict = Depends(seller_context),
):
    page, limit = parse_pagination(page, limit)
    if status_sesi is not None and status_sesi not in STATUS_SESI:
        raise validation_error("status_sesi tidak valid")
    if dari is not None and sampai is not None and dari > sampai:
        raise validation_error("dari tidak boleh setelah sampai")

    where = "WHERE s.id_organisasi = %s"
    params: list = [ctx["id_organisasi"]]
    if dari is not None:
        where += " AND s.tanggal_jualan >= %s"
        params.append(dari)
    if sampai is not None:
        where += " AND s.tanggal_jualan <= %s"
        params.append(sampai)
    if status_sesi:
        where += " AND s.status_sesi = %s"
        params.append(status_sesi)

    total = fetch_one(f"SELECT COUNT(*) AS n FROM sesi_jualan s {where}", params)["n"]
    rows = fetch_all(
        f"""
        SELECT s.id_sesi, s.id_organisasi, s.id_spot, sp.nama_spot,
               s.tanggal_jualan, s.jam_mulai, s.jam_selesai, s.status_sesi,
               COALESCE(SUM(x.kuota_sisa), 0) AS total_kuota_sisa,
               COUNT(x.id_sesi_produk) AS jumlah_produk
          FROM sesi_jualan s
          JOIN spot_lokasi sp ON sp.id_spot = s.id_spot
          LEFT JOIN sesi_produk x ON x.id_sesi = s.id_sesi
          {where}
         GROUP BY s.id_sesi, s.id_organisasi, s.id_spot, sp.nama_spot,
                  s.tanggal_jualan, s.jam_mulai, s.jam_selesai, s.status_sesi
         ORDER BY s.tanggal_jualan DESC, s.jam_mulai DESC
         LIMIT %s OFFSET %s
        """,
        [*params, limit, (page - 1) * limit],
    )
    if rows:
        sesi_ids = [r["id_sesi"] for r in rows]
        item_rows = fetch_all(
            """
            SELECT x.id_sesi, x.id_sesi_produk, x.id_produk, p.nama_produk,
                   x.kuota_awal, x.kuota_sisa, x.status_stok,
                   x.buka_pesan_pada, x.tutup_pesan_pada
              FROM sesi_produk x
              JOIN produk_danus p ON p.id_produk = x.id_produk
             WHERE x.id_sesi = ANY(%s)
             ORDER BY p.nama_produk
            """,
            (sesi_ids,),
        )
        by_sesi: dict[int, list[dict]] = {}
        for item in item_rows:
            sid = item.pop("id_sesi")
            by_sesi.setdefault(sid, []).append(item)
        for row in rows:
            row["items"] = by_sesi.get(row["id_sesi"], [])
    return paginated(rows, page, total)


@router.post("", status_code=status.HTTP_201_CREATED)
def buat_sesi(body: SesiCreate, ctx: dict = Depends(seller_context)):
    if body.jam_selesai <= body.jam_mulai:
        raise validation_error("jam_selesai harus setelah jam_mulai")

    with transaction() as conn:
        spot = conn.execute(
            "SELECT 1 FROM spot_lokasi WHERE id_spot = %s", (body.id_spot,)
        ).fetchone()
        if spot is None:
            raise not_found("Spot tidak ditemukan")

        produk_ids = [item.id_produk for item in body.items]
        if len(set(produk_ids)) != len(produk_ids):
            raise validation_error("Produk duplikat dalam satu sesi")

        milik = conn.execute(
            "SELECT id_produk FROM produk_danus WHERE id_produk = ANY(%s) AND id_organisasi = %s",
            (produk_ids, ctx["id_organisasi"]),
        ).fetchall()
        if len(milik) != len(produk_ids):
            raise validation_error("Ada produk yang bukan milik organisasi ini")

        sesi = conn.execute(
            """
            INSERT INTO sesi_jualan
                (id_organisasi, id_spot, tanggal_jualan, jam_mulai, jam_selesai)
            VALUES (%s, %s, %s, %s, %s)
            RETURNING id_sesi
            """,
            (
                ctx["id_organisasi"],
                body.id_spot,
                body.tanggal_jualan,
                body.jam_mulai,
                body.jam_selesai,
            ),
        ).fetchone()

        for item in body.items:
            conn.execute(
                """
                INSERT INTO sesi_produk
                    (id_sesi, id_produk, kuota_awal, kuota_sisa,
                     buka_pesan_pada, tutup_pesan_pada)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (
                    sesi["id_sesi"],
                    item.id_produk,
                    item.kuota_awal,
                    item.kuota_awal,
                    item.buka_pesan_pada,
                    item.tutup_pesan_pada,
                ),
            )

        return _detail_sesi(conn, sesi["id_sesi"])


@router.patch("/{id_sesi}")
def ubah_sesi(id_sesi: int, body: SesiUpdate, ctx: dict = Depends(seller_context)):
    with transaction() as conn:
        sesi = _sesi_org(conn, id_sesi, ctx["id_organisasi"])

        ubah_jam = body.jam_mulai is not None or body.jam_selesai is not None
        if ubah_jam:
            if sesi["status_sesi"] != "UPCOMING":
                raise status_invalid("Jam sesi hanya bisa diubah saat UPCOMING")
            jam_mulai = body.jam_mulai or sesi["jam_mulai"]
            jam_selesai = body.jam_selesai or sesi["jam_selesai"]
            if jam_selesai <= jam_mulai:
                raise validation_error("jam_selesai harus setelah jam_mulai")
            conn.execute(
                "UPDATE sesi_jualan SET jam_mulai = %s, jam_selesai = %s WHERE id_sesi = %s",
                (jam_mulai, jam_selesai, id_sesi),
            )

        if body.tambah_kuota:
            if sesi["status_sesi"] == "CLOSED":
                raise status_invalid("Kuota tidak bisa ditambah pada sesi CLOSED")
            for tambah in body.tambah_kuota:
                item = conn.execute(
                    """
                    SELECT id_sesi_produk FROM sesi_produk
                     WHERE id_sesi_produk = %s AND id_sesi = %s
                    """,
                    (tambah.id_sesi_produk, id_sesi),
                ).fetchone()
                if item is None:
                    raise validation_error(
                        f"id_sesi_produk {tambah.id_sesi_produk} bukan bagian dari sesi ini"
                    )
                conn.execute(
                    """
                    UPDATE sesi_produk
                       SET kuota_awal = kuota_awal + %s,
                           kuota_sisa = kuota_sisa + %s,
                           status_stok = 'AVAILABLE'
                     WHERE id_sesi_produk = %s
                    """,
                    (tambah.tambahan, tambah.tambahan, tambah.id_sesi_produk),
                )
                conn.execute(
                    """
                    INSERT INTO log_kuota (id_sesi_produk, id_pesanan, delta, alasan)
                    VALUES (%s, NULL, %s, 'TAMBAH_KUOTA')
                    """,
                    (tambah.id_sesi_produk, tambah.tambahan),
                )

        if not ubah_jam and not body.tambah_kuota:
            raise validation_error("Tidak ada perubahan yang dikirim")

        return _detail_sesi(conn, id_sesi)


@router.delete("/{id_sesi}")
def hapus_sesi(id_sesi: int, ctx: dict = Depends(seller_context)):
    with transaction() as conn:
        sesi = _sesi_org(conn, id_sesi, ctx["id_organisasi"])
        if sesi["status_sesi"] != "UPCOMING":
            raise status_invalid("Hanya sesi UPCOMING yang bisa dihapus")

        ada_pesanan = conn.execute(
            "SELECT 1 FROM pesanan_danus WHERE id_sesi = %s LIMIT 1", (id_sesi,)
        ).fetchone()
        if ada_pesanan is not None:
            raise status_invalid("Sesi sudah punya pesanan sehingga tidak bisa dihapus")

        conn.execute("DELETE FROM sesi_jualan WHERE id_sesi = %s", (id_sesi,))
    return {"id_sesi": id_sesi, "dihapus": True}


@router.post("/{id_sesi}/buka")
def buka_sesi(id_sesi: int, ctx: dict = Depends(seller_context)):
    with transaction() as conn:
        _sesi_org(conn, id_sesi, ctx["id_organisasi"])
        updated = conn.execute(
            """
            UPDATE sesi_jualan
               SET status_sesi = 'OPEN'
             WHERE id_sesi = %s
               AND status_sesi = 'UPCOMING'
               AND EXISTS (SELECT 1 FROM sesi_produk x WHERE x.id_sesi = sesi_jualan.id_sesi)
            RETURNING id_sesi, status_sesi
            """,
            (id_sesi,),
        ).fetchone()
        if updated is None:
            raise status_invalid("Sesi harus UPCOMING dan punya minimal satu produk")
    return updated


@router.post("/{id_sesi}/tutup")
def tutup_sesi(id_sesi: int, ctx: dict = Depends(seller_context)):
    with transaction() as conn:
        _sesi_org(conn, id_sesi, ctx["id_organisasi"])
        updated = conn.execute(
            """
            UPDATE sesi_jualan
               SET status_sesi = 'CLOSED'
             WHERE id_sesi = %s AND status_sesi = 'OPEN'
            RETURNING id_sesi, status_sesi
            """,
            (id_sesi,),
        ).fetchone()
        if updated is None:
            raise status_invalid("Hanya sesi OPEN yang bisa ditutup")
    return updated
