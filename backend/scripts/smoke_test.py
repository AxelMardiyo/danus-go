#!/usr/bin/env python3
"""Smoke test end-to-end API DanusGo (stdlib saja, tanpa dependency tambahan).

Jalankan dari host:      py backend/scripts/smoke_test.py
Jalankan di container:   python scripts/smoke_test.py
Override URL:            BASE_URL=http://localhost:8000

Skrip membuat data uji baru setiap kali dijalankan (nim/email/nama unik),
lalu menelusuri alur: admin -> buyer -> pengajuan seller -> approve ->
produk -> sesi -> pesanan -> transisi status -> kas -> ETL -> OLAP -> benchmark.
"""

from __future__ import annotations

import json
import os
import sys
import time
import urllib.error
import urllib.request
from datetime import date, datetime, timedelta, timezone

BASE = os.getenv("BASE_URL", "http://localhost:8000").rstrip("/")
API = os.getenv("API_PREFIX", "/api/v1")

WIB = timezone(timedelta(hours=7))
SUFFIX = str(int(time.time()))[-6:]
PASS = 0
FAIL = 0
FAILED_NAMES: list[str] = []


def call(method: str, path: str, token=None, body=None, org=None, raw=False):
    url = f"{BASE}{API}{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    if body is not None:
        req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    if org is not None:
        req.add_header("X-Organisasi-Id", str(org))
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            content = resp.read().decode("utf-8")
            payload = content if raw else (json.loads(content) if content else None)
            return resp.status, payload, {k.lower(): v for k, v in resp.headers.items()}
    except urllib.error.HTTPError as exc:
        content = exc.read().decode("utf-8")
        try:
            payload = json.loads(content)
        except json.JSONDecodeError:
            payload = content
        return exc.code, payload, {k.lower(): v for k, v in exc.headers.items()}


def check(name: str, condition: bool, detail: str = ""):
    global PASS, FAIL
    if condition:
        PASS += 1
        print(f"  [OK]   {name}")
    else:
        FAIL += 1
        FAILED_NAMES.append(name)
        print(f"  [GAGAL] {name}  {detail}")


def error_code(payload) -> str | None:
    if isinstance(payload, dict):
        return (payload.get("error") or {}).get("code")
    return None


def main() -> int:
    print(f"== Smoke test DanusGo -> {BASE}{API} (suffix {SUFFIX}) ===")

    # Healthcheck di luar prefix API
    try:
        with urllib.request.urlopen(f"{BASE}/health", timeout=10) as resp:
            check("health", resp.status == 200)
    except Exception as exc:  # noqa: BLE001
        check("health", False, str(exc))

    # --- Admin ---------------------------------------------------------
    status, admin_login, _ = call(
        "POST", "/auth/login", body={"identifier": "admin@danusgo.local", "password": "admin12345"}
    )
    check("login admin", status == 200 and "access_token" in admin_login, str(admin_login))
    admin = admin_login["access_token"]

    status, fakultas, _ = call("GET", "/master/fakultas", token=admin)
    check("master fakultas", status == 200 and len(fakultas) > 0)
    teknik = next((f for f in fakultas if f["nama_fakultas"] == "Teknik"), fakultas[0])

    status, fak_baru, _ = call(
        "POST", "/admin/fakultas", token=admin, body={"nama_fakultas": f"Fakultas Uji {SUFFIX}"}
    )
    check("admin tambah fakultas", status == 201, str(fak_baru))
    status, fak_edit, _ = call(
        "PATCH",
        f"/admin/fakultas/{fak_baru['id_fakultas']}",
        token=admin,
        body={"nama_fakultas": f"Fakultas Uji {SUFFIX} Edit"},
    )
    check("admin ubah fakultas", status == 200 and fak_edit["nama_fakultas"].endswith("Edit"))

    status, spot_a, _ = call(
        "POST",
        "/admin/spot",
        token=admin,
        body={"id_fakultas": teknik["id_fakultas"], "nama_spot": f"Spot Uji {SUFFIX}", "patokan_lokasi": "Dekat gerbang"},
    )
    check("admin tambah spot", status == 201, str(spot_a))
    status, spot_b, _ = call(
        "POST",
        "/admin/spot",
        token=admin,
        body={"id_fakultas": teknik["id_fakultas"], "nama_spot": f"Spot Pre {SUFFIX}"},
    )
    check("admin tambah spot kedua", status == 201)
    status, spot_c, _ = call(
        "POST",
        "/admin/spot",
        token=admin,
        body={"id_fakultas": teknik["id_fakultas"], "nama_spot": f"Spot Tutup {SUFFIX}"},
    )
    check("admin tambah spot ketiga", status == 201)

    status, org, _ = call(
        "POST",
        "/admin/organisasi",
        token=admin,
        body={
            "nama_organisasi": f"Org Uji {SUFFIX}",
            "nama_proker": "Danus Uji",
            "id_fakultas_induk": teknik["id_fakultas"],
            "rekening_tujuan": "1234567890",
        },
    )
    check("admin tambah organisasi", status == 201, str(org))

    # --- Buyer ---------------------------------------------------------
    nim = f"UJI{SUFFIX}"
    email = f"uji{SUFFIX}@danusgo.local"
    status, prodi_list, _ = call("GET", "/master/prodi", token=admin)
    id_prodi = prodi_list[0]["id_prodi"]

    status, buyer, _ = call(
        "POST",
        "/auth/register",
        body={
            "nim": nim,
            "nama": f"Buyer Uji {SUFFIX}",
            "email": email,
            "no_hp": "081234567890",
            "id_prodi": id_prodi,
            "password": "rahasia123",
        },
    )
    check("register buyer", status == 201 and buyer["role"] == "BUYER", str(buyer))

    status, login, _ = call("POST", "/auth/login", body={"identifier": email, "password": "rahasia123"})
    check("login buyer", status == 200 and login["user"]["role"] == "BUYER", str(login))
    buyer_token = login["access_token"]

    status, me, _ = call("GET", "/me", token=buyer_token)
    check("GET /me", status == 200 and me["nim"] == nim)

    status, me2, _ = call("PATCH", "/me", token=buyer_token, body={"no_hp": "081200000000"})
    check("PATCH /me", status == 200 and me2["no_hp"] == "081200000000")

    # Pengajuan seller + duplikat
    pengajuan_body = {
        "id_organisasi": org["id_organisasi"],
        "alasan": "Panitia danus angkatan",
        "bukti_url": "https://contoh.local/sk.pdf",
    }
    status, pengajuan, _ = call("POST", "/pengajuan-seller", token=buyer_token, body=pengajuan_body)
    check("ajukan seller", status == 201 and pengajuan["status"] == "PENDING", str(pengajuan))
    status, dup, _ = call("POST", "/pengajuan-seller", token=buyer_token, body=pengajuan_body)
    check("pengajuan ganda ditolak", status == 409 and error_code(dup) == "PENGAJUAN_GANDA", str(dup))

    status, antre, _ = call("GET", "/admin/pengajuan-seller?status=PENDING", token=admin)
    target = next((p for p in antre["data"] if p["id_pengajuan"] == pengajuan["id_pengajuan"]), None)
    check("admin lihat antrean pengajuan", status == 200 and target is not None)

    status, approve, _ = call(
        "POST", f"/admin/pengajuan-seller/{pengajuan['id_pengajuan']}/setujui", token=admin
    )
    check("admin setujui pengajuan", status == 200 and approve["status"] == "APPROVED", str(approve))

    status, me3, _ = call("GET", "/me", token=buyer_token)
    check("role berubah jadi SELLER", status == 200 and me3["role"] == "SELLER", str(me3))
    check("organisasi seller muncul di /me", any(o["id_organisasi"] == org["id_organisasi"] for o in me3["organisasi"]))

    status, riwayat_pengajuan, _ = call("GET", "/pengajuan-seller", token=buyer_token)
    check(
        "seller tetap bisa memantau pengajuan sendiri",
        status == 200
        and any(p["id_pengajuan"] == pengajuan["id_pengajuan"] for p in riwayat_pengajuan),
        str(riwayat_pengajuan)[:300],
    )

    # --- Seller: produk ------------------------------------------------
    status, p1, _ = call(
        "POST",
        "/seller/produk",
        token=buyer_token,
        org=org["id_organisasi"],
        body={
            "nama_produk": f"Nasi Uji {SUFFIX}",
            "kategori": "MAKANAN_BERAT",
            "harga_modal": 10000,
            "harga_jual": 15000,
            "tipe_penjualan": "READY_STOCK",
            "varian": ["Original"],
            "pickup": ["Ambil di stand"],
        },
    )
    check("seller tambah produk 1", status == 201 and len(p1["varian"]) == 1, str(p1))

    status, p2, _ = call(
        "POST",
        "/seller/produk",
        token=buyer_token,
        org=org["id_organisasi"],
        body={
            "nama_produk": f"Es Uji {SUFFIX}",
            "kategori": "MINUMAN",
            "harga_modal": 5000,
            "harga_jual": 8000,
            "tipe_penjualan": "READY_STOCK",
        },
    )
    check("seller tambah produk 2", status == 201)

    status, p3, _ = call(
        "POST",
        "/seller/produk",
        token=buyer_token,
        org=org["id_organisasi"],
        body={
            "nama_produk": f"Pre Order Uji {SUFFIX}",
            "kategori": "SNACK",
            "harga_modal": 4000,
            "harga_jual": 6000,
            "tipe_penjualan": "PRE_ORDER",
        },
    )
    check("seller tambah produk PRE_ORDER", status == 201)

    status, bad_produk, _ = call(
        "POST",
        "/seller/produk",
        token=buyer_token,
        org=org["id_organisasi"],
        body={
            "nama_produk": "Rugi",
            "kategori": "SNACK",
            "harga_modal": 10000,
            "harga_jual": 5000,
            "tipe_penjualan": "READY_STOCK",
        },
    )
    check("harga_jual < harga_modal ditolak", status == 400 and error_code(bad_produk) == "VALIDASI_GAGAL", str(bad_produk))

    status, produk_list, _ = call("GET", "/seller/produk", token=buyer_token, org=org["id_organisasi"])
    check("seller daftar produk", status == 200 and len(produk_list) >= 3)

    # --- Seller: sesi --------------------------------------------------
    hari_ini = date.today().isoformat()
    status, sesi, _ = call(
        "POST",
        "/seller/sesi",
        token=buyer_token,
        org=org["id_organisasi"],
        body={
            "id_spot": spot_a["id_spot"],
            "tanggal_jualan": hari_ini,
            "jam_mulai": "00:00:00",
            "jam_selesai": "23:59:00",
            "items": [
                {"id_produk": p1["id_produk"], "kuota_awal": 5},
                {"id_produk": p2["id_produk"], "kuota_awal": 5},
            ],
        },
    )
    check("seller buat sesi", status == 201 and len(sesi["items"]) == 2, str(sesi))
    id_sesi = sesi["id_sesi"]
    sp1 = next(i for i in sesi["items"] if i["id_produk"] == p1["id_produk"])
    sp2 = next(i for i in sesi["items"] if i["id_produk"] == p2["id_produk"])

    status, bentrok, _ = call(
        "POST",
        "/seller/sesi",
        token=buyer_token,
        org=org["id_organisasi"],
        body={
            "id_spot": spot_a["id_spot"],
            "tanggal_jualan": hari_ini,
            "jam_mulai": "10:00:00",
            "jam_selesai": "11:00:00",
            "items": [{"id_produk": p1["id_produk"], "kuota_awal": 1}],
        },
    )
    check("sesi bentrok ditolak", status == 409 and error_code(bentrok) == "SESI_BENTROK", str(bentrok))

    status, buka, _ = call("POST", f"/seller/sesi/{id_sesi}/buka", token=buyer_token, org=org["id_organisasi"])
    check("seller buka sesi", status == 200 and buka["status_sesi"] == "OPEN", str(buka))

    status, detail, _ = call("GET", f"/sesi/{id_sesi}", token=buyer_token)
    check("detail sesi buyer", status == 200 and len(detail["produk"]) == 2)

    status, radar, _ = call("GET", "/radar", token=buyer_token)
    found = any(s["id_sesi"] == id_sesi for s in radar["data"])
    check("radar menampilkan sesi", status == 200 and found, str(radar)[:300])

    # --- Pesanan -------------------------------------------------------
    status, order, _ = call(
        "POST",
        "/pesanan",
        token=buyer_token,
        body={
            "id_sesi": id_sesi,
            "metode_bayar": "CASH_COD",
            "items": [
                {"id_sesi_produk": sp1["id_sesi_produk"], "id_varian": p1["varian"][0]["id_varian"],
                 "id_pickup": p1["pickup"][0]["id_pickup"], "jumlah": 2},
                {"id_sesi_produk": sp2["id_sesi_produk"], "jumlah": 1},
            ],
        },
    )
    check(
        "buat pesanan multi-item",
        status == 201 and order["total_bayar"] == 38000 and len(order["kode_pengambilan"]) == 6,
        str(order),
    )
    id_order = order["id_pesanan"]
    kode = order["kode_pengambilan"]

    status, detail_sesi, _ = call("GET", f"/sesi/{id_sesi}", token=buyer_token)
    sisa = {i["id_sesi_produk"]: i["kuota_sisa"] for i in detail_sesi["produk"]}
    check("kuota terpotong", sisa[sp1["id_sesi_produk"]] == 3 and sisa[sp2["id_sesi_produk"]] == 4, str(sisa))

    status, oversell, _ = call(
        "POST",
        "/pesanan",
        token=buyer_token,
        body={
            "id_sesi": id_sesi,
            "metode_bayar": "CASH_COD",
            "items": [{"id_sesi_produk": sp1["id_sesi_produk"], "jumlah": 99}],
        },
    )
    check("overselling ditolak", status == 409 and error_code(oversell) == "STOK_HABIS", str(oversell))

    status, dup_item, _ = call(
        "POST",
        "/pesanan",
        token=buyer_token,
        body={
            "id_sesi": id_sesi,
            "metode_bayar": "CASH_COD",
            "items": [
                {"id_sesi_produk": sp1["id_sesi_produk"], "jumlah": 1},
                {"id_sesi_produk": sp1["id_sesi_produk"], "jumlah": 1},
            ],
        },
    )
    check("item duplikat ditolak", status == 400 and error_code(dup_item) == "VALIDASI_GAGAL", str(dup_item))

    status, riwayat, _ = call("GET", "/pesanan", token=buyer_token)
    check("riwayat pesanan", status == 200 and riwayat["total"] >= 1)

    status, order_detail, _ = call("GET", f"/pesanan/{id_order}", token=buyer_token)
    check("detail pesanan", status == 200 and len(order_detail["items"]) == 2, str(order_detail)[:300])

    # --- Transisi status ----------------------------------------------
    status, antre_seller, _ = call(
        "GET", f"/seller/pesanan?status=PENDING&id_sesi={id_sesi}", token=buyer_token, org=org["id_organisasi"]
    )
    check("antrean seller", status == 200 and antre_seller["total"] >= 1)

    status, bayar, _ = call("POST", f"/seller/pesanan/{id_order}/bayar", token=buyer_token, org=org["id_organisasi"])
    check("konfirmasi bayar", status == 200 and bayar["status_pesanan"] == "PAID", str(bayar))

    status, siap, _ = call("POST", f"/seller/pesanan/{id_order}/siap", token=buyer_token, org=org["id_organisasi"])
    check("siap diambil", status == 200 and siap["status_pesanan"] == "READY_TO_PICKUP", str(siap))

    status, salah, _ = call(
        "POST",
        f"/seller/pesanan/{id_order}/selesai",
        token=buyer_token,
        org=org["id_organisasi"],
        body={"kode_pengambilan": "XXXXXX"},
    )
    check("kode salah ditolak", status == 422 and error_code(salah) == "KODE_SALAH", str(salah))

    status, selesai, _ = call(
        "POST",
        f"/seller/pesanan/{id_order}/selesai",
        token=buyer_token,
        org=org["id_organisasi"],
        body={"kode_pengambilan": kode},
    )
    check("selesai dengan kode benar", status == 200 and selesai["status_pesanan"] == "COMPLETED", str(selesai))

    # --- Batal PENDING mengembalikan kuota ----------------------------
    status, order2, _ = call(
        "POST",
        "/pesanan",
        token=buyer_token,
        body={
            "id_sesi": id_sesi,
            "metode_bayar": "QRIS",
            "items": [{"id_sesi_produk": sp1["id_sesi_produk"], "jumlah": 1}],
        },
    )
    check("pesanan kedua dibuat", status == 201)
    status, batal, _ = call("POST", f"/pesanan/{order2['id_pesanan']}/batal", token=buyer_token)
    check("buyer batal PENDING", status == 200 and batal["status_pesanan"] == "CANCELLED", str(batal))

    status, detail_sesi2, _ = call("GET", f"/sesi/{id_sesi}", token=buyer_token)
    sisa2 = next(i["kuota_sisa"] for i in detail_sesi2["produk"] if i["id_sesi_produk"] == sp1["id_sesi_produk"])
    check("kuota kembali setelah batal", sisa2 == 3, f"sisa={sisa2}")

    status, batal_lagi, _ = call("POST", f"/pesanan/{id_order}/batal", token=buyer_token)
    check("batal non-PENDING ditolak", status == 409 and error_code(batal_lagi) == "STATUS_TIDAK_VALID", str(batal_lagi))

    # --- PRE_ORDER dalam jendela --------------------------------------
    now = datetime.now(WIB)
    status, sesi_pre, _ = call(
        "POST",
        "/seller/sesi",
        token=buyer_token,
        org=org["id_organisasi"],
        body={
            "id_spot": spot_b["id_spot"],
            "tanggal_jualan": hari_ini,
            "jam_mulai": "00:00:00",
            "jam_selesai": "23:59:00",
            "items": [
                {
                    "id_produk": p3["id_produk"],
                    "kuota_awal": 3,
                    "buka_pesan_pada": (now - timedelta(hours=1)).isoformat(),
                    "tutup_pesan_pada": (now + timedelta(hours=1)).isoformat(),
                }
            ],
        },
    )
    check("seller buat sesi PRE_ORDER", status == 201, str(sesi_pre)[:300])
    sp_pre = sesi_pre["items"][0]

    status, order_pre, _ = call(
        "POST",
        "/pesanan",
        token=buyer_token,
        body={
            "id_sesi": sesi_pre["id_sesi"],
            "metode_bayar": "QRIS",
            "items": [{"id_sesi_produk": sp_pre["id_sesi_produk"], "jumlah": 1}],
        },
    )
    check("PRE_ORDER dalam jendela diterima", status == 201, str(order_pre)[:300])

    # --- PRE_ORDER di luar jendela ditolak ----------------------------
    status, sesi_tutup, _ = call(
        "POST",
        "/seller/sesi",
        token=buyer_token,
        org=org["id_organisasi"],
        body={
            "id_spot": spot_c["id_spot"],
            "tanggal_jualan": hari_ini,
            "jam_mulai": "01:00:00",
            "jam_selesai": "02:00:00",
            "items": [
                {
                    "id_produk": p3["id_produk"],
                    "kuota_awal": 3,
                    "buka_pesan_pada": (now - timedelta(hours=3)).isoformat(),
                    "tutup_pesan_pada": (now - timedelta(hours=2)).isoformat(),
                }
            ],
        },
    )
    check("seller buat sesi jendela lewat", status == 201, str(sesi_tutup)[:300])
    status, order_tutup, _ = call(
        "POST",
        "/pesanan",
        token=buyer_token,
        body={
            "id_sesi": sesi_tutup["id_sesi"],
            "metode_bayar": "QRIS",
            "items": [{"id_sesi_produk": sesi_tutup["items"][0]["id_sesi_produk"], "jumlah": 1}],
        },
    )
    check("PRE_ORDER di luar jendela ditolak", status == 409 and error_code(order_tutup) == "SESI_TIDAK_BUKA", str(order_tutup))

    # --- Kas + CSV -----------------------------------------------------
    status, kas, _ = call(
        "GET", f"/seller/kas?group=produk&dari={hari_ini}&sampai={hari_ini}",
        token=buyer_token, org=org["id_organisasi"],
    )
    omzet = float(kas["ringkasan"]["omzet"]) if status == 200 else 0
    check("kas danus menghitung COMPLETED", status == 200 and omzet >= 38000, f"omzet={omzet}")

    status, csv_text, headers = call(
        "GET", f"/seller/kas/export.csv?group=hari&dari={hari_ini}&sampai={hari_ini}",
        token=buyer_token, org=org["id_organisasi"], raw=True,
    )
    check("ekspor CSV", status == 200 and "text/csv" in headers.get("content-type", ""), str(headers)[:200])

    status, rekom, _ = call(
        "GET", f"/seller/rekomendasi-kuota?id_produk={p1['id_produk']}&id_spot={spot_a['id_spot']}&jam=0",
        token=buyer_token, org=org["id_organisasi"],
    )
    check("rekomendasi kuota", status == 200 and "saran_kuota" in rekom, str(rekom)[:200])

    # --- ETL + OLAP + benchmark ---------------------------------------
    status, etl, _ = call("POST", "/admin/etl/run", token=admin)
    check("ETL manual", status == 200 and etl.get("fakta_baris", 0) >= 1, str(etl)[:300])

    status, olap, _ = call(
        "GET", "/admin/olap?group_by=fakultas,organisasi&rollup=true", token=admin
    )
    check("OLAP ROLLUP", status == 200 and len(olap["data"]) >= 1, str(olap)[:300])
    check("OLAP ringkasan", float(olap["ringkasan"]["total_omzet"]) > 0, str(olap.get("ringkasan")))

    status, cube_like, _ = call("GET", "/admin/olap?group_by=fakultas,kuartal,kategori", token=admin)
    check("OLAP drill-down multidimensi", status == 200)

    status, drill, _ = call(
        "GET", "/admin/olap?group_by=universitas,fakultas,organisasi,produk", token=admin
    )
    check(
        "OLAP drill-down universitas -> produk",
        status == 200 and any(r.get("universitas") for r in drill.get("data", [])),
        str(drill)[:300],
    )

    status, harian, _ = call("GET", "/admin/olap?group_by=hari", token=admin)
    check("OLAP tren harian", status == 200 and len(harian.get("data", [])) >= 1)

    status, olap_cube, _ = call(
        "GET", "/admin/olap?group_by=fakultas,kuartal,kategori&cube=true", token=admin
    )
    grand_total = (
        any(
            row.get("fakultas") is None
            and row.get("kuartal") is None
            and row.get("kategori") is None
            for row in olap_cube.get("data", [])
        )
        if status == 200
        else False
    )
    check(
        "OLAP CUBE semua kombinasi",
        status == 200 and olap_cube.get("cube") is True and grand_total,
        str(olap_cube)[:300],
    )

    status, both, _ = call(
        "GET", "/admin/olap?group_by=fakultas&rollup=true&cube=true", token=admin
    )
    check(
        "rollup + cube bersamaan ditolak",
        status == 400 and error_code(both) == "VALIDASI_GAGAL",
        str(both),
    )

    status, heat, _ = call("GET", "/admin/olap/heatmap", token=admin)
    check("OLAP heatmap", status == 200 and isinstance(heat["data"], list))

    status, bench, _ = call(
        "POST", "/admin/benchmark",
        token=admin,
        body={"skenario": "radar_harian", "mode": "tanpa_indeks", "params": {"tanggal": hari_ini}},
    )
    check("benchmark tanpa indeks", status == 200 and len(bench.get("plan", [])) > 0, str(bench)[:200])

    status, bench2, _ = call(
        "POST", "/admin/benchmark",
        token=admin,
        body={"skenario": "sargability_buruk", "mode": "dengan_indeks", "params": {"tanggal": hari_ini}},
    )
    check("benchmark skenario sargability", status == 200 and bench2["waktu_ms"] >= 0)

    status, bench_bad, _ = call(
        "POST", "/admin/benchmark", token=admin, body={"skenario": "drop_table", "mode": "dengan_indeks"}
    )
    check("benchmark skenario asing ditolak", status == 400 and error_code(bench_bad) == "VALIDASI_GAGAL", str(bench_bad))

    # --- Otorisasi -----------------------------------------------------
    status, no_token, _ = call("GET", "/me")
    check("tanpa token -> 401", status == 401 and error_code(no_token) == "TIDAK_TERAUTENTIKASI", str(no_token))

    status, wrong_role, _ = call("GET", "/admin/users", token=buyer_token)
    check("seller buka admin -> 403", status == 403 and error_code(wrong_role) == "AKSES_DITOLAK", str(wrong_role))

    status, no_org, _ = call("GET", "/seller/produk", token=buyer_token)
    check("seller tanpa X-Organisasi-Id -> 400", status == 400 and error_code(no_org) == "VALIDASI_GAGAL", str(no_org))

    status, wrong_org, _ = call("GET", "/seller/produk", token=buyer_token, org=999999)
    check("seller organisasi asing -> 403", status == 403 and error_code(wrong_org) == "AKSES_DITOLAK", str(wrong_org))

    # --- Admin users ---------------------------------------------------
    status, users, _ = call("GET", f"/admin/users?q={nim}", token=admin)
    check("admin cari pengguna", status == 200 and users["total"] == 1, str(users)[:200])
    id_buyer = users["data"][0]["id_mahasiswa"]

    status, nonaktif, _ = call(
        "PATCH", f"/admin/users/{id_buyer}/aktif", token=admin, body={"is_aktif": False}
    )
    check("admin nonaktifkan akun", status == 200 and nonaktif["is_aktif"] is False)
    status, me_blocked, _ = call("GET", "/me", token=buyer_token)
    check("akun nonaktif ditolak", status == 401, str(me_blocked))
    call("PATCH", f"/admin/users/{id_buyer}/aktif", token=admin, body={"is_aktif": True})

    print()
    print(f"== Selesai: {PASS} OK, {FAIL} gagal ==")
    if FAILED_NAMES:
        print("Gagal:", ", ".join(FAILED_NAMES))
    return 0 if FAIL == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
