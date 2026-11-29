"""Manajemen produk, varian, dan metode pickup seller (FR-S01)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status

from ..db import fetch_all, fetch_one, transaction
from ..deps import seller_context
from ..errors import not_found, validation_error
from ..schemas import PickupCreate, ProdukCreate, ProdukUpdate, VarianCreate

router = APIRouter(prefix="/seller/produk", tags=["Seller - Produk"])


def _produk_org(conn, id_produk: int, id_organisasi: int) -> dict:
    row = conn.execute(
        """
        SELECT id_produk, id_organisasi, nama_produk, kategori,
               harga_modal, harga_jual, tipe_penjualan
          FROM produk_danus
         WHERE id_produk = %s AND id_organisasi = %s
        """,
        (id_produk, id_organisasi),
    ).fetchone()
    if row is None:
        raise not_found("Produk tidak ditemukan pada organisasi ini")
    return row


def _lengkapi(produk: list[dict]) -> list[dict]:
    if not produk:
        return produk
    ids = [p["id_produk"] for p in produk]
    varian = fetch_all(
        "SELECT id_varian, id_produk, nama_varian FROM produk_varian WHERE id_produk = ANY(%s) ORDER BY nama_varian",
        (ids,),
    )
    pickup = fetch_all(
        "SELECT id_pickup, id_produk, metode_pickup FROM produk_metode_pickup WHERE id_produk = ANY(%s) ORDER BY metode_pickup",
        (ids,),
    )
    vmap: dict[int, list] = {}
    for v in varian:
        vmap.setdefault(v["id_produk"], []).append(v)
    pmap: dict[int, list] = {}
    for p in pickup:
        pmap.setdefault(p["id_produk"], []).append(p)
    for item in produk:
        item["varian"] = vmap.get(item["id_produk"], [])
        item["pickup"] = pmap.get(item["id_produk"], [])
    return produk


@router.get("")
def daftar_produk(ctx: dict = Depends(seller_context)):
    rows = fetch_all(
        """
        SELECT id_produk, id_organisasi, nama_produk, kategori,
               harga_modal, harga_jual, tipe_penjualan
          FROM produk_danus
         WHERE id_organisasi = %s
         ORDER BY nama_produk
        """,
        (ctx["id_organisasi"],),
    )
    return _lengkapi(rows)


@router.post("", status_code=status.HTTP_201_CREATED)
def tambah_produk(body: ProdukCreate, ctx: dict = Depends(seller_context)):
    if body.harga_jual < body.harga_modal:
        raise validation_error("harga_jual tidak boleh di bawah harga_modal (BR-06)")

    with transaction() as conn:
        produk = conn.execute(
            """
            INSERT INTO produk_danus
                (id_organisasi, nama_produk, kategori, harga_modal, harga_jual, tipe_penjualan)
            VALUES (%s, %s, %s, %s, %s, %s)
            RETURNING id_produk, id_organisasi, nama_produk, kategori,
                      harga_modal, harga_jual, tipe_penjualan
            """,
            (
                ctx["id_organisasi"],
                body.nama_produk.strip(),
                body.kategori,
                body.harga_modal,
                body.harga_jual,
                body.tipe_penjualan,
            ),
        ).fetchone()

        for nama in body.varian:
            conn.execute(
                "INSERT INTO produk_varian (id_produk, nama_varian) VALUES (%s, %s)",
                (produk["id_produk"], nama.strip()),
            )
        for metode in body.pickup:
            conn.execute(
                "INSERT INTO produk_metode_pickup (id_produk, metode_pickup) VALUES (%s, %s)",
                (produk["id_produk"], metode.strip()),
            )

    return _lengkapi([produk])[0]


@router.patch("/{id_produk}")
def ubah_produk(id_produk: int, body: ProdukUpdate, ctx: dict = Depends(seller_context)):
    with transaction() as conn:
        lama = _produk_org(conn, id_produk, ctx["id_organisasi"])

        fields: list[str] = []
        params: list = []
        if body.nama_produk is not None:
            fields.append("nama_produk = %s")
            params.append(body.nama_produk.strip())
        if body.kategori is not None:
            fields.append("kategori = %s")
            params.append(body.kategori)
        if body.harga_modal is not None:
            fields.append("harga_modal = %s")
            params.append(body.harga_modal)
        if body.harga_jual is not None:
            fields.append("harga_jual = %s")
            params.append(body.harga_jual)
        if body.tipe_penjualan is not None:
            fields.append("tipe_penjualan = %s")
            params.append(body.tipe_penjualan)

        if not fields:
            raise validation_error("Tidak ada field yang diubah")

        modal = body.harga_modal if body.harga_modal is not None else float(lama["harga_modal"])
        jual = body.harga_jual if body.harga_jual is not None else float(lama["harga_jual"])
        if jual < modal:
            raise validation_error("harga_jual tidak boleh di bawah harga_modal (BR-06)")

        params.append(id_produk)
        produk = conn.execute(
            f"""
            UPDATE produk_danus SET {', '.join(fields)}
             WHERE id_produk = %s
            RETURNING id_produk, id_organisasi, nama_produk, kategori,
                      harga_modal, harga_jual, tipe_penjualan
            """,
            params,
        ).fetchone()
    return _lengkapi([produk])[0]


@router.post("/{id_produk}/varian", status_code=status.HTTP_201_CREATED)
def tambah_varian(id_produk: int, body: VarianCreate, ctx: dict = Depends(seller_context)):
    with transaction() as conn:
        _produk_org(conn, id_produk, ctx["id_organisasi"])
        row = conn.execute(
            """
            INSERT INTO produk_varian (id_produk, nama_varian)
            VALUES (%s, %s)
            RETURNING id_varian, id_produk, nama_varian
            """,
            (id_produk, body.nama_varian.strip()),
        ).fetchone()
    return row


@router.delete("/{id_produk}/varian")
def hapus_varian(
    id_produk: int,
    id_varian: int = Query(...),
    ctx: dict = Depends(seller_context),
):
    with transaction() as conn:
        _produk_org(conn, id_produk, ctx["id_organisasi"])
        deleted = conn.execute(
            "DELETE FROM produk_varian WHERE id_varian = %s AND id_produk = %s RETURNING id_varian",
            (id_varian, id_produk),
        ).fetchone()
        if deleted is None:
            raise not_found("Varian tidak ditemukan")
    return {"id_varian": id_varian, "dihapus": True}


@router.post("/{id_produk}/pickup", status_code=status.HTTP_201_CREATED)
def tambah_pickup(id_produk: int, body: PickupCreate, ctx: dict = Depends(seller_context)):
    with transaction() as conn:
        _produk_org(conn, id_produk, ctx["id_organisasi"])
        row = conn.execute(
            """
            INSERT INTO produk_metode_pickup (id_produk, metode_pickup)
            VALUES (%s, %s)
            RETURNING id_pickup, id_produk, metode_pickup
            """,
            (id_produk, body.metode_pickup.strip()),
        ).fetchone()
    return row


@router.delete("/{id_produk}/pickup")
def hapus_pickup(
    id_produk: int,
    id_pickup: int = Query(...),
    ctx: dict = Depends(seller_context),
):
    with transaction() as conn:
        _produk_org(conn, id_produk, ctx["id_organisasi"])
        deleted = conn.execute(
            "DELETE FROM produk_metode_pickup WHERE id_pickup = %s AND id_produk = %s RETURNING id_pickup",
            (id_pickup, id_produk),
        ).fetchone()
        if deleted is None:
            raise not_found("Metode pickup tidak ditemukan")
    return {"id_pickup": id_pickup, "dihapus": True}
