# Panduan Setup, Menjalankan, dan Menguji Backend DanusGo

Panduan ini untuk anggota tim yang baru clone repo dan ingin menjalankan backend
sampai bisa dipakai demo. Semua perintah diuji di Windows (Git Bash/PowerShell)
dengan Docker Desktop. Di Linux/macOS hampir sama, hanya beda cara menyalin `.env`.

> **Penting:** backend ada di branch `andraenak`, belum di `main`. Kalau `git checkout main`
> lalu folder `backend/` hanya berisi `.gitkeep`, berarti branch-nya belum diambil.

---

## 0. Jalur cepat (5 perintah)

Kalau semua prasyarat sudah ada:

```bash
git clone https://github.com/AxelMardiyo/danus-go.git
cd danus-go
git checkout andraenak
cp .env.example .env
docker compose up -d db
docker compose up -d --build backend
curl http://localhost:8000/health
```

Hasil yang diharapkan: `{"status":"ok"}`.
Lalu buka `http://localhost:8000/docs`.

---

## 1. Prasyarat

| Kebutuhan | Versi | Wajib? | Catatan |
| --- | --- | --- | --- |
| Docker Desktop (Windows/macOS) atau Docker Engine (Linux) | Compose v2 | Ya | Harus **running**, bukan cuma terpasang |
| Git | 2.x | Ya | |
| GNU Make | 4.x | Tidak | `make up` hanya jalan bila Make terpasang. Windows biasanya belum punya → pakai `docker compose` langsung |
| Python | 3.10+ (disarankan 3.12) | Tidak | Hanya untuk menjalankan smoke test dari host |
| `curl` | — | Tidak | Untuk uji manual; PowerShell bisa pakai `Invoke-RestMethod` |

Cek cepat:

```bash
docker --version
docker compose version
git --version
```

Kalau `make --version` gagal, abaikan — semua perintah di panduan ini punya padanan
`docker compose` langsung.

---

## 2. Ambil kode dan pilih branch

```bash
git clone https://github.com/AxelMardiyo/danus-go.git
cd danus-go
git checkout andraenak
git pull
```

Kalau `git checkout andraenak` gagal (`pathspec did not match`), berarti branch
belum di-push. Yang punya repo menjalankan sekali:

```bash
git push -u origin andraenak
```

Cek isi folder backend:

```bash
ls backend
# harus ada: Dockerfile, requirements.txt, app/, docs/, scripts/
```

---

## 3. Konfigurasi `.env`

```bash
cp .env.example .env
```

PowerShell:

```powershell
Copy-Item .env.example .env
```

Buka `.env` dan ganti `JWT_SECRET`. Contoh membuat nilai acak:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Isi `.env` yang dipakai:

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `DB_USER` | `danusgo` | User PostgreSQL |
| `DB_PASSWORD` | `danusgo_dev` | Password PostgreSQL |
| `DB_NAME` | `danusgo` | Nama database |
| `DB_PORT` | `5432` | Port host untuk DB; ubah bila bentrok |
| `JWT_SECRET` | `ganti-di-env` | **Wajib diganti** |
| `JWT_EXPIRE_MINUTES` | `720` | Umur token (menit) |
| `API_PORT` | `8000` | Port host untuk API |
| `SCHEDULER_ENABLED` | `true` | Job kedaluwarsa & penjadwal sesi |
| `SCHEDULER_INTERVAL` | `60` | Interval job (detik) |
| `PGADMIN_EMAIL` / `PGADMIN_PASSWORD` / `PGADMIN_PORT` | admin / admin / 5050 | Profil `tools`, opsional |

`.env` sudah masuk `.gitignore`. **Jangan commit.**

---

## 4. Jalankan database

```bash
docker compose up -d db
docker compose ps
```

Tunggu kolom `STATUS` menjadi `Up ... (healthy)` (biasanya 5–15 detik).

Saat volume data masih kosong, PostgreSQL otomatis menjalankan:

1. `db/01_schema.sql` — DDL, partisi bulanan, trigger, view
2. `db/02_seed_master.sql` — fakultas, prodi, 2 spot, akun admin dev
3. `db/06_dw_schema.sql` — skema `dw` + dimensi waktu/jam

Cek tabel:

```bash
docker compose exec db psql -U danusgo -d danusgo -c "\dt"
docker compose exec db psql -U danusgo -d danusgo -c "\dt dw.*"
```

Init **tidak** berjalan ulang bila volume sudah ada. Kalau `01_schema.sql` berubah,
lakukan reset (lihat bagian 8).

Opsional, GUI database:

```bash
docker compose --profile tools up -d pgadmin
# http://localhost:5050
```

---

## 5. Jalankan backend

```bash
docker compose up -d --build backend
docker compose ps
```

Tunggu `danusgo-backend` berstatus `Up ... (healthy)`. Kalau masih `health: starting`,
tunggu ±20 detik.

Verifikasi:

```bash
curl http://localhost:8000/health
# {"status":"ok"}
```

- Swagger UI: `http://localhost:8000/docs`
- OpenAPI JSON: `http://localhost:8000/openapi.json`
- Base API: `http://localhost:8000/api/v1`

Lihat log:

```bash
docker compose logs -f backend
```

Hentikan backend saja (DB tetap jalan):

```bash
docker compose stop backend
```

Hentikan semuanya tanpa menghapus data:

```bash
docker compose down
```

---

## 6. Verifikasi manual dengan curl

### 6.1 Login admin

```bash
curl -s -X POST http://localhost:8000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"admin@danusgo.local","password":"admin12345"}'
```

Simpan token (Git Bash):

```bash
TOKEN=$(curl -s -X POST http://localhost:8000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"admin@danusgo.local","password":"admin12345"}' \
  | python -c "import sys,json; print(json.load(sys.stdin)['access_token'])")
echo "$TOKEN"
```

PowerShell:

```powershell
$body = '{"identifier":"admin@danusgo.local","password":"admin12345"}'
$login = Invoke-RestMethod -Method Post `
  -Uri http://localhost:8000/api/v1/auth/login `
  -ContentType 'application/json' -Body $body
$token = $login.access_token
```

### 6.2 Panggil endpoint terlindungi

Git Bash:

```bash
curl -s http://localhost:8000/api/v1/master/fakultas \
  -H "Authorization: Bearer $TOKEN"
```

PowerShell:

```powershell
Invoke-RestMethod -Uri http://localhost:8000/api/v1/master/fakultas `
  -Headers @{ Authorization = "Bearer $token" }
```

### 6.3 Pastikan proteksi jalan

```bash
curl -i http://localhost:8000/api/v1/me
# HTTP/1.1 401 Unauthorized
# {"error":{"code":"TIDAK_TERAUTENTIKASI","message":"Token hilang atau kedaluwarsa"}}
```

Akun dev:

| Peran | Login | Password |
| --- | --- | --- |
| ADMIN | `admin@danusgo.local` atau NIM `ADMIN001` | `admin12345` |

Akun BUYER/SELLER dibuat lewat `POST /auth/register` dan alur pengajuan seller.
**Ganti password admin sebelum dipakai di luar laptop sendiri.**

---

## 7. Menjalankan backend tanpa Docker (mode pengembangan)

Cocok kalau ingin `--reload` saat mengubah kode. Database tetap dari Docker.

```bash
docker compose up -d db

cd backend
python -m venv .venv
# Windows Git Bash:
source .venv/Scripts/activate
# Linux/macOS:
# source .venv/bin/activate

pip install -r requirements.txt
```

Set koneksi database (Windows Git Bash):

```bash
export DATABASE_URL="postgresql://danusgo:danusgo_dev@localhost:5432/danusgo"
export JWT_SECRET="ganti-dengan-string-acak"
```

PowerShell:

```powershell
$env:DATABASE_URL = "postgresql://danusgo:danusgo_dev@localhost:5432/danusgo"
$env:JWT_SECRET   = "ganti-dengan-string-acak"
```

Jalankan:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Kalau port 8000 sudah dipakai container, hentikan dulu backend container:

```bash
docker compose stop backend
```

---

## 8. Menguji backend

### 8.1 Smoke test otomatis (disarankan)

Cara paling cepat membuktikan semuanya jalan. Jalankan **di dalam container**
(tidak perlu Python di host):

```bash
docker compose exec -T backend python scripts/smoke_test.py
```

Atau dari host:

```bash
cd backend
python scripts/smoke_test.py
# Windows: py scripts/smoke_test.py
```

Atau lewat Make (bila GNU Make tersedia):

```bash
make smoke
```

Hasil sukses:

```
== Selesai: 71 OK, 0 gagal ==
```

Yang diuji (66 pemeriksaan):

- login admin, CRUD fakultas/spot/organisasi
- registrasi buyer, login, `GET/PATCH /me`
- pengajuan seller, penolakan pengajuan ganda, approve admin, role berubah
- produk + varian + pickup, validasi harga jual ≥ modal
- sesi, sesi bentrok (409 `SESI_BENTROK`), buka sesi
- radar dan detail sesi
- pesanan multi-item, kuota terpotong, overselling (409 `STOK_HABIS`), item duplikat
- transisi `PENDING → PAID → READY_TO_PICKUP → COMPLETED`, kode salah (422)
- batal `PENDING` dan kuota kembali, batal non-PENDING ditolak
- PRE_ORDER dalam jendela diterima, di luar jendela ditolak
- kas + ekspor CSV + rekomendasi kuota
- ETL, OLAP ROLLUP/CUBE, tren harian, drill-down universitas → produk, heatmap, benchmark
- matriks otorisasi 401/403 dan header `X-Organisasi-Id`

Catatan:
- Setiap run membuat data uji baru dengan nama/NIM/email unik (suffix waktu), jadi
  aman dijalankan berulang di database yang sama.
- Smoke test mengasumsikan akun admin seed ada. Kalau database pernah direset tanpa
  `02_seed_master.sql`, login admin akan gagal.
- Bila baru pertama kali, pastikan `docker compose ps` menunjukkan backend `healthy`.

### 8.2 Uji manual satu alur

Untuk mencoba sendiri, ikuti urutan ini. Body lengkap tiap endpoint ada di
[`API.md`](API.md).

1. **Register buyer**

```bash
curl -s -X POST http://localhost:8000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"nim":"2210512999","nama":"Tes Manual","email":"tes.manual@kampus.ac.id","no_hp":"081200000001","id_prodi":1,"password":"rahasia123"}'
```

2. **Login buyer** → simpan `access_token`.
3. **Ajukan seller** (`POST /pengajuan-seller`) dengan `id_organisasi` yang ada.
4. **Approve** sebagai admin (`POST /admin/pengajuan-seller/{id}/setujui`).
5. **Buat produk** (`POST /seller/produk`) dengan header `X-Organisasi-Id`.
6. **Buat sesi** (`POST /seller/sesi`) hari ini, lalu **buka** (`POST /seller/sesi/{id}/buka`).
7. **Pesan** (`POST /pesanan`) sebagai buyer.
8. **Proses** sebagai seller: `/bayar`, `/siap`, `/selesai` (butuh `kode_pengambilan`).
9. **Cek kas** (`GET /seller/kas`) dan **ETL/OLAP** sebagai admin.

Kalau langkah manual terasa panjang, jalankan smoke test lalu baca
`backend/scripts/smoke_test.py` — isinya urutan yang sama dalam bentuk kode.

### 8.3 Uji job sistem (FR-X01 dan FR-X02)

Job berjalan otomatis tiap `SCHEDULER_INTERVAL` detik. Untuk menguji langsung tanpa
menunggu, jalankan fungsi job di dalam container.

**FR-X01 — pesanan kedaluwarsa.** Siapkan satu pesanan `PENDING`, lalu:

```bash
docker compose exec db psql -U danusgo -d danusgo -c \
  "UPDATE pesanan_danus SET kedaluwarsa_pada = waktu_pesan + interval '1 second' WHERE id_pesanan = <ID>;"

docker compose exec backend python -c "from app.db import open_pool, close_pool; open_pool(); from app.jobs import run_system_jobs; print(run_system_jobs()); close_pool()"
```

Periksa:

```bash
docker compose exec db psql -U danusgo -d danusgo -c \
  "SELECT status_pesanan FROM pesanan_danus WHERE id_pesanan = <ID>;"
docker compose exec db psql -U danusgo -d danusgo -c \
  "SELECT delta, alasan FROM log_kuota WHERE id_pesanan = <ID> ORDER BY id_log DESC LIMIT 1;"
```

Harapan: status `CANCELLED`, kuota bertambah, log `KEDALUWARSA`.

**FR-X02 — penjadwal sesi.** Buat sesi `UPCOMING` yang jam mulainya sudah lewat,
lalu jalankan job yang sama. Harapan: `sesi_dibuka` berisi id sesi dan statusnya
menjadi `OPEN`. Setelah jam selesai lewat, job berikutnya menutupnya (`CLOSED`).

### 8.4 Cek database langsung

```bash
docker compose exec db psql -U danusgo -d danusgo
```

Kueri yang sering dipakai:

```sql
-- ringkasan status pesanan
SELECT status_pesanan, count(*) FROM pesanan_danus GROUP BY 1 ORDER BY 1;

-- kuota vs log (harus konsisten)
SELECT sp.id_sesi_produk, sp.kuota_awal, sp.kuota_sisa,
       sp.kuota_awal - sp.kuota_sisa AS terpakai,
       COALESCE(SUM(l.delta), 0) AS total_delta_log
  FROM sesi_produk sp
  LEFT JOIN log_kuota l ON l.id_sesi_produk = sp.id_sesi_produk
 GROUP BY sp.id_sesi_produk, sp.kuota_awal, sp.kuota_sisa
 ORDER BY sp.id_sesi_produk;

-- isi data warehouse
SELECT count(*) FROM dw.fakta_penjualan_danus;

-- sesi hari ini
SELECT id_sesi, status_sesi, jam_mulai, jam_selesai
  FROM sesi_jualan
 WHERE tanggal_jualan = (now() AT TIME ZONE 'Asia/Jakarta')::date
 ORDER BY jam_mulai;
```

Keluar dari psql: `\q`.

---

### 8.5 Uji konkurensi K1 (200 pesanan serentak)

Membuktikan BR-01 di bawah beban: kuota 50, 200 request bersamaan, harus tepat 50
yang berhasil dan tidak ada kuota negatif.

```bash
docker compose exec -T backend python scripts/concurrency_test.py
```

Atau dari host:

```bash
cd backend
python scripts/concurrency_test.py
# Windows: py scripts/concurrency_test.py
```

Atur jumlah request dan kuota:

```bash
CONCURRENCY=200 QUOTA=50 python scripts/concurrency_test.py
```

Keluaran yang diharapkan:

```
== Uji konkurensi K1: 200 request serentak, kuota 50 ==
   sukses (201)      : 50
   STOK_HABIS (409)  : 150
   respons lain      : 0
   kode unik         : 50 dari 50
   kuota_sisa akhir  : 0 (SOLD_OUT)

[OK] Tidak ada overselling, kuota tepat habis, kode unik.
```

Skrip membuat data uji baru (organisasi, spot, buyer, produk, sesi) setiap run,
jadi aman diulang. Exit code `1` bila ada overselling atau kode duplikat.

---

## 9. Reset dan bersihkan

| Tujuan | Perintah | Data hilang? |
| --- | --- | --- |
| Hentikan container (container tetap ada) | `docker compose stop` | Tidak |
| Hentikan + hapus container & jaringan | `docker compose down` | Tidak (volume tetap) |
| **Bangun ulang database dari nol** | `docker compose down -v` lalu `docker compose up -d db` lalu `docker compose up -d --build backend` | **Ya, semua data** |
| Hapus image backend lama | `docker compose build --no-cache backend` | Tidak |

Setelah `down -v`, init `01/02/06` berjalan lagi otomatis. Data smoke test dan data
demo ikut hilang.

---

## 10. Troubleshooting

| Gejala | Penyebab | Solusi |
| --- | --- | --- |
| `failed to connect to the docker API` / `docker_engine` tidak ada | Docker Desktop belum jalan | Nyalakan Docker Desktop, tunggu sampai ikon hijau |
| `port is already allocated` saat `up` | Port 5432/8000 dipakai proses lain | Ubah `DB_PORT` / `API_PORT` di `.env`, lalu `docker compose up -d` |
| Backend `restarting` atau `unhealthy` | Gagal konek DB / error startup | `docker compose logs --tail=100 backend` |
| Log: `relation "..." does not exist` | Volume lama, skema baru belum dimuat | `docker compose down -v` lalu nyalakan ulang |
| Login admin `401` | `02_seed_master.sql` tidak jalan (volume sudah ada sebelumnya) | Reset volume, atau buat akun admin manual |
| `make: command not found` | GNU Make tidak terpasang (umum di Windows) | Pakai perintah `docker compose` di panduan ini |
| `psql: FATAL: password authentication failed` | `DB_USER`/`DB_NAME` tidak cocok dengan `.env` | Pakai `-U danusgo -d danusgo`, atau sesuaikan `.env` |
| Smoke test gagal di `health` | Backend belum siap | Tunggu `docker compose ps` menunjukkan `healthy`, ulangi |
| `401 TIDAK_TERAUTENTIKASI` padahal baru login | Token kedaluwarsa / `JWT_SECRET` berubah | Login ulang, ambil token baru |
| `403 AKSES_DITOLAK` di `/seller/*` | Bukan seller organisasi itu, atau header salah | Pastikan pengajuan sudah di-approve dan `X-Organisasi-Id` benar |
| `400 VALIDASI_GAGAL` "Header X-Organisasi-Id wajib diisi" | Lupa header di endpoint seller | Tambahkan `X-Organisasi-Id` |
| `409 SESI_BENTROK` saat buat sesi | Jam tumpang tindih di spot yang sama | Ganti spot atau jam |
| `409 STOK_HABIS` saat pesan | Kuota tidak cukup | Tambah kuota lewat `PATCH /seller/sesi/{id}` |
| Warning `LF will be replaced by CRLF` saat commit | Normal di Windows | Tidak perlu ditindaklanjuti |
| `docker compose config` error | Indentasi YAML rusak | Perbaiki `docker-compose.yml`, jalankan `docker compose config -q` |

Cek kesehatan menyeluruh:

```bash
docker compose ps
docker compose logs --tail=50 db
docker compose logs --tail=50 backend
curl -s http://localhost:8000/health
```

---

## 11. Alur kerja tim (git)

1. Jangan bekerja langsung di `main`.
2. Selalu tarik perubahan terbaru sebelum mulai:
   ```bash
   git checkout andraenak
   git pull
   ```
3. Buat branch untuk fitur kecil:
   ```bash
   git checkout -b fitur/nama-singkat
   ```
4. Commit hanya file yang relevan. Jangan commit `.env`, `__pycache__`, `.venv`.
5. Push branch dan buat pull request:
   ```bash
   git push -u origin fitur/nama-singkat
   ```
6. Sebelum PR, jalankan minimal:
   ```bash
   docker compose config -q
   docker compose exec -T backend python scripts/smoke_test.py
   ```

File yang sering bentrok: `docker-compose.yml`, `Makefile`, `README.md`,
`backend/requirements.txt`. Selesaikan konflik manual, jangan `git checkout --ours`
membabi buta.

---

## 12. Peta file penting

| File | Isi |
| --- | --- |
| `docker-compose.yml` | Service `db`, `backend`, profil `pgadmin` |
| `.env.example` | Template konfigurasi |
| `db/01_schema.sql` | Skema operasional, partisi, trigger, view |
| `db/02_seed_master.sql` | Master awal + akun admin dev |
| `db/06_dw_schema.sql` | Skema data warehouse |
| `backend/Dockerfile` | Image backend |
| `backend/requirements.txt` | Dependency Python |
| `backend/app/main.py` | Aplikasi, router, scheduler, error handler |
| `backend/app/deps.py` | Auth, role, `X-Organisasi-Id` |
| `backend/app/errors.py` | Pemetaan error ke kode PRD |
| `backend/app/routers/` | 15 router per domain |
| `backend/scripts/smoke_test.py` | Uji alur end-to-end |
| `backend/docs/API.md` | Referensi tiap endpoint |
| `backend/README.md` | Ringkasan teknis backend |

---

## 13. Checklist onboarding

- [ ] Docker Desktop jalan
- [ ] `git checkout andraenak`
- [ ] `.env` dibuat dan `JWT_SECRET` diganti
- [ ] `docker compose up -d db` → `healthy`
- [ ] `docker compose up -d --build backend` → `healthy`
- [ ] `curl http://localhost:8000/health` → `{"status":"ok"}`
- [ ] `http://localhost:8000/docs` terbuka
- [ ] Login admin berhasil
- [ ] `docker compose exec -T backend python scripts/smoke_test.py` → `71 OK, 0 gagal`
- [ ] `docker compose exec -T backend python scripts/concurrency_test.py` → 50 sukses, 150 `STOK_HABIS`
- [ ] Bisa membaca hasil di `docker compose logs backend`

Kalau semua tercentang, backend siap dipakai untuk demo dan pengembangan frontend.

---

## 14. Referensi

- `PRD.md` — sumber kebenaran perilaku dan endpoint
- `backend/README.md` — ringkasan arsitektur dan aturan bisnis
- `backend/docs/API.md` — kontrak request/response
- `http://localhost:8000/docs` — Swagger interaktif
