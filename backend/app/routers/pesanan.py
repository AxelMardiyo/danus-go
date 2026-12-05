"""Pemesanan atomik anti-overselling dan riwayat pesanan buyer (FR-B04..B06, BR-01..BR-05)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status

from ..db import fetch_all, fetch_one, transaction
from ..deps import require_buyer_or_seller
from ..errors import AppError, not_found, status_invalid, validation_error
from ..schemas import OrderCreate
from ..services import generate_kode, hitung_total, restore_quota
from ..utils import paginated, parse_pagination

router = APIRouter(tags=["Pesanan"])

STATUS_PESANAN = {"PENDING", "PAID", "READY_TO_PICKUP", "COMPLETED", "CANCELLED"}


@router.post("/pesanan", status_code=status.HTTP_201_CREATED)
def buat_pesanan(body: OrderCreate, user: dict = Depends(require_buyer_or_seller)):
    # Satu item hanya boleh muncul sekali; frontend wajib menggabungkan jumlah (PRD 17 no.5).
    seen: set[tuple] = set()
    for item in body.items:
        key = (item.id_sesi_produk, item.id_varian, item.id_pickup)
        if key in seen:
            raise validation_error("Item duplikat dalam satu pesanan; gabungkan jumlahnya")
        seen.add(key)

    with transaction() as conn:
        # Kunci per sesi: mencegah dua transaksi memakai kode pengambilan yang sama (BR-15)
        conn.execute("SELECT pg_advisory_xact_lock(%s)", (body.id_sesi,))

        sesi = conn.execute(
            """
            SELECT s.id_sesi, s.id_organisasi, s.status_sesi, o.qris_url
              FROM sesi_jualan s
              JOIN organisasi_danus o ON o.id_organisasi = s.id_organisasi
             WHERE s.id_sesi = %s
            """,
            (body.id_sesi,),
        ).fetchone()
        if sesi is None:
            raise not_found("Sesi tidak ditemukan")
        if sesi["status_sesi"] == "CLOSED":
            raise AppError(409, "SESI_TIDAK_BUKA", "Sesi jualan sudah ditutup")
        if body.metode_bayar == "QRIS" and not sesi["qris_url"]:
            raise validation_error("Organisasi ini belum mengunggah QRIS; gunakan metode Cash / COD")

        db_now = conn.execute("SELECT now() AS now").fetchone()["now"]

        # Urutkan berdasarkan id_sesi_produk agar urutan lock konsisten (hindari deadlock).
        items = sorted(body.items, key=lambda i: i.id_sesi_produk)
        detail_rows: list[dict] = []

        for item in items:
            row = conn.execute(
                """
                SELECT x.id_sesi_produk, x.id_produk, x.kuota_sisa, x.kuota_awal,
                       x.buka_pesan_pada, x.tutup_pesan_pada,
                       p.nama_produk, p.tipe_penjualan, p.harga_jual, p.harga_modal
                  FROM sesi_produk x
                  JOIN produk_danus p ON p.id_produk = x.id_produk
                 WHERE x.id_sesi_produk = %s AND x.id_sesi = %s
                """,
                (item.id_sesi_produk, body.id_sesi),
            ).fetchone()
            if row is None:
                raise validation_error(
                    f"id_sesi_produk {item.id_sesi_produk} bukan bagian dari sesi ini"
                )

            # BR-08: READY_STOCK hanya saat OPEN; PRE_ORDER dalam jendela pesan.
            if row["tipe_penjualan"] == "READY_STOCK":
                if sesi["status_sesi"] != "OPEN":
                    raise AppError(
                        409,
                        "SESI_TIDAK_BUKA",
                        f"{row['nama_produk']} hanya bisa dipesan saat sesi dibuka",
                    )
            else:
                buka = row["buka_pesan_pada"]
                tutup = row["tutup_pesan_pada"]
                if buka is None or tutup is None or not (buka <= db_now <= tutup):
                    raise AppError(
                        409,
                        "SESI_TIDAK_BUKA",
                        f"{row['nama_produk']} di luar jendela pemesanan",
                    )

            if item.id_varian is not None:
                v = conn.execute(
                    "SELECT 1 FROM produk_varian WHERE id_varian = %s AND id_produk = %s",
                    (item.id_varian, row["id_produk"]),
                ).fetchone()
                if v is None:
                    raise validation_error("Varian bukan milik produk ini")
            if item.id_pickup is not None:
                p = conn.execute(
                    "SELECT 1 FROM produk_metode_pickup WHERE id_pickup = %s AND id_produk = %s",
                    (item.id_pickup, row["id_produk"]),
                ).fetchone()
                if p is None:
                    raise validation_error("Metode pickup bukan milik produk ini")

            # BR-01: conditional UPDATE + row lock. 0 baris = kuota tidak cukup.
            updated = conn.execute(
                """
                UPDATE sesi_produk
                   SET kuota_sisa = kuota_sisa - %s,
                       status_stok = CASE
                           WHEN kuota_sisa - %s = 0 THEN 'SOLD_OUT'
                           ELSE status_stok
                       END
                 WHERE id_sesi_produk = %s
                   AND kuota_sisa >= %s
                RETURNING kuota_sisa
                """,
                (item.jumlah, item.jumlah, item.id_sesi_produk, item.jumlah),
            ).fetchone()
            if updated is None:
                raise AppError(
                    409,
                    "STOK_HABIS",
                    f"Kuota {row['nama_produk']} tidak mencukupi",
                )

            detail_rows.append({**row, "jumlah": item.jumlah,
                                "id_varian": item.id_varian, "id_pickup": item.id_pickup})

        kode = generate_kode(conn, body.id_sesi)
        waktu_pesan = conn.execute("SELECT clock_timestamp() AS t").fetchone()["t"]

        header = conn.execute(
            """
            INSERT INTO pesanan_danus (
                id_mahasiswa, id_sesi, waktu_pesan, metode_bayar,
                status_pesanan, kode_pengambilan, kedaluwarsa_pada
            ) VALUES (%s, %s, %s, %s, 'PENDING', %s, %s + interval '15 minutes')
            RETURNING id_pesanan, kedaluwarsa_pada
            """,
            (
                user["id_mahasiswa"],
                body.id_sesi,
                waktu_pesan,
                body.metode_bayar,
                kode,
                waktu_pesan,
            ),
        ).fetchone()

        for row in detail_rows:
            conn.execute(
                """
                INSERT INTO detail_pesanan (
                    id_pesanan, waktu_pesan, id_sesi_produk, id_varian, id_pickup,
                    jumlah_item, harga_satuan, harga_modal_satuan
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    header["id_pesanan"],
                    waktu_pesan,
                    row["id_sesi_produk"],
                    row["id_varian"],
                    row["id_pickup"],
                    row["jumlah"],
                    row["harga_jual"],
                    row["harga_modal"],
                ),
            )
            conn.execute(
                """
                INSERT INTO log_kuota (id_sesi_produk, id_pesanan, delta, alasan)
                VALUES (%s, %s, %s, 'PEMESANAN')
                """,
                (row["id_sesi_produk"], header["id_pesanan"], -row["jumlah"]),
            )

        total = hitung_total(conn, header["id_pesanan"], waktu_pesan)

    return {
        "id_pesanan": header["id_pesanan"],
        "kode_pengambilan": kode,
        "kedaluwarsa_pada": header["kedaluwarsa_pada"],
        "total_bayar": total,
        "status_pesanan": "PENDING",
        "waktu_pesan": waktu_pesan,
    }


@router.get("/pesanan")
def riwayat_pesanan(
    status: str | None = Query(default=None),
    page: int = Query(default=1),
    limit: int = Query(default=20),
    user: dict = Depends(require_buyer_or_seller),
):
    page, limit = parse_pagination(page, limit)
    if status is not None and status not in STATUS_PESANAN:
        raise validation_error("status_pesanan tidak valid")

    where = "WHERE p.id_mahasiswa = %s"
    params: list = [user["id_mahasiswa"]]
    if status:
        where += " AND p.status_pesanan = %s"
        params.append(status)

    total = fetch_one(f"SELECT COUNT(*) AS n FROM pesanan_danus p {where}", params)["n"]
    rows = fetch_all(
        f"""
        SELECT p.id_pesanan, p.id_sesi, p.waktu_pesan, p.metode_bayar,
               p.status_pesanan, p.kode_pengambilan, p.kedaluwarsa_pada,
               p.buyer_konfirmasi_bayar_pada,
               p.dibayar_pada, p.siap_pada, p.selesai_pada, p.dibatalkan_pada,
               COALESCE(v.total_bayar, 0) AS total_bayar
          FROM pesanan_danus p
          LEFT JOIN v_total_pesanan v
                 ON v.id_pesanan = p.id_pesanan AND v.waktu_pesan = p.waktu_pesan
          {where}
         ORDER BY p.waktu_pesan DESC
         LIMIT %s OFFSET %s
        """,
        [*params, limit, (page - 1) * limit],
    )
    return paginated(rows, page, total)


@router.get("/pesanan/{id_pesanan}")
def detail_pesanan(id_pesanan: int, user: dict = Depends(require_buyer_or_seller)):
    header = fetch_one(
        """
        SELECT p.id_pesanan, p.id_mahasiswa, p.id_sesi, p.waktu_pesan, p.metode_bayar,
               p.status_pesanan, p.kode_pengambilan, p.kedaluwarsa_pada,
               p.buyer_konfirmasi_bayar_pada,
               p.dibayar_pada, p.siap_pada, p.selesai_pada, p.dibatalkan_pada,
               s.tanggal_jualan, s.jam_mulai, s.jam_selesai,
               o.nama_organisasi, o.qris_url, o.rekening_tujuan, sp.nama_spot, sp.patokan_lokasi
          FROM pesanan_danus p
          JOIN sesi_jualan s ON s.id_sesi = p.id_sesi
          JOIN organisasi_danus o ON o.id_organisasi = s.id_organisasi
          JOIN spot_lokasi sp ON sp.id_spot = s.id_spot
         WHERE p.id_pesanan = %s AND p.id_mahasiswa = %s
        """,
        (id_pesanan, user["id_mahasiswa"]),
    )
    if header is None:
        raise not_found("Pesanan tidak ditemukan")

    detail = fetch_all(
        """
        SELECT d.id_detail, d.id_sesi_produk, d.id_varian, d.id_pickup,
               d.jumlah_item, d.harga_satuan, d.harga_modal_satuan,
               (d.harga_satuan * d.jumlah_item) AS subtotal,
               pr.nama_produk, pr.foto_url, v.nama_varian, mp.metode_pickup
          FROM detail_pesanan d
          JOIN sesi_produk x ON x.id_sesi_produk = d.id_sesi_produk
          JOIN produk_danus pr ON pr.id_produk = x.id_produk
          LEFT JOIN produk_varian v ON v.id_varian = d.id_varian
          LEFT JOIN produk_metode_pickup mp ON mp.id_pickup = d.id_pickup
         WHERE d.id_pesanan = %s AND d.waktu_pesan = %s
         ORDER BY d.id_detail
        """,
        (id_pesanan, header["waktu_pesan"]),
    )
    header["items"] = detail
    header["total_bayar"] = float(sum(item["subtotal"] for item in detail))
    return header


@router.post("/pesanan/{id_pesanan}/konfirmasi-bayar")
def konfirmasi_bayar_buyer(id_pesanan: int, user: dict = Depends(require_buyer_or_seller)):
    """Buyer menandai sudah melakukan pembayaran QRIS; menunggu verifikasi seller."""
    with transaction() as conn:
        order = conn.execute(
            """
            SELECT id_pesanan, waktu_pesan, status_pesanan, metode_bayar, buyer_konfirmasi_bayar_pada
              FROM pesanan_danus
             WHERE id_pesanan = %s AND id_mahasiswa = %s
             FOR UPDATE
            """,
            (id_pesanan, user["id_mahasiswa"]),
        ).fetchone()
        if order is None:
            raise not_found("Pesanan tidak ditemukan")
        if order["status_pesanan"] != "PENDING":
            raise status_invalid("Hanya pesanan PENDING yang bisa dikonfirmasi bayar")
        if order["metode_bayar"] != "QRIS":
            raise validation_error("Konfirmasi pembayaran mandiri hanya berlaku untuk metode QRIS")

        updated = conn.execute(
            """
            UPDATE pesanan_danus
               SET buyer_konfirmasi_bayar_pada = COALESCE(buyer_konfirmasi_bayar_pada, now())
             WHERE id_pesanan = %s AND waktu_pesan = %s
            RETURNING id_pesanan, status_pesanan, buyer_konfirmasi_bayar_pada
            """,
            (order["id_pesanan"], order["waktu_pesan"]),
        ).fetchone()
    return updated


@router.post("/pesanan/{id_pesanan}/batal")
def batal_pesanan(id_pesanan: int, user: dict = Depends(require_buyer_or_seller)):
    with transaction() as conn:
        order = conn.execute(
            """
            SELECT id_pesanan, waktu_pesan, status_pesanan
              FROM pesanan_danus
             WHERE id_pesanan = %s AND id_mahasiswa = %s
             FOR UPDATE
            """,
            (id_pesanan, user["id_mahasiswa"]),
        ).fetchone()
        if order is None:
            raise not_found("Pesanan tidak ditemukan")
        if order["status_pesanan"] != "PENDING":
            raise status_invalid("Hanya pesanan PENDING yang bisa dibatalkan buyer")

        conn.execute(
            """
            UPDATE pesanan_danus
               SET status_pesanan = 'CANCELLED', dibatalkan_pada = now()
             WHERE id_pesanan = %s AND waktu_pesan = %s
            """,
            (id_pesanan, order["waktu_pesan"]),
        )
        restore_quota(conn, id_pesanan, order["waktu_pesan"], "PEMBATALAN")

    return {"id_pesanan": id_pesanan, "status_pesanan": "CANCELLED"}
