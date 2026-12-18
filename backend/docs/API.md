# Referensi API DanusGo

Base URL: `http://localhost:8000/api/v1`
Dokumen interaktif: `http://localhost:8000/docs` (Swagger UI).

## Konvensi

| Aspek | Aturan |
| --- | --- |
| Autentikasi | `Authorization: Bearer <JWT>` |
| Otorisasi seller | Header `X-Organisasi-Id` wajib di semua `/seller/*` |
| Konten | `Content-Type: application/json` |
| Waktu | ISO 8601 dengan offset, mis. `2026-11-29T10:30:00+07:00` |
| Paginasi | `?page=1&limit=20`, `limit` maksimal 50 |
| Bentuk paginasi | `{ "data": [...], "page": 1, "total": 42 }` |
| Bentuk error | `{ "error": { "code": "STOK_HABIS", "message": "..." } }` |

### Kode error (PRD 9.3)

| HTTP | code | Kapan |
| --- | --- | --- |
| 400 | `VALIDASI_GAGAL` | Body/parameter tidak valid, duplikat, harga jual < modal |
| 401 | `TIDAK_TERAUTENTIKASI` | Token hilang/kedaluwarsa, akun nonaktif, login gagal |
| 403 | `AKSES_DITOLAK` | Role salah atau bukan seller organisasi tersebut |
| 404 | `TIDAK_DITEMUKAN` | Data tidak ada atau bukan milik pengguna |
| 409 | `STOK_HABIS` | Kuota tidak mencukupi |
| 409 | `SESI_TIDAK_BUKA` | Sesi bukan OPEN / di luar jendela PRE_ORDER |
| 409 | `STATUS_TIDAK_VALID` | Transisi status atau operasi tidak diizinkan |
| 409 | `SESI_BENTROK` | Jadwal tumpang tindih di spot yang sama |
| 409 | `PENGAJUAN_GANDA` | Sudah ada pengajuan PENDING untuk organisasi itu |
| 422 | `KODE_SALAH` | Kode pengambilan tidak cocok |
| 500 | `KESALAHAN_INTERNAL` | Fallback kesalahan tak terduga (di luar daftar PRD) |

---

## 1. Autentikasi

### POST `/auth/register`

Publik. Akun selalu dibuat sebagai `BUYER`.

```json
{
  "nim": "2210512001",
  "nama": "Andra",
  "email": "andra@kampus.ac.id",
  "no_hp": "081234567890",
  "id_prodi": 1,
  "password": "rahasia123"
}
```

Respons `201`:

```json
{ "id_mahasiswa": 12, "nim": "2210512001", "nama": "Andra", "email": "andra@kampus.ac.id", "role": "BUYER" }
```

Error: `400 VALIDASI_GAGAL` (id_prodi tidak ada, nim/email sudah dipakai).

### POST `/auth/login`

Publik. `identifier` boleh email atau NIM; bisa juga memakai field `email` / `nim`.

```json
{ "identifier": "andra@kampus.ac.id", "password": "rahasia123" }
```

Respons `200`:

```json
{
  "access_token": "eyJ...",
  "token_type": "bearer",
  "expires_in": 43200,
  "user": { "id_mahasiswa": 12, "nim": "2210512001", "nama": "Andra", "email": "...", "role": "BUYER" }
}
```

Error: `401 TIDAK_TERAUTENTIKASI` dengan pesan generik bila gagal atau akun nonaktif.

---

## 2. Profil

### GET `/me`

Butuh login. Mengembalikan data pengguna, prodi, dan daftar organisasi tempat ia seller.

```json
{
  "id_mahasiswa": 12, "nim": "2210512001", "nama": "Andra", "email": "...",
  "no_hp": "...", "id_prodi": 1, "role": "SELLER", "is_aktif": true,
  "prodi": { "id_prodi": 1, "nama_prodi": "Teknik Informatika", "id_fakultas": 2, "nama_fakultas": "Teknik" },
  "organisasi": [
    { "id_organisasi": 3, "nama_organisasi": "BEM Teknik", "nama_proker": "Danus", "rekening_tujuan": "...", "nama_fakultas": "Teknik" }
  ]
}
```

### PATCH `/me`

Semua field opsional: `nama`, `no_hp`, `password`.

```json
{ "no_hp": "081200000000" }
```

Respons `200`: data pengguna terbaru. Error `400` bila tidak ada field yang diubah.

---

## 3. Master (read-only)

`GET /master/fakultas` dan `GET /master/prodi` bersifat publik (dipakai formulir registrasi); `/spot` dan `/organisasi` butuh login. Respons berupa array JSON.

| Endpoint | Filter opsional | Kolom |
| --- | --- | --- |
| `GET /master/fakultas` | — | `id_fakultas`, `nama_fakultas` |
| `GET /master/prodi` | `id_fakultas` | `id_prodi`, `nama_prodi`, `id_fakultas`, `nama_fakultas` |
| `GET /master/spot` | `id_fakultas` | `id_spot`, `nama_spot`, `patokan_lokasi`, `id_fakultas`, `nama_fakultas` |
| `GET /master/organisasi` | `id_fakultas` | `id_organisasi`, `nama_organisasi`, `nama_proker`, `id_fakultas_induk`, `nama_fakultas`, `rekening_tujuan` |

---

## 4. Radar dan detail stand

### GET `/radar`

BUYER/SELLER. Menampilkan sesi hari ini (WIB) yang `OPEN`, atau `UPCOMING` yang punya
item `PRE_ORDER` dengan jendela pesan aktif (default PRD Bagian 17 no.1).

Query: `id_fakultas`, `id_spot`, `kategori`, `harga_min`, `harga_max`,
`sort=tutup|kuota` (default `tutup`), `page`, `limit`.

```json
{
  "data": [
    {
      "id_sesi": 41, "id_organisasi": 3, "nama_organisasi": "BEM Teknik",
      "id_spot": 7, "nama_spot": "Gazebo Giri Santika", "patokan_lokasi": "...",
      "id_fakultas": 2, "nama_fakultas": "Teknik",
      "tanggal_jualan": "2026-11-29", "jam_mulai": "10:00:00", "jam_selesai": "14:00:00",
      "status_sesi": "OPEN", "total_kuota_sisa": 37,
      "produk": [
        {
          "id_sesi_produk": 88, "id_produk": 5, "nama_produk": "Nasi Ayam",
          "kategori": "MAKANAN_BERAT", "harga_jual": 15000.0,
          "tipe_penjualan": "READY_STOCK", "kuota_awal": 50, "kuota_sisa": 30,
          "status_stok": "AVAILABLE", "buka_pesan_pada": null, "tutup_pesan_pada": null,
          "badge_kuota": "Banyak"
        }
      ]
    }
  ],
  "page": 1,
  "total": 1
}
```

`badge_kuota`: `Habis` (0), `Menipis` (<20%), `Sedang` (20–50%), `Banyak` (>50%).

### GET `/sesi/{id_sesi}`

BUYER/SELLER. Detail stand: organisasi, spot, jam, dan produk beserta
`varian[]` dan `pickup[]`.

Error: `404 TIDAK_DITEMUKAN`.

---

## 5. Pesanan

### POST `/pesanan`

BUYER/SELLER. Satu pesanan hanya untuk satu sesi; item boleh lebih dari satu.

```json
{
  "id_sesi": 41,
  "metode_bayar": "CASH_COD",
  "items": [
    { "id_sesi_produk": 88, "id_varian": 3, "id_pickup": 2, "jumlah": 2 },
    { "id_sesi_produk": 89, "jumlah": 1 }
  ]
}
```

Respons `201`:

```json
{
  "id_pesanan": 105002,
  "kode_pengambilan": "PS7JYC",
  "kedaluwarsa_pada": "2026-11-29T10:45:00+07:00",
  "total_bayar": 38000.0,
  "status_pesanan": "PENDING",
  "waktu_pesan": "2026-11-29T10:30:00+07:00"
}
```

Error:

| Situasi | Respons |
| --- | --- |
| Item duplikat (id_sesi_produk+varian+pickup sama) | `400 VALIDASI_GAGAL` |
| Item bukan bagian sesi / varian / pickup salah produk | `400 VALIDASI_GAGAL` |
| Kuota kurang | `409 STOK_HABIS` |
| Sesi CLOSED, READY_STOCK pada sesi belum OPEN, PRE_ORDER di luar jendela | `409 SESI_TIDAK_BUKA` |
| Sesi tidak ada | `404 TIDAK_DITEMUKAN` |

Jaminan: seluruh item diproses dalam satu transaksi. Jika satu item gagal, semua
perubahan kuota dibatalkan.

### GET `/pesanan`

BUYER/SELLER. Hanya pesanan milik sendiri. Query: `status`, `page`, `limit`.

```json
{
  "data": [
    {
      "id_pesanan": 105002, "id_sesi": 41, "waktu_pesan": "...",
      "metode_bayar": "CASH_COD", "status_pesanan": "PENDING",
      "kode_pengambilan": "PS7JYC", "kedaluwarsa_pada": "...",
      "dibayar_pada": null, "siap_pada": null, "selesai_pada": null, "dibatalkan_pada": null,
      "total_bayar": 38000.0
    }
  ],
  "page": 1, "total": 1
}
```

### GET `/pesanan/{id_pesanan}`

BUYER/SELLER. Hanya milik sendiri. Menyertakan `items[]` dengan nama produk,
varian, pickup, `subtotal`, dan `total_bayar`.

### POST `/pesanan/{id_pesanan}/batal`

BUYER/SELLER. Hanya saat `PENDING`.

Respons `200`: `{ "id_pesanan": 105002, "status_pesanan": "CANCELLED" }`.
Kuota dikembalikan dan `log_kuota` alasan `PEMBATALAN` dicatat.

Error: `404` bila bukan milik sendiri, `409 STATUS_TIDAK_VALID` bila status bukan PENDING.

---

## 6. Pengajuan seller

### POST `/pengajuan-seller`

Hanya BUYER.

```json
{ "id_organisasi": 3, "alasan": "Panitia danus angkatan", "bukti_url": "https://.../sk.pdf" }
```

Respons `201`:

```json
{ "id_pengajuan": 9, "id_organisasi": 3, "alasan": "...", "bukti_url": "...", "status": "PENDING", "diajukan_pada": "..." }
```

Error: `409 PENGAJUAN_GANDA` bila sudah ada pengajuan PENDING untuk organisasi itu.

### GET `/pengajuan-seller`

BUYER dan SELLER, hanya data milik sendiri beserta `catatan_admin`. Setelah pengajuan
disetujui, role berubah menjadi SELLER; akses GET tetap dibuka agar status `APPROVED`
dan catatan admin masih bisa dipantau (FR-B07).

---

## 7. Seller — produk

Semua endpoint butuh role SELLER dan header `X-Organisasi-Id`.

### GET `/seller/produk`

Array produk milik organisasi, masing-masing dengan `varian[]` dan `pickup[]`.

### POST `/seller/produk`

```json
{
  "nama_produk": "Nasi Ayam",
  "kategori": "MAKANAN_BERAT",
  "harga_modal": 10000,
  "harga_jual": 15000,
  "tipe_penjualan": "READY_STOCK",
  "varian": ["Original", "Pedas"],
  "pickup": ["Ambil di stand"]
}
```

Respons `201`: produk lengkap dengan id varian/pickup.
Error `400` bila `harga_jual < harga_modal`.

### PATCH `/seller/produk/{id_produk}`

Field opsional: `nama_produk`, `kategori`, `harga_modal`, `harga_jual`, `tipe_penjualan`.
Perubahan harga tidak mengubah harga pada detail pesanan lama (BR-02).

### POST `/seller/produk/{id_produk}/varian`

```json
{ "nama_varian": "Jumbo" }
```

### DELETE `/seller/produk/{id_produk}/varian?id_varian=3`

### POST `/seller/produk/{id_produk}/pickup`

```json
{ "metode_pickup": "Diantar ke kelas" }
```

### DELETE `/seller/produk/{id_produk}/pickup?id_pickup=2`

Error umum: `404 TIDAK_DITEMUKAN` bila produk bukan milik organisasi.

---

## 8. Seller — sesi

### GET `/seller/sesi`

Query: `status_sesi`, `dari`, `sampai`, `page`, `limit`. `dari` dan `sampai`
memfilter `tanggal_jualan` secara inklusif. Respons paginasi dengan
`total_kuota_sisa` dan `jumlah_produk` per sesi.

### POST `/seller/sesi`

```json
{
  "id_spot": 7,
  "tanggal_jualan": "2026-11-29",
  "jam_mulai": "10:00:00",
  "jam_selesai": "14:00:00",
  "items": [
    { "id_produk": 5, "kuota_awal": 50 },
    {
      "id_produk": 9, "kuota_awal": 20,
      "buka_pesan_pada": "2026-11-28T08:00:00+07:00",
      "tutup_pesan_pada": "2026-11-29T09:00:00+07:00"
    }
  ]
}
```

Aturan:
- `jam_selesai > jam_mulai`.
- `PRE_ORDER` wajib mengisi jendela; `READY_STOCK` wajib `null` (trigger BR-08).
- Jadwal tumpang tindih di spot yang sama → `409 SESI_BENTROK`.
- Produk harus milik organisasi header.

### PATCH `/seller/sesi/{id_sesi}`

Ubah jam (hanya `UPCOMING`) dan/atau tambah kuota (`UPCOMING`/`OPEN`):

```json
{
  "jam_mulai": "11:00:00",
  "jam_selesai": "15:00:00",
  "tambah_kuota": [ { "id_sesi_produk": 88, "tambahan": 10 } ]
}
```

Menambah kuota juga menambah `kuota_awal`, mengembalikan `status_stok` ke
`AVAILABLE`, dan menulis `log_kuota` alasan `TAMBAH_KUOTA`.

### DELETE `/seller/sesi/{id_sesi}`

Hanya `UPCOMING` dan belum punya pesanan. Selain itu `409 STATUS_TIDAK_VALID`.

### POST `/seller/sesi/{id_sesi}/buka`

`UPCOMING → OPEN`. Butuh minimal satu produk.

### POST `/seller/sesi/{id_sesi}/tutup`

`OPEN → CLOSED`.

---

## 9. Seller — antrean dan transisi pesanan

### GET `/seller/pesanan`

Query: `status_pesanan`, `id_sesi`, `dari`, `sampai`, `page`, `limit`. Rentang
tanggal memfilter `waktu_pesan` dalam WIB dan mencakup tanggal awal serta akhir.
Hanya pesanan pada organisasi header. Kolom tambahan: `nama_buyer`, `nim`,
`total_bayar`, `jumlah_item`.

### POST `/seller/pesanan/{id}/bayar`

`PENDING → PAID`, mengisi `dibayar_pada`.

### POST `/seller/pesanan/{id}/siap`

`PENDING (CASH_COD) → READY_TO_PICKUP` atau `PAID → READY_TO_PICKUP`.
QRIS yang masih `PENDING` ditolak `409 STATUS_TIDAK_VALID`.

### POST `/seller/pesanan/{id}/selesai`

```json
{ "kode_pengambilan": "PS7JYC" }
```

`READY_TO_PICKUP → COMPLETED`. Kode salah → `422 KODE_SALAH`.
Untuk `CASH_COD`, `dibayar_pada` diisi saat selesai (BR-16).

### POST `/seller/pesanan/{id}/batal`

Body opsional:

```json
{ "alasan": "Pembeli tidak mengambil" }
```

Diizinkan dari `PENDING`, `PAID`, atau `READY_TO_PICKUP`. Kuota dikembalikan dan
`log_kuota` alasan `PEMBATALAN` dicatat. Catatan: skema tidak punya kolom alasan
pembatalan, jadi `alasan` hanya diteruskan kembali di respons.

Semua transisi memakai guard status lama; bila sudah diproses pihak lain → `409 STATUS_TIDAK_VALID`.

---

## 10. Seller — kas dan rekomendasi

### GET `/seller/kas`

Query: `dari` (YYYY-MM-DD), `sampai`, `group=hari|produk|sesi`.
Hanya pesanan `COMPLETED`.

```json
{
  "group": "produk",
  "dari": "2026-11-01",
  "sampai": "2026-11-29",
  "ringkasan": { "omzet": 1250000.0, "modal": 800000.0, "laba": 450000.0 },
  "data": [
    { "id_produk": 5, "nama_produk": "Nasi Ayam", "omzet": 750000.0, "modal": 500000.0,
      "laba": 250000.0, "jumlah_transaksi": 25, "kuantitas": 50 }
  ]
}
```

### GET `/seller/kas/export.csv`

Parameter sama. Respons `text/csv` dengan `Content-Disposition: attachment`.

### GET `/seller/rekomendasi-kuota`

Query wajib: `id_produk`, `id_spot`, `jam` (0–23).
Rata-rata penjualan 4 minggu terakhir per produk/spot/jam memakai window function.

```json
{
  "id_produk": 5, "id_spot": 7, "jam": 10,
  "jumlah_sesi": 4, "rata_rata_terjual": 42.5,
  "saran_kuota": 43, "rata_rata_spot": 42.5
}
```

Hanya saran; tidak mengubah kuota (BR-18).

---

## 11. Admin — pengajuan seller

### GET `/admin/pengajuan-seller`

Query: `status` (default `PENDING`), `q`, `dari`, `sampai`, `page`, `limit`.
Rentang tanggal memfilter waktu pengajuan (`diajukan_pada`) secara inklusif.
Menyertakan NIM, prodi, fakultas, organisasi, alasan, bukti.

### POST `/admin/pengajuan-seller/{id}/setujui`

Dalam satu transaksi: status `APPROVED`, peninjau + waktu, insert `seller`,
role pengguna menjadi `SELLER` bila masih `BUYER`.

### POST `/admin/pengajuan-seller/{id}/tolak`

```json
{ "catatan_admin": "Bukti tidak sesuai" }
```

`catatan_admin` wajib; kosong → `400 VALIDASI_GAGAL`.

### GET `/admin/stand`

Query opsional: `q`, `status`, `dari`, `sampai`, `limit`. Rentang tanggal
memfilter tanggal sesi jualan secara inklusif; ringkasan status mengikuti
rentang tersebut.

### GET `/admin/transaksi`

Query opsional: `q`, `status`, `dari`, `sampai`, `limit`. Rentang tanggal
memfilter waktu pesanan dalam WIB secara inklusif. Respons menyertakan daftar
transaksi dan ringkasan yang dibatasi ke rentang tanggal.

---

## 12. Admin — master

Pola sama untuk `fakultas`, `prodi`, `organisasi`, `spot`:

| Resource | GET | POST | PATCH |
| --- | --- | --- | --- |
| Fakultas | `/admin/fakultas` | `/admin/fakultas` | `/admin/fakultas/{id}` |
| Prodi | `/admin/prodi` | `/admin/prodi` | `/admin/prodi/{id}` |
| Organisasi | `/admin/organisasi` | `/admin/organisasi` | `/admin/organisasi/{id}` |
| Spot | `/admin/spot` | `/admin/spot` | `/admin/spot/{id}` |

Body:

```json
{ "nama_fakultas": "Teknik" }
{ "id_fakultas": 2, "nama_prodi": "Teknik Informatika" }
{ "nama_organisasi": "BEM Teknik", "nama_proker": "Danus", "id_fakultas_induk": 2, "rekening_tujuan": "1234567890" }
{ "id_fakultas": 2, "nama_spot": "Gazebo", "patokan_lokasi": "Dekat gerbang" }
```

PATCH menerima field yang ingin diubah saja. Duplikat nama → `400 VALIDASI_GAGAL`.

---

## 13. Admin — pengguna

### GET `/admin/users`

Query: `q` (nama/NIM/email, ILIKE), `role`, `page`, `limit`.

### PATCH `/admin/users/{id}/aktif`

```json
{ "is_aktif": false }
```

Akun nonaktif langsung ditolak `401` pada request berikutnya.

---

## 14. Admin — OLAP

Membaca skema `dw`. Isi fakta lebih dulu lewat `POST /admin/etl/run`.

### GET `/admin/olap`

Query:

| Parameter | Nilai |
| --- | --- |
| `group_by` | daftar dipisah koma: `universitas`, `fakultas`, `organisasi`, `kategori`, `produk`, `hari`, `bulan`, `kuartal`, `tahun` |
| `rollup` | `true`/`false` → `GROUP BY ROLLUP (...)` |
| `cube` | `true`/`false` → `GROUP BY CUBE (...)`; tidak boleh bersamaan dengan `rollup` |
| `kategori` | filter kategori |
| `jam_dari`, `jam_sampai` | filter jam (0–23) |
| `id_fakultas` | filter wilayah fakultas |
| `dari`, `sampai` | tanggal transaksi inklusif (format `YYYY-MM-DD`) |

Contoh ROLLUP: `/admin/olap?group_by=fakultas,organisasi,kategori&rollup=true`

Contoh CUBE (wajib Bab 13): `/admin/olap?group_by=fakultas,kuartal,kategori&cube=true`

```json
{
  "group_by": ["fakultas", "organisasi", "kategori"],
  "rollup": true,
  "cube": false,
  "filter": { "kategori": null, "jam_dari": null, "jam_sampai": null, "id_fakultas": null, "dari": null, "sampai": null },
  "ringkasan": {
    "kuantitas": 120, "total_omzet": 1800000.0, "total_modal": 1100000.0,
    "laba": 700000.0, "jumlah_transaksi": 95,
    "produk_terlaris": { "nama_produk": "Nasi Ayam", "kuantitas": 50 }
  },
  "data": [
    { "fakultas": "Teknik", "organisasi": "BEM Teknik", "kategori": "MAKANAN_BERAT",
      "kuantitas": 50, "omzet": 750000.0, "modal": 500000.0, "laba": 250000.0, "jumlah_transaksi": 25 }
  ]
}
```

`rollup=true` memakai `GROUP BY ROLLUP (...)`, `cube=true` memakai `GROUP BY CUBE (...)`,
tanpa keduanya memakai `GROUP BY`. `rollup` dan `cube` tidak boleh bersamaan
(`400 VALIDASI_GAGAL`).

CUBE menghasilkan 2^n grouping set. Baris dengan sebagian kolom `null` adalah subtotal
kombinasi tersebut; baris yang semua kolomnya `null` adalah grand total. Ini memenuhi
kewajiban Bab 13: `GROUP BY CUBE (wilayah_fakultas, kuartal, kategori)`.

### GET `/admin/olap/heatmap`

Query filter sama (tanpa `group_by`). Mengembalikan peta panas `jam × fakultas`
dengan batas tanggal yang sama.

```json
{ "data": [ { "jam": 11, "fakultas": "Teknik", "kuantitas": 30, "omzet": 450000.0 } ] }
```

---

## 15. Admin — ETL dan benchmark

### POST `/admin/etl/run`

Menjalankan ETL idempotent: dimensi spot/organisasi/produk, fakta penjualan,
lalu refresh `dw.mv_omzet_bulanan`.

```json
{
  "dim_spot": 30, "dim_organisasi": 40, "dim_produk": 260,
  "fakta_baris": 180000, "fakta_omzet": 123456789.0, "fakta_laba": 45678900.0,
  "mv_omzet_bulanan": 120,
  "durasi_dim_spot": 0.0123, "durasi_fakta": 2.345,
  "durasi_total": 2.5
}
```

### POST `/admin/benchmark`

Hanya kueri baca yang sudah ditentukan.

```json
{ "skenario": "radar_harian", "mode": "tanpa_indeks", "params": { "tanggal": "2026-11-29" } }
```

| skenario | params |
| --- | --- |
| `radar_harian` | `tanggal` |
| `riwayat_pesanan` | `id_mahasiswa` |
| `omzet_bulanan` | `dari`, `sampai` |
| `join_filter` | `id_spot` |
| `sargability_buruk` | `tanggal` |
| `sargability_baik` | `tanggal` |

Mode `tanpa_indeks` menjalankan `SET LOCAL enable_indexscan = off, enable_bitmapscan = off`
di dalam transaksi.

```json
{
  "skenario": "radar_harian", "mode": "tanpa_indeks", "waktu_ms": 12.345,
  "plan": ["Seq Scan on sesi_jualan s  (cost=...)", "..."],
  "catatan": "Jalankan dua kali; run pertama terpengaruh cache (PRD Bagian 11)."
}
```

Skenario asing → `400 VALIDASI_GAGAL`.

---

## 16. Operasional

### GET `/health`

Di luar `/api/v1` dan di luar kontrak PRD. Dipakai healthcheck container.

```json
{ "status": "ok" }
```
