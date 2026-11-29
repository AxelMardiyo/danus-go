# DanusGo Backend (API `/api/v1`)

Backend FastAPI + PostgreSQL 16 untuk proyek DanusGo. Semua akses database memakai
**SQL mentah** lewat psycopg3 (tanpa ORM), sesuai PRD Bagian 11.

- Sumber kebenaran perilaku: `PRD.md` (terutama Bagian 6, 8, 9).
- Skema database: `db/01_schema.sql`, data warehouse: `db/06_dw_schema.sql`.
- Dokumentasi per endpoint: [`docs/API.md`](docs/API.md).
- Panduan setup, menjalankan, dan menguji untuk anggota tim: [`docs/PANDUAN.md`](docs/PANDUAN.md).
- Dokumen OpenAPI interaktif: `http://localhost:8000/docs`.

## Stack

| Komponen | Pilihan |
| --- | --- |
| Framework | FastAPI 0.115 |
| Driver DB | psycopg 3 + `psycopg_pool` |
| Autentikasi | JWT HS256 (`PyJWT`), password bcrypt (`bcrypt`) |
| Server | Uvicorn |
| Python | 3.12 |

Password hash dari `02_seed_master.sql` dibuat dengan `pgcrypto` (`crypt(..., gen_salt('bf'))`),
kompatibel dengan library `bcrypt`, jadi akun admin seed bisa langsung login.

## Struktur

```
backend/
├── Dockerfile
├── requirements.txt
├── app/
│   ├── main.py          # aplikasi, lifespan, scheduler, exception handler
│   ├── config.py        # environment
│   ├── db.py            # connection pool + helper query
│   ├── security.py      # hash password, JWT
│   ├── deps.py          # auth, role, konteks organisasi seller (BR-13)
│   ├── errors.py        # AppError + pemetaan SQLSTATE -> kode PRD 9.3
│   ├── schemas.py       # model body request
│   ├── services.py      # kode pengambilan, restore kuota, total
│   ├── jobs.py          # FR-X01 (kedaluwarsa) dan FR-X02 (penjadwal sesi)
│   └── routers/         # 15 router per domain
├── scripts/smoke_test.py
└── docs/API.md
```

## Menjalankan dengan Docker Compose

Dari root repo:

```bash
cp .env.example .env          # opsional, ubah JWT_SECRET
make up                       # nyalakan PostgreSQL (init 01, 02, 06)
make api                      # build + nyalakan backend di :8000
make api-logs                 # lihat log
```

Cek:

```bash
curl http://localhost:8000/health
curl http://localhost:8000/api/v1/master/fakultas   # butuh token, lihat di bawah
```

Login admin dev (dari `02_seed_master.sql`):

```bash
curl -s -X POST http://localhost:8000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"admin@danusgo.local","password":"admin12345"}'
```

Bila skema berubah, `make reset` lalu `make api` lagi.

## Menjalankan tanpa Docker (backend saja)

```bash
cd backend
python -m venv .venv && .venv/Scripts/activate    # Windows
pip install -r requirements.txt
set DATABASE_URL=postgresql://danusgo:danusgo_dev@localhost:5432/danusgo
uvicorn app.main:app --reload --port 8000
```

## Environment

| Variabel | Default | Arti |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://danusgo:danusgo_dev@localhost:5432/danusgo` | Koneksi PostgreSQL |
| `JWT_SECRET` | `ganti-di-env` | Kunci tanda tangan JWT; wajib diganti di luar laptop sendiri |
| `JWT_EXPIRE_MINUTES` | `720` | Umur token |
| `API_PREFIX` | `/api/v1` | Prefix seluruh endpoint |
| `DB_POOL_MIN` / `DB_POOL_MAX` | `1` / `10` | Ukuran pool koneksi |
| `SCHEDULER_ENABLED` | `true` | Aktifkan job latar |
| `SCHEDULER_INTERVAL` | `60` | Interval job (detik) |
| `TZ` | `Asia/Jakarta` | Zona waktu proses |

Sesi database juga dikunci `SET TIME ZONE 'Asia/Jakarta'`, sehingga semua
`TIMESTAMPTZ` dikembalikan dengan offset `+07:00`.

## Autentikasi dan otorisasi

- `Authorization: Bearer <JWT>` untuk semua endpoint kecuali `/auth/register` dan `/auth/login`.
- Isi token: `sub` (id_mahasiswa), `role`, `iat`, `exp`.
- Role di token hanya petunjuk awal. Setiap request memuat ulang pengguna dari database,
  jadi akun nonaktif langsung ditolak `401` dan perubahan role langsung berlaku.
- Endpoint `/seller/*` wajib menyertakan header `X-Organisasi-Id`. Backend memeriksa
  baris di tabel `seller` pada **setiap** request (BR-13).
- Akses:
  - `/radar`, `/sesi/*`, `/pesanan*` → BUYER dan SELLER.
  - `/pengajuan-seller` → BUYER saja.
  - `/seller/*` → SELLER yang terdaftar pada organisasi di header.
  - `/admin/*` → ADMIN.

## Peta endpoint

| Domain | Endpoint |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login` |
| Profil | `GET/PATCH /me` |
| Master | `GET /master/fakultas`, `/master/prodi`, `/master/spot`, `/master/organisasi` |
| Radar | `GET /radar`, `GET /sesi/{id}` |
| Pesanan | `POST /pesanan`, `GET /pesanan`, `GET /pesanan/{id}`, `POST /pesanan/{id}/batal` |
| Pengajuan | `POST/GET /pengajuan-seller` |
| Seller produk | `GET/POST /seller/produk`, `PATCH /seller/produk/{id}`, `POST/DELETE /seller/produk/{id}/varian`, `POST/DELETE /seller/produk/{id}/pickup` |
| Seller sesi | `GET/POST /seller/sesi`, `PATCH/DELETE /seller/sesi/{id}`, `POST /seller/sesi/{id}/buka`, `POST /seller/sesi/{id}/tutup` |
| Seller pesanan | `GET /seller/pesanan`, `POST /seller/pesanan/{id}/bayar`, `/siap`, `/selesai`, `/batal` |
| Seller kas | `GET /seller/kas`, `GET /seller/kas/export.csv`, `GET /seller/rekomendasi-kuota` |
| Admin pengajuan | `GET /admin/pengajuan-seller`, `POST .../{id}/setujui`, `POST .../{id}/tolak` |
| Admin master | `GET/POST /admin/fakultas`, `/admin/prodi`, `/admin/organisasi`, `/admin/spot`, `PATCH .../{id}` |
| Admin pengguna | `GET /admin/users`, `PATCH /admin/users/{id}/aktif` |
| Admin OLAP | `GET /admin/olap`, `GET /admin/olap/heatmap` |
| Admin operasional | `POST /admin/etl/run`, `POST /admin/benchmark` |

Detail body, respons, dan kode error ada di [`docs/API.md`](docs/API.md).

## Aturan bisnis yang ditegakkan

| Aturan | Implementasi |
| --- | --- |
| BR-01 pemesanan atomik | `app/routers/pesanan.py`: satu transaksi, `UPDATE ... WHERE kuota_sisa >= n`, 0 baris → `STOK_HABIS`, seluruh pesanan rollback |
| BR-02 harga dari DB | Harga diambil dari `produk_danus` saat insert detail, bukan dari body |
| BR-03 total dihitung | `v_total_pesanan` dan `services.hitung_total` |
| BR-04/05 detail konsisten | Trigger `fn_validasi_detail` di skema |
| BR-06 harga jual ≥ modal | CHECK database + validasi API |
| BR-07 sesi bentrok | EXCLUDE gist; SQLSTATE `23P01` → `SESI_BENTROK` |
| BR-08 tipe penjualan | `READY_STOCK` hanya saat OPEN; `PRE_ORDER` dalam jendela pesan |
| BR-09 kedaluwarsa 15 menit | Default kolom + job `expire_pending_orders` |
| BR-10/11 kuota dan SOLD_OUT | `restore_quota`, log `log_kuota`, `status_stok` otomatis |
| BR-12 persetujuan seller | Transaksi approve: pengajuan, `seller`, role pengguna |
| BR-13 otorisasi seller | `deps.seller_context` per request |
| BR-14 kas/OLAP hanya COMPLETED | Filter `status_pesanan = 'COMPLETED'` |
| BR-15 kode unik per sesi | Advisory lock per sesi + cek di transaksi + retry |
| BR-16 kolom waktu status | Diisi pada setiap transisi |
| BR-17 keranjang satu sesi | Satu `id_sesi` per pesanan, item divalidasi milik sesi |
| BR-18 rekomendasi hanya saran | Endpoint hanya membaca, tidak menulis kuota |
| BR-19 batas data per role | Filter `id_mahasiswa` / `id_organisasi` / admin |

## Job sistem

Satu task latar berjalan tiap `SCHEDULER_INTERVAL` detik (`app/jobs.py`):

1. **FR-X01** — `PENDING` dengan `kedaluwarsa_pada < now()` menjadi `CANCELLED`,
   kuota dikembalikan, `log_kuota` alasan `KEDALUWARSA`.
2. **FR-X02** — `UPCOMING → OPEN` saat jam mulai (jika sudah punya produk),
   `OPEN → CLOSED` saat jam selesai. Perbandingan memakai waktu lokal `Asia/Jakarta`.

## Uji

Smoke test menelusuri alur nyata lewat HTTP (stdlib, tanpa dependency tambahan):

```bash
make smoke
# atau dari host:
py backend/scripts/smoke_test.py
BASE_URL=http://localhost:8000 py backend/scripts/smoke_test.py
```

Yang diuji: login admin, CRUD master, registrasi buyer, pengajuan ganda, approve seller,
produk/varian/pickup, sesi bentrok, buka sesi, radar, pesanan multi-item, overselling,
item duplikat, transisi status lengkap, kode salah, batal + kuota kembali, PRE_ORDER
dalam/di luar jendela, kas + CSV, rekomendasi kuota, ETL, OLAP ROLLUP/CUBE, heatmap,
benchmark, dan matriks otorisasi.

Uji konkurensi K1 (200 pesanan serentak ke kuota 50):

```bash
make concurrency
# atau:
python backend/scripts/concurrency_test.py
CONCURRENCY=200 QUOTA=50 python backend/scripts/concurrency_test.py
```

Harapan: tepat 50 pesanan berhasil, 150 `STOK_HABIS`, `kuota_sisa = 0`,
`status_stok = SOLD_OUT`, dan 50 kode pengambilan unik.

## Catatan implementasi

- `db/03_queries.sql` tetap menjadi artefak akademik (fungsi `sp_buat_pesanan` satu item).
  Backend memakai logika transaksi yang sama tetapi mendukung **multi-item** dalam satu
  pesanan, sehingga konsistensi tetap dijaga di database/transaksi (PRD Bagian 0 butir 5).
- OLAP mendukung `GROUP BY`, `ROLLUP`, dan `CUBE` (parameter `cube=true`). CUBE wajib
  Bab 13; parameter ini melengkapi kontrak endpoint 9.2 yang hanya menyebut `rollup`.
- Kode pengambilan memakai alfabet tanpa karakter ambigu (`I`, `O`, `0`, `1`).
- `limit` dipaginasi maksimal 50 sesuai PRD 9.1; nilai lebih besar dipotong ke 50.
- `GET /health` adalah endpoint operasional (healthcheck container), di luar kontrak API PRD.
- Error tak terduga memakai `500 KESALAHAN_INTERNAL` sebagai fallback; kode error lain
  persis mengikuti PRD 9.3.
