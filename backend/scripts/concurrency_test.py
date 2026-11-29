#!/usr/bin/env python3
"""Uji konkurensi K1: N pesanan serentak ke satu produk berkuota M.

Membuktikan BR-01: tepat M pesanan berhasil, sisanya STOK_HABIS,
kuota_sisa = 0, tidak ada nilai negatif, dan kode pengambilan unik.

Jalankan:
    python scripts/concurrency_test.py
    CONCURRENCY=200 QUOTA=50 python scripts/concurrency_test.py
    BASE_URL=http://localhost:8000 python scripts/concurrency_test.py
"""

from __future__ import annotations

import json
import os
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date

BASE = os.getenv("BASE_URL", "http://localhost:8000").rstrip("/")
API = os.getenv("API_PREFIX", "/api/v1")
TOTAL = int(os.getenv("CONCURRENCY", "200"))
KUOTA = int(os.getenv("QUOTA", "50"))
SUFFIX = str(int(time.time()))[-6:]


def call(method: str, path: str, token=None, body=None, org=None):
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
        with urllib.request.urlopen(req, timeout=180) as resp:
            content = resp.read().decode("utf-8")
            return resp.status, (json.loads(content) if content else None)
    except urllib.error.HTTPError as exc:
        content = exc.read().decode("utf-8")
        try:
            return exc.code, json.loads(content)
        except json.JSONDecodeError:
            return exc.code, content
    except Exception as exc:  # noqa: BLE001
        return 0, {"exception": str(exc)}


def error_code(payload) -> str | None:
    if isinstance(payload, dict):
        return (payload.get("error") or {}).get("code")
    return None


def siapkan_data() -> dict:
    status, login = call(
        "POST", "/auth/login",
        body={"identifier": "admin@danusgo.local", "password": "admin12345"},
    )
    if status != 200:
        raise SystemExit(f"Login admin gagal: {status} {login}")
    admin = login["access_token"]

    _, fakultas = call("GET", "/master/fakultas", token=admin)
    teknik = next((f for f in fakultas if f["nama_fakultas"] == "Teknik"), fakultas[0])

    status, spot = call(
        "POST", "/admin/spot", token=admin,
        body={"id_fakultas": teknik["id_fakultas"], "nama_spot": f"Spot Konkuren {SUFFIX}"},
    )
    if status != 201:
        raise SystemExit(f"Buat spot gagal: {status} {spot}")

    status, org = call(
        "POST", "/admin/organisasi", token=admin,
        body={
            "nama_organisasi": f"Org Konkuren {SUFFIX}",
            "nama_proker": "Uji K1",
            "id_fakultas_induk": teknik["id_fakultas"],
            "rekening_tujuan": "0000000000",
        },
    )
    if status != 201:
        raise SystemExit(f"Buat organisasi gagal: {status} {org}")

    _, prodi = call("GET", "/master/prodi", token=admin)
    nim = f"K1{SUFFIX}"
    email = f"k1{SUFFIX}@danusgo.local"
    status, buyer = call(
        "POST", "/auth/register",
        body={
            "nim": nim, "nama": f"Uji K1 {SUFFIX}", "email": email,
            "no_hp": "081200000000", "id_prodi": prodi[0]["id_prodi"],
            "password": "rahasia123",
        },
    )
    if status != 201:
        raise SystemExit(f"Register gagal: {status} {buyer}")

    _, login_buyer = call(
        "POST", "/auth/login", body={"identifier": email, "password": "rahasia123"}
    )
    token = login_buyer["access_token"]

    status, pengajuan = call(
        "POST", "/pengajuan-seller", token=token,
        body={"id_organisasi": org["id_organisasi"], "alasan": "Uji konkurensi K1"},
    )
    if status != 201:
        raise SystemExit(f"Pengajuan gagal: {status} {pengajuan}")
    status, _ = call(
        "POST", f"/admin/pengajuan-seller/{pengajuan['id_pengajuan']}/setujui", token=admin
    )
    if status != 200:
        raise SystemExit(f"Approve gagal: {status}")

    status, produk = call(
        "POST", "/seller/produk", token=token, org=org["id_organisasi"],
        body={
            "nama_produk": f"Produk K1 {SUFFIX}",
            "kategori": "MAKANAN_BERAT",
            "harga_modal": 1000,
            "harga_jual": 2000,
            "tipe_penjualan": "READY_STOCK",
        },
    )
    if status != 201:
        raise SystemExit(f"Buat produk gagal: {status} {produk}")

    status, sesi = call(
        "POST", "/seller/sesi", token=token, org=org["id_organisasi"],
        body={
            "id_spot": spot["id_spot"],
            "tanggal_jualan": date.today().isoformat(),
            "jam_mulai": "00:00:00",
            "jam_selesai": "23:59:00",
            "items": [{"id_produk": produk["id_produk"], "kuota_awal": KUOTA}],
        },
    )
    if status != 201:
        raise SystemExit(f"Buat sesi gagal: {status} {sesi}")
    status, _ = call(
        "POST", f"/seller/sesi/{sesi['id_sesi']}/buka", token=token, org=org["id_organisasi"]
    )
    if status != 200:
        raise SystemExit(f"Buka sesi gagal: {status}")

    return {
        "token": token,
        "id_organisasi": org["id_organisasi"],
        "id_sesi": sesi["id_sesi"],
        "id_sesi_produk": sesi["items"][0]["id_sesi_produk"],
    }


def kirim_pesanan(ctx: dict) -> tuple[int, str | None, str | None]:
    status, payload = call(
        "POST", "/pesanan", token=ctx["token"],
        body={
            "id_sesi": ctx["id_sesi"],
            "metode_bayar": "CASH_COD",
            "items": [{"id_sesi_produk": ctx["id_sesi_produk"], "jumlah": 1}],
        },
    )
    kode = payload.get("kode_pengambilan") if isinstance(payload, dict) else None
    return status, error_code(payload), kode


def main() -> int:
    print(f"== Uji konkurensi K1: {TOTAL} request serentak, kuota {KUOTA} ==")
    ctx = siapkan_data()
    print(f"   sesi={ctx['id_sesi']} sesi_produk={ctx['id_sesi_produk']}")

    mulai = time.perf_counter()
    with ThreadPoolExecutor(max_workers=TOTAL) as executor:
        hasil = list(executor.map(kirim_pesanan, [ctx] * TOTAL))
    durasi = time.perf_counter() - mulai

    sukses = [h for h in hasil if h[0] == 201]
    stok_habis = [h for h in hasil if h[0] == 409 and h[1] == "STOK_HABIS"]
    lain = [h for h in hasil if h[0] not in (201,) and not (h[0] == 409 and h[1] == "STOK_HABIS")]
    kode = [h[2] for h in sukses if h[2]]

    _, detail = call("GET", f"/sesi/{ctx['id_sesi']}", token=ctx["token"])
    produk = next(
        (p for p in detail.get("produk", []) if p["id_sesi_produk"] == ctx["id_sesi_produk"]),
        {},
    )
    sisa = produk.get("kuota_sisa")
    status_stok = produk.get("status_stok")

    print(f"   durasi total      : {durasi:.2f} s")
    print(f"   sukses (201)      : {len(sukses)}")
    print(f"   STOK_HABIS (409)  : {len(stok_habis)}")
    print(f"   respons lain      : {len(lain)}")
    print(f"   kode unik         : {len(set(kode))} dari {len(kode)}")
    print(f"   kuota_sisa akhir  : {sisa} ({status_stok})")

    gagal = []
    if len(sukses) != KUOTA:
        gagal.append(f"sukses {len(sukses)} != {KUOTA}")
    if len(stok_habis) != TOTAL - KUOTA:
        gagal.append(f"STOK_HABIS {len(stok_habis)} != {TOTAL - KUOTA}")
    if lain:
        gagal.append(f"{len(lain)} respons tak terduga, contoh: {lain[0]}")
    if len(set(kode)) != len(kode):
        gagal.append("ada kode pengambilan duplikat")
    if sisa != 0:
        gagal.append(f"kuota_sisa {sisa} != 0")
    if status_stok != "SOLD_OUT":
        gagal.append(f"status_stok {status_stok} != SOLD_OUT")

    if gagal:
        print("\n[GAGAL] " + "; ".join(gagal))
        return 1
    print("\n[OK] Tidak ada overselling, kuota tepat habis, kode unik.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
