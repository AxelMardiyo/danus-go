# Cheat Sheet Demo DanusGo — Ringkas + Pertahanan Teknis

**URL Demo:** Frontend `[Isi URL / http://localhost:5173]` · Backend `[Isi URL / http://localhost:8000/api/v1]`  
**Akun Seeder:** Admin `admin@danusgo.local` (`ADMIN001`) / `admin12345` · Seller `[email seller]` / `password123` · Buyer `[email buyer / daftar baru]` / `password123`  
**Setup 3 Tab:** **Tab 1** (Normal) = Buyer · **Tab 2** (Incognito) = Seller · **Tab 3** (Profil lain) = Admin

> **Penting sebelum demo:** Bagian pertahanan teknis di bawah memisahkan query live dari data prototipe. Panel Rekomendasi Kuota yang tampil di Seller masih memakai data contoh; halaman Admin Organisasi, Moderasi Stand, Transaksi, dan Pengaturan juga belum terhubung ke database. Hasil `EXPLAIN` di bawah berasal dari arsip benchmark terpisah, bukan jaminan plan/latensi pada server demo saat ini.

---

## 0. Alur Cepat Presentasi
`Slide 01–12 (5,5m)` → **DEMO BUYER (Tab 1 · 3,5m)** → `Slide 15–16` → **DEMO SELLER (Tab 2 · 3,5m)** → `Slide 19–20` → **DEMO ADMIN (Tab 3 · 4,5m)** → `Slide 23–29 (3m)`

---

## 1. Segmen BUYER — Tab 1 (Estimasi: 3,5 Menit)
1. **`/login` (Daftar & Masuk):** Klik tab **Daftar** → pilih **Fakultas** → tunjukkan **Prodi** terfilter otomatis → isi NIM/Nama/Email/HP/Password → **Daftar**, lalu masuk.
2. **`/profil`:** Tunjukkan badge `BUYER`, Prodi & Fakultas, serta form edit Nama/No HP/Password.
3. **`/ajukan-seller`:** Pilih Organisasi → isi alasan & tautan bukti SK → klik **Kirim** *(status `PENDING`; duplikat `PENDING` ditolak partial unique index BR-12)*.
4. **`/` (Radar Jajanan) ★ QUERY KOMPLEKS:** Filter **Spot / Kategori / Harga** → buka **Detail Stand** → klik **`+`** tambah item ke keranjang *(4-table JOIN + `EXISTS` PO)*.
5. **Checkout Overlay (`POST /pesanan`) ★ QUERY KOMPLEKS:** Pilih **Varian**, **Metode Pickup**, & **QRIS** (atau `CASH_COD`) → **Konfirmasi Pesanan** *(potong kuota atomik `WHERE kuota_sisa >= n` + `pg_advisory_xact_lock`, anti-overselling)*.
6. **`/pesanan/:id`:** Tunjukkan timer **15 menit** & gambar QRIS → klik **"Saya Sudah Bayar"** → **catat Kode Pengambilan 6 karakter**.
> *Kembali ke **Slide 15** (Sorot Query Buyer) & **Slide 16**, lalu pindah ke Tab 2.*

---

## 2. Segmen SELLER — Tab 2 (Estimasi: 3,5 Menit)
1. **Header Seller (`X-Organisasi-Id`):** Tunjukkan pemilih organisasi aktif di header *(divalidasi ke tabel `seller` di setiap request, BR-13)*.
2. **`/seller/produk`:** Tambah/edit produk (Nama, Kategori, **Harga Modal**, **Harga Jual**, Tipe `READY_STOCK`/`PRE_ORDER`, **Varian** & **Pickup** 4NF). *(Opsional uji error `harga_jual < harga_modal`)*.
3. **`/seller/sesi`:** Pilih Spot, tanggal hari ini, & jam bentrok dengan sesi aktif → tunjukkan error **`SESI_BENTROK` (`23P01` GiST)** → ubah ke jam kosong → **Simpan & Buka Sesi**.
4. **`/seller` (Antrean & Verifikasi Pickup):** Cari pesanan Buyer tadi → klik **Konfirmasi Bayar (`PAID`)** → **Siap Diambil (`READY_TO_PICKUP`)** → masukkan **Kode Pengambilan 6 char** → **`COMPLETED`**. *(Cek Tab 1 tab Riwayat bila perlu).*
5. **`/seller/kas` ★ QUERY KOMPLEKS:** Unggah gambar **QRIS** → ubah pengelompokan **Hari / Produk / Sesi** → panel **Rekomendasi Kuota** *(UI saat ini data contoh; endpoint SQL tersedia tetapi belum dipanggil UI)* → klik **Export CSV**.
> *Kembali ke **Slide 19** (Sorot Query Seller) & **Slide 20**, lalu pindah ke Tab 3.*

---

## 3. Segmen ADMIN — Tab 3 (Estimasi: 4,5 Menit)
1. **`/admin/ringkasan`:** Tunjukkan KPI ringkas platform & pintasan navigasi.
2. **`/admin/pengajuan`:** Tinjau pengajuan Buyer dari Segmen 1 → klik **Setujui** *(1 transaksi: `APPROVED` + `INSERT seller` + ubah role `SELLER`)*.
3. **`/admin/master` & `/admin/pengguna`:** Tunjukkan CRUD Fakultas/Prodi/Spot dan pencarian + toggle `is_aktif` pengguna.
4. **Operasional (`/admin/organisasi`, `/stand`, `/transaksi`, `/pengaturan`):** Jika ditunjukkan, sebut sebagai **prototipe tampilan**: baris dan aksi layar masih hard-coded/tidak mengubah database. Endpoint Admin organisasi memang ada, tetapi halaman ini belum memanggilnya.
5. **`/admin/olap` ★ QUERY KOMPLEKS:** Klik **Jalankan ETL** *(fakta `COMPLETED` bertambah + refresh MV)* → aktifkan **`ROLLUP` / `CUBE`**, filter Kategori/Jam/Fakultas → tunjukkan **Heatmap Jam × Fakultas**.
6. **`/admin/benchmark` ★ QUERY KOMPLEKS:** Pilih skenario (mis. `riwayat_pesanan` atau `sargability`) → jalankan mode planner **tanpa scan indeks** vs **normal** → tunjukkan `EXPLAIN (ANALYZE, BUFFERS)`. Plan aktual mengikuti indeks, statistik, data, dan cache; mode normal tidak menjamin `Index Scan`.
> *Kembali ke **Slide 23** (Sorot Query Admin) s.d. **Slide 29** (Penutup & Q&A).*

---

## 4. Fallback Darurat
- **Server/DB mati:** `make up` & `make api` · **Radar kosong:** `python seed/refresh_today.py` · **Internet putus:** gunakan `localhost` atau **Slide 32–34 (Screenshot Cadangan)**.

---

# Cheat Sheet Pertahanan Presentasi — Bukti Codebase

**Stack yang benar dari repository:** React + FastAPI + psycopg3 + PostgreSQL 16. Backend memakai SQL mentah (bukan ORM); pool dan transaksi ada di `backend/app/db.py`. Waktu database/API diset ke `Asia/Jakarta`.

**Cara membaca nomor baris:** `path:Lx-Ly` adalah file dan baris sumber untuk dicek langsung. SQL pada kolom adalah bentuk ringkas dari query yang benar-benar dikirim backend, kecuali baris yang tegas diberi label **mock/prototipe**.

## 1. 🗺️ Tabel pemetaan halaman UI ke kueri & kode

| No. | Halaman UI / fitur demo | File codebase & baris kode | Kueri SQL (raw query / ORM) | Konsep Basis Data Lanjut |
|---:|---|---|---|---|
| 1 | `/login` — Daftar dan Masuk | `frontend/src/App.tsx:L83-L92`; `frontend/src/pages/auth/LoginPage.tsx:L36-L111`; `backend/app/routers/auth.py:L15-L56`; `backend/app/routers/master.py:L13-L37` | Daftar master: `SELECT id_fakultas,nama_fakultas FROM fakultas ORDER BY nama_fakultas`; `SELECT ... FROM prodi p JOIN fakultas f ... WHERE p.id_fakultas=%s`. Registrasi: `INSERT INTO pengguna (...,role) VALUES (...,'BUYER')`. Login: `SELECT ... FROM pengguna WHERE lower(email)=lower(%s) LIMIT 1`. | Bab 1 (relasi/FK); Bab 2 (DML); UNIQUE NIM/email; parameterized SQL |
| 2 | `/profil` — profil dan organisasi seller | `frontend/src/App.tsx:L106-L108`; `frontend/src/pages/P2Pages.tsx:L63-L107`; `backend/app/routers/me.py:L16-L68` | `GET /me`: dua query — seller JOIN organisasi/fakultas dan prodi JOIN fakultas, keduanya difilter memakai ID user. `PATCH /me`: `UPDATE pengguna SET ... WHERE id_mahasiswa=%s RETURNING ...`. | Bab 1 (relasi/FK); Bab 2 (JOIN/DML); password disimpan sebagai hash |
| 3 | `/ajukan-seller` — daftar organisasi, status, kirim pengajuan | `frontend/src/pages/P2Pages.tsx:L312-L389`; `backend/app/routers/pengajuan.py:L15-L51`; `db/01_schema.sql:L58-L77` | Membaca `/me`, `/master/organisasi`, dan pengajuan milik user. Submit: `INSERT INTO pengajuan_seller (...) VALUES (...) RETURNING ...`. | Bab 1 (integritas relasional); Bab 2 (DML); partial UNIQUE INDEX mencegah pengajuan PENDING ganda |
| 4 | `/` — Radar Jajanan, filter & refresh | `frontend/src/App.tsx:L93-L96`; `frontend/src/pages/buyer/BuyerPage.tsx:L218-L324`; `frontend/src/services/buyerService.ts:L139-L160`; `backend/app/routers/radar.py:L27-L119` | Sesi: `SELECT ... FROM sesi_jualan s JOIN organisasi_danus o ... JOIN spot_lokasi sp ... JOIN fakultas f ... WHERE tanggal_jualan=(now() AT TIME ZONE 'Asia/Jakarta')::date AND (status_sesi='OPEN' OR (status_sesi='UPCOMING' AND EXISTS (... PRE_ORDER ... now() BETWEEN buka_pesan_pada AND tutup_pesan_pada)))`. Produk dimuat sekaligus via `WHERE x.id_sesi = ANY(%s)` dengan filter kategori/harga. | Bab 2 (JOIN/EXISTS); Bab 5 (indeks kandidat); anti-N+1; filter waktu WIB |
| 5 | Detail Stand (drawer pada `/`) — varian dan pickup | `frontend/src/pages/buyer/BuyerPage.tsx:L300-L365`; `frontend/src/services/buyerService.ts:L164-L168`; `backend/app/routers/radar.py:L123-L179` | Header sesi/organisasi/spot/fakultas, produk sesi, lalu query batch `produk_varian WHERE id_produk=ANY(%s)` dan `produk_metode_pickup WHERE id_produk=ANY(%s)`. | Bab 1 (4NF); Bab 2 (JOIN); PK/FK; batch loading menghindari N+1 |
| 6 | Cart + Checkout overlay (`POST /pesanan`) | `frontend/src/pages/buyer/BuyerPage.tsx:L520-L559`; `frontend/src/services/buyerService.ts:L196-L212`; `backend/app/routers/pesanan.py:L19-L181` | Dalam satu transaksi: `pg_advisory_xact_lock(id_sesi)`; validasi sesi/item; `UPDATE sesi_produk SET kuota_sisa=kuota_sisa-%s WHERE id_sesi_produk=%s AND kuota_sisa >= %s RETURNING kuota_sisa`; `INSERT pesanan_danus`; `INSERT detail_pesanan`; `INSERT log_kuota`. | Bab 2 (transaksi/locking); row-level lock dari UPDATE; anti-overselling; snapshot harga |
| 7 | `/pesanan/:id` — detail, QRIS, konfirmasi bayar, batal | `frontend/src/pages/buyer/BuyerOrderDetailPage.tsx:L118-L205`; `frontend/src/services/buyerService.ts:L192-L232`; `backend/app/routers/pesanan.py:L227-L328` | Detail: header pesanan JOIN sesi/organisasi/spot dan rincian JOIN detail/sesi_produk/produk + LEFT JOIN varian/pickup. Konfirmasi/batal: `SELECT ... FOR UPDATE`, lalu `UPDATE ... WHERE id_pesanan=%s AND waktu_pesan=%s`. Pembatalan memanggil `restore_quota`. | Bab 2 (transaksi/locking); Bab 9 (partition key); kompensasi kuota |
| 8 | `/` — tab Pesanan Saya (Aktif/Riwayat) | `frontend/src/pages/buyer/BuyerPage.tsx:L232-L237` dan `L318-L345`; `frontend/src/services/buyerService.ts:L170-L187`; `backend/app/routers/pesanan.py:L190-L225` | `COUNT(*)` dan daftar pesanan milik user; `LEFT JOIN v_total_pesanan`; `ORDER BY waktu_pesan DESC LIMIT/OFFSET`. UI memisahkan aktif/riwayat setelah menerima data. | Bab 5 (B-tree kandidat); Bab 9 (partitioning); view agregat dan pagination |
| 9 | `/seller` — antrean, bayar, siap, selesai, batal | `frontend/src/pages/seller/SellerPage.tsx:L188-L218`, `L450-L470`; `frontend/src/services/sellerService.ts:L73-L111`; `backend/app/routers/seller_pesanan.py:L18-L179` | Antrean JOIN pesanan+sesi+pengguna+`v_total_pesanan`; status menggunakan `SELECT ... FOR UPDATE OF p` lalu `UPDATE ... WHERE status_pesanan=%s RETURNING ...`. Verifikasi pickup membandingkan kode sebelum `COMPLETED`. | Bab 2 (state transition/locking); Bab 5 (partial index); transaksi |
| 10 | `/seller/produk` — CRUD produk, varian, pickup | `frontend/src/pages/seller/SellerPage.tsx:L248-L255`, `L380-L410`; `frontend/src/services/sellerService.ts:L168-L218`; `backend/app/routers/seller_produk.py:L42-L166` | List: `SELECT ... FROM produk_danus WHERE id_organisasi=%s`. Create: INSERT produk dan INSERT varian/pickup dalam satu transaksi. Update: `UPDATE produk_danus ... WHERE id_produk=%s RETURNING ...`. | Bab 1 (4NF); Bab 2 (transaksi); UNIQUE/CHECK |
| 11 | `/seller/sesi` — daftar, buat/buka/tutup sesi | `frontend/src/pages/seller/SellerPage.tsx:L231-L257`, `L410-L430`; `frontend/src/services/sellerService.ts:L220-L245`; `backend/app/routers/seller_sesi.py:L62-L178`; `db/01_schema.sql:L118-L145` | Create: INSERT `sesi_jualan`, kemudian INSERT `sesi_produk`. Bentrok waktu ditolak constraint `EXCLUDE USING gist (id_spot WITH =, tsrange(...) WITH &&)`. `PRE_ORDER` divalidasi trigger `fn_validasi_sesi_produk`. | Bab 3 (constraint/DDL); GiST + `btree_gist`; trigger dan integritas concurrent |
| 12 | `/seller/kas` — rekap dan unduh CSV | `frontend/src/pages/seller/SellerPage.tsx:L270-L280`, `L1365-L1380`; `frontend/src/services/sellerService.ts:L248-L263`; `backend/app/routers/seller_kas.py:L41-L129` | JOIN pesanan+detail+sesi+sesi_produk+produk; filter `COMPLETED`, organisasi, dan rentang `waktu_pesan >= awal AND waktu_pesan < hari_setelah_sampai`; `SUM` omzet/modal/laba, `COUNT(DISTINCT id_pesanan)`, GROUP BY hari/produk/sesi. CSV dibuat backend; XLSX dirakit frontend. | Bab 2 (agregasi); Bab 7 (sargability); Bab 9 (partition pruning) |
| 13 | `/seller/kas` — upload gambar QRIS | `frontend/src/pages/seller/SellerPage.tsx:L515-L530`; `frontend/src/services/sellerService.ts:L265-L285`; `backend/app/routers/seller_kas.py:L184-L215` | Upload file disimpan ke storage, lalu `UPDATE organisasi_danus SET qris_url=%s WHERE id_organisasi=%s RETURNING ...`. QRIS bukan payment gateway; status tetap diverifikasi manual seller. | Bab 2 (UPDATE/transaksi); otorisasi organisasi seller |
| 14 | `/seller/kas` — panel Rekomendasi Kuota | `frontend/src/pages/seller/SellerPage.tsx:L1305`; `frontend/src/pages/P2Pages.tsx:L653-L655` (**render data contoh**); kandidat API `backend/app/routers/seller_kas.py:L131-L181` | UI sekarang memfilter array hard-coded; **tidak menjalankan SQL**. Endpoint backend yang belum ditautkan memakai CTE untuk penjualan COMPLETED 28 hari terakhir, agregasi per spot/jam, dan `AVG(rata) OVER (PARTITION BY id_spot)`. | Bab 2 (CTE/window function) ada pada endpoint, belum live di UI |
| 15 | `/admin/ringkasan` — KPI dan ringkasan | `frontend/src/pages/admin/AdminControlPages.tsx:L123-L202`; `backend/app/routers/admin_olap.py:L73-L167`; `backend/app/routers/admin_master.py:L114-L124`; `backend/app/routers/admin_users.py:L18-L55`; `backend/app/routers/admin_pengajuan.py:L18-L49` | UI meminta OLAP `group_by=hari`, OLAP `group_by=organisasi`, heatmap, jumlah pengajuan PENDING, daftar organisasi, dan jumlah user. Sebagian KPI dihitung dari response OLAP; bukan satu query dashboard tunggal. | Bab 13 (OLAP/agregasi); JOIN; beberapa read concurrent dari UI |
| 16 | `/admin/pengajuan` — tinjau/approve/reject | `frontend/src/pages/admin/AdminApplicationsPage.tsx:L38-L135`; `frontend/src/services/adminService.ts:L24-L46`; `backend/app/routers/admin_pengajuan.py:L18-L130` | List: filter status, JOIN pengguna/prodi/fakultas/organisasi, ORDER BY dan pagination. Approve: SELECT pengajuan `FOR UPDATE`, UPDATE status, INSERT seller `ON CONFLICT DO NOTHING`, UPDATE role — satu transaksi. | Bab 2 (transaksi/locking); Bab 3 (integritas); partial unique index |
| 17 | `/admin/master` — Fakultas/Prodi/Organisasi/Spot | `frontend/src/pages/P2Pages.tsx:L629-L643`; `backend/app/routers/admin_master.py:L26-L231` | GET list dan JOIN ke fakultas untuk relasi; POST/PATCH masing-masing resource dengan `RETURNING`. | Bab 1/3 (desain relasional/DDL); FK; UNIQUE; transaction |
| 18 | `/admin/pengguna` — pencarian dan status aktif | `frontend/src/pages/P2Pages.tsx:L645-L650`; `backend/app/routers/admin_users.py:L18-L75` | Query: `ILIKE '%q%'` pada nama/NIM/email, filter role, JOIN prodi/fakultas, ORDER BY nama, LIMIT/OFFSET. Status: `UPDATE pengguna SET is_aktif=%s WHERE id_mahasiswa=%s`. | Bab 5/7 (indeks dan optimasi pencarian); leading wildcard `%q%` umumnya tak memakai B-tree biasa |
| 19 | `/admin/organisasi` — persetujuan organisasi | `frontend/src/pages/admin/AdminControlPages.tsx:L31-L35`, `L609-L753` | **Tidak ada query dari halaman ini:** list, angka, pencarian, approve/reject adalah prototipe hard-coded. Endpoint `GET /admin/organisasi` memang ada di `admin_master.py`, tetapi halaman ini tidak memanggilnya. | Tidak ada konsep SQL live pada layar ini |
| 20 | `/admin/stand` — moderasi stand | `frontend/src/pages/admin/AdminControlPages.tsx:L36-L40`, `L755-L852` | **Tidak ada endpoint/query live** untuk route moderasi ini; angka/laporan/aksi contoh berada di frontend. | Prototipe UI, bukan fitur DB yang bisa didemokan sebagai query |
| 21 | `/admin/transaksi` — transaksi platform | `frontend/src/pages/admin/AdminControlPages.tsx:L41-L45`, `L854-L911` | **Tidak ada endpoint/query live** dari halaman ini; tabel/KPI/ekspor membaca array contoh. | Prototipe UI, bukan laporan SQL live |
| 22 | `/admin/pengaturan` | `frontend/src/pages/admin/AdminControlPages.tsx:L913-L1010` | **Tidak ada endpoint/query live**; simpan/toggle hanya state tampilan. | Belum ada penyimpanan konfigurasi ke DB |
| 23 | `/admin/olap` — ETL, ROLLUP/CUBE, ringkasan & heatmap | `frontend/src/pages/admin/AdminOlapPage.tsx:L110-L180`, `L295-L310`; `frontend/src/services/olapService.ts:L20-L70`; `backend/app/routers/admin_ops.py:L18-L129`; `backend/app/routers/admin_olap.py:L73-L190`; `db/06_dw_schema.sql:L15-L120` | ETL memasukkan dimensi/fakta dari order COMPLETED (`ON CONFLICT ... DO NOTHING` untuk fakta), lalu `REFRESH MATERIALIZED VIEW`. OLAP dinamis: `GROUP BY`, `GROUP BY ROLLUP (...)`, atau `GROUP BY CUBE (...)`; heatmap `GROUP BY dj.jam, ds.wilayah_fakultas`. | Bab 13 (Star Schema, ETL, MV, ROLLUP/CUBE) |
| 24 | `/admin/benchmark` — rencana eksekusi | `frontend/src/pages/admin/AdminBenchmarkPage.tsx:L34-L75`; `backend/app/routers/admin_ops.py:L136-L246`; `db/04_indexes.sql:L11-L29` | Skenario whitelist, lalu `EXPLAIN (ANALYZE, BUFFERS) <SQL>`. Mode `tanpa_indeks` menjalankan `SET LOCAL enable_indexscan=off` dan `enable_bitmapscan=off`; mode normal tidak memaksa Index Scan. | Bab 5 (indeks); Bab 7 (EXPLAIN/sargability); Bab 9 (pruning) |
| 25 | `*` — 404 | `frontend/src/App.tsx:L124-L126` | Tidak ada panggilan database. | Routing frontend |

### Cakupan query SQL lanjut yang tidak dipanggil langsung oleh halaman

`db/03_queries.sql` berisi prosedur `sp_buat_pesanan` dan versi naif, CTE finansial, correlated subquery, window `DENSE_RANK`/running total, serta recursive CTE (`L15-L338`, Bab 2). Ini artefak SQL demonstrasi/manual: API `/pesanan` menjalankan query inline di `backend/app/routers/pesanan.py`, bukan `CALL sp_buat_pesanan`. Begitu pula skrip partisi pembanding range/hash/flat berada di `db/05_partition.sql` (Bab 9); implementasi utama aplikasi adalah `pesanan_danus` range partition.

## 2. 🔍 Bedah kueri per halaman — deep dive teknis

### 2.1 Login, daftar, dan master akademik

- **Tujuan:** Memvalidasi email/password dan mengambil peran; saat registrasi, ID Prodi harus valid dan akun baru selalu `BUYER`.
- **Mekanisme:** Query login membungkus kolom dengan `lower(email)`. UNIQUE standar pada `email`/`nim` tidak otomatis mendukung ekspresi `lower(email)` sebagai index seek; tanpa functional index `lower(email)`, planner mungkin perlu scan. Hash password diverifikasi di Python, bukan di query SQL. INSERT dibungkus `transaction()`.
- **Optimasi/plan:** Master table kecil, sehingga `Seq Scan` untuk list fakultas/prodi wajar. Pencarian login idealnya memiliki functional index pada `lower(email)` jika ukuran pengguna membesar, atau gunakan kolom email yang sudah dinormalisasi konsisten. Jangan mengklaim `Index Scan` hanya karena UNIQUE email tersedia.

### 2.2 Profil dan pengajuan seller

- **Tujuan:** Memuat identitas akademik/organisasi dan mendaftarkan permohonan seller.
- **Mekanisme:** Query profil memakai key relasional dan JOIN ke tabel master. Pengajuan dicegah duplikat PENDING oleh partial unique index `uq_pengajuan_pending`; bukan hanya validasi di UI.
- **Approve/reject:** `SELECT ... FOR UPDATE` mengunci satu baris pengajuan selama status dicek lalu diputuskan. APPROVED + seller mapping + role SELLER berada dalam satu transaksi, sehingga error di tengah jalan me-rollback seluruh perubahan.
- **Optimasi/plan:** Pencarian berdasarkan PK/FK dapat memakai indeks PK/unique. Query list PENDING bisa mengambil manfaat dari partial index bila predikat cocok, tetapi plan aktual perlu `EXPLAIN`.

### 2.3 Radar dan detail stand

- **Tujuan:** Menampilkan sesi yang relevan hari ini dalam WIB, termasuk sesi PRE_ORDER yang jendelanya masih buka, dan menampilkan item beserta pilihan varian/pickup.
- **Mekanisme:** Query sesi memakai JOIN organisasi/spot/fakultas dan `EXISTS` untuk PRE_ORDER. Produk seluruh sesi diambil dengan satu `ANY(%s)`, bukan satu query per sesi. Varian/pickup juga diambil batch setelah detail stand dimuat.
- **Optimasi/plan:** `idx_sesi_tgl_status` adalah B-tree `(tanggal_jualan,status_sesi)`, tetapi file `04_indexes.sql` manual. Jika belum diterapkan, sesi bisa `Seq Scan`; join master ber-ID bisa memakai PK. `EXISTS` perlu indeks yang cocok pada child FK (unique `(id_sesi,id_produk)` sudah ada di `sesi_produk`). Filter harga/kategori dijalankan pada query produk, bukan SQL awal daftar sesi.
- **Plan empiris:** Arsip hasil berbeda tetapi relevan, `reports/benchmark/raw_explain_after.txt`, mengukur query skenario Radar yang lebih sederhana `tanggal_jualan + status_sesi`: `Index Scan using idx_sesi_tgl_status`, 0.025 ms (lihat juga `reports/benchmark/benchmark-results.md`). Itu bukti untuk query benchmark tersebut, bukan jaminan query lengkap endpoint `/radar` mendapat plan identik.

### 2.4 Checkout dan anti-overselling

- **Tujuan:** Validasi satu sesi + item, kurangi kuota, buat header/detail pesanan, catat ledger perubahan kuota, dan kembalikan total.
- **Mekanisme:** `pg_advisory_xact_lock(id_sesi)` menserialkan checkout dari sesi yang sama di endpoint API; ini juga melindungi pengecekan kode pickup yang unik per sesi (kode belum memiliki UNIQUE constraint di schema). Setiap item kemudian memakai `UPDATE ... WHERE kuota_sisa >= jumlah RETURNING`; UPDATE mengambil row lock PostgreSQL. Produk diproses urut `id_sesi_produk` agar urutan lock stabil dan risiko deadlock turun.
- **Atomicity:** Semua berada dalam satu `transaction()`. Jika satu item tidak cukup, query gagal dan perubahan kuota/item sebelumnya di transaksi yang sama ikut rollback. Ini bukan proses “kurangi kuota lalu kompensasi” pada kegagalan checkout.
- **Perbedaan dengan `03_queries.sql`:** Fungsi API menjalankan SQL inline; function `sp_buat_pesanan` adalah demonstrasi terpisah. Hindari mengklaim endpoint memanggil stored function.
- **Index/plan:** Pengambilan sesi produk berdasar PK; update stok berdasar PK `id_sesi_produk`. Lock adalah mekanisme concurrency, bukan query plan scan. Tidak memakai `SELECT ... FOR UPDATE` eksplisit pada kuota karena `UPDATE` sendiri memperoleh row lock.

### 2.5 Order detail, riwayat, pembayaran, dan pembatalan

- **Tujuan:** Mengembalikan ringkasan dan detail milik buyer, mengonfirmasi pembayaran QRIS, atau membatalkan pesanan PENDING.
- **Mekanisme:** `pesanan_danus` dipartisi RANGE berdasarkan `waktu_pesan`; PK kompositnya `(id_pesanan,waktu_pesan)`. Query detail menyaring `id_pesanan` dan `id_mahasiswa`, tapi tidak memiliki `waktu_pesan`; jangan menjanjikan partition pruning untuk lookup ini. Detail item memakai pasangan `id_pesanan,waktu_pesan` untuk join ke header/partisi.
- **Pembayaran/batal:** `SELECT ... FOR UPDATE` memastikan transisi dibaca/diperbarui secara serial. `restore_quota` menambah stok dan menulis `log_kuota` dalam transaksi pembatalan yang sama.
- **Riwayat:** Filter `id_mahasiswa` + urut waktu cocok dengan indeks kandidat `(id_mahasiswa,waktu_pesan DESC)` di file indeks manual. Karena tabel berpartisi waktu, plan dapat berupa `Merge Append` dengan scan indeks pada banyak partisi ketika tidak ada filter tanggal; itulah yang tercatat pada benchmark historis riwayat.
- **QRIS:** Backend hanya menyimpan URL QRIS dan timestamp buyer menyatakan sudah bayar. Tidak ada integrasi payment gateway yang mengonfirmasi pembayaran otomatis.

### 2.6 Produk, sesi, dan antrean seller

- **Tujuan:** Mengelola katalog, kuota per sesi, mencegah jadwal bentrok, dan menerapkan state machine status pesanan.
- **Mekanisme produk:** Harga jual minimal harga modal dijaga di API dan CHECK constraint. Varian/pickup menjadi tabel terpisah dengan UNIQUE `(id_produk,nama_varian/metode_pickup)`; POST pembuatan produk dan pilihan berada dalam satu transaksi.
- **Mekanisme sesi:** Constraint GiST membandingkan `id_spot` dan overlap `tsrange`; indeks exclusion menolak overlap sekalipun dua transaksi insert bersamaan. Trigger `fn_validasi_sesi_produk` menegakkan jendela PRE_ORDER/READY_STOCK di database.
- **Mekanisme antrean:** Seller mengunci pesanan `FOR UPDATE OF p`, lalu mengubah status dengan syarat status lama pada `UPDATE`. Ini mencegah dua request memajukan satu pesanan dari state yang sama.
- **Optimasi/plan:** B-tree/partial index `idx_pesanan_antrean` (status PENDING/PAID) didefinisikan di 04_indexes.sql; harus diterapkan eksplisit. Pada antrean yang menyeleksi banyak baris dan JOIN tabel berukuran besar, Hash Join + Seq Scan bisa lebih murah. Benchmark tersimpan menunjukkan plan campuran: Index Scan di partisi pesanan untuk status, Hash Join, dan Seq Scan dimensi.

### 2.7 Kas, ETL, dan OLAP

- **Kas:** Hanya pesanan COMPLETED yang dijumlahkan. Rentang tanggal memakai batas bawah inklusif dan batas atas eksklusif dalam Asia/Jakarta, menjaga predicate pada `waktu_pesan` tetap sargable dan berpeluang melakukan partition pruning.
- **ETL:** Tabel DW ber-grain satu baris per item pesanan COMPLETED. Dimensi di-upsert menurut business key; fakta memakai `id_detail` sebagai key dan `ON CONFLICT DO NOTHING`, jadi rerun ETL tidak menggandakan fakta. Setelah itu materialized view omzet bulanan di-refresh. Proses dijalankan di satu transaksi.
- **OLAP:** Fakta di-join ke dimensi waktu/jam/spot/organisasi/produk. `ROLLUP` memberi subtotal hierarkis; `CUBE` mengembalikan semua kombinasi grouping (hingga `2^n` grouping sets); `NULL` pada dimensi menandai subtotal/grand total. Heatmap mengelompokkan jam × wilayah fakultas.
- **Indeks:** DW mempunyai indeks pada `id_waktu`, `id_spot_dw`, `id_produk_dw`; materialized view punya unique index `(tahun,bulan,wilayah_fakultas,kategori)`. Tidak ada bukti bahwa UI query OLAP menggunakan MV—router OLAP membaca fakta dan dimensi langsung.
- **Plan:** Agregasi yang membaca banyak fakta sering memilih Seq Scan + Hash Join/Aggregate; itu bisa benar dan lebih efisien daripada banyak random index lookup. Indeks saja bukan jaminan query lebih cepat.

### 2.8 Expiry, recovery, dan WAL

- **Expiry:** Scheduler backend memindai pesanan PENDING yang lewat `kedaluwarsa_pada` dengan `FOR UPDATE SKIP LOCKED`, mengubah status CANCELLED, mengembalikan stok dan mencatat ledger di transaksi yang sama (`backend/app/jobs.py:L16-L59`). `SKIP LOCKED` memungkinkan beberapa worker membagi baris kerja tanpa memproses baris terkunci.
- **Pemicu:** Compose mengaktifkan scheduler default tiap 60 detik. Endpoint cron manual tersedia untuk deployment serverless. Maka timer 15 menit tidak berarti batal tepat pada detik ke-15; eksekusi job mengikuti interval scheduler.
- **WAL:** PostgreSQL membuat dan memutar WAL sebagai mekanisme internal durability/crash recovery. Codebase tidak mengimplementasikan WAL sendiri. Demo `make crash`/`make wal` adalah demonstrasi operasional terpisah; `pg_waldump` hanya membaca rekaman WAL untuk inspeksi.

### 2.9 Apa yang benar-benar diketahui tentang EXPLAIN

Jangan menjawab plan untuk endpoint live sebagai fakta tanpa menjalankan benchmark pada dataset/environment demo. Bukti yang tersedia:

| Kasus di arsip benchmark (dataset 105.000 order, 144.889 detail) | Plan/waktu terukur | Bukti |
|---|---|---|
| Radar harian, setelah indeks | `Index Scan using idx_sesi_tgl_status`, 0.025 ms | `reports/benchmark/raw_explain_after.txt` skenario 1 |
| Riwayat user, setelah indeks | `Merge Append` + `Index Scan` per partisi, 0.063 ms; seluruh partisi dipertimbangkan karena query tidak membatasi waktu | `reports/benchmark/raw_explain_after.txt` skenario 2 |
| Omzet bulanan | `Hash Join`; Seq Scan detail, Index Only Scan pada partisi bulan terpilih; sekitar 20.729 ms. Agregasi membaca seluruh detail menguntungkan Seq Scan. | `reports/benchmark/raw_explain_after.txt` skenario 3 |
| Antrean aktif | Index Scan pada beberapa partisi untuk status + Hash Join; dimensi pengguna/sesi Seq Scan | `reports/benchmark/raw_explain_after.txt` skenario 4 |
| Filter `date(waktu_pesan)=...` | Append seluruh partisi; Index Only Scan dengan filter pada partisi terisi dan scan default/kosong; 6.757 ms | `reports/benchmark/raw_explain_after.txt` skenario 5A |
| Filter rentang timestamp | `Index Only Scan` hanya partisi Nov 2026; 0.027 ms | `reports/benchmark/raw_explain_after.txt` skenario 5B |

Metrik adalah satu eksekusi tersimpan (2026-11-22, PostgreSQL 16, warm cache), bukan SLA dan bukan hasil dari instance demo sekarang. Laporan menampilkan 250.3× untuk komparasi sargability dengan data uji tersebut; jangan mengasumsikan hasil itu terulang persis.

## 3. 🎯 Antisipasi pertanyaan kritis dosen — FAQ siap ucap

1. **“Bagaimana mencegah dua buyer terakhir membeli stok yang sama?”**  
   “Kuota dikurangi oleh satu conditional `UPDATE ... WHERE kuota_sisa >= jumlah RETURNING`. PostgreSQL mengunci row yang diubah; request berikutnya mengevaluasi kuota terbaru. Seluruh order dan detail berada dalam satu transaksi, sehingga kegagalan rollback stok juga.”

2. **“Kalau item kedua gagal setelah item pertama stoknya terpotong, apa yang terjadi?”**  
   “Keduanya berada di `transaction()` yang sama. Exception membuat PostgreSQL rollback perubahan sebelumnya; kami tidak membiarkan stok terpotong sebagian. `log_kuota` dan detail juga tidak commit.”

3. **“Mengapa ada advisory lock kalau sudah ada row lock?”**  
   “Row lock conditional UPDATE melindungi kuota produk. Advisory transaction lock per sesi melindungi bagian lain yang scope-nya sesi—terutama pengecekan kode pickup unik yang belum punya UNIQUE constraint di schema. Keduanya punya tujuan berbeda dan lock otomatis dilepas saat transaksi selesai.”

4. **“Apakah partitioning membuat riwayat user otomatis lebih cepat?”**  
   “Tidak selalu. Partisi RANGE memakai waktu pesanan, jadi filter tanggal memberi pruning. Riwayat hanya memakai `id_mahasiswa`, sehingga perlu memeriksa indeks per partisi/`Merge Append`; arsip benchmark memang menunjukkan scan indeks pada partisi-partisi. Untuk lookup detail, kunci waktu ikut dipakai dalam join, tetapi endpoint header masih perlu menelusuri partisi.”

5. **“Apakah panel benchmark pasti menunjukkan Index Scan setelah indeks ditambahkan?”**  
   “Tidak. Mode normal menyerahkan keputusan ke planner; statistik, jumlah data, selektivitas, dan cache berpengaruh. Mode ‘tanpa indeks’ hanya menonaktifkan indexscan/bitmapscan dengan `SET LOCAL`, bukan menghapus indeks. Bukti arsip 105 ribu order menunjukkan variasi: sebagian query membaik, agregasi omzet justru tetap sekitar 20 ms.”

6. **“Apa bedanya `date(waktu_pesan)=...` dengan rentang timestamp?”**  
   “Membungkus kolom dengan fungsi menghambat pemakaian batas indeks dan partition pruning. Predikat `waktu_pesan >= awal AND waktu_pesan < hari_berikutnya` sargable, sehingga planner dapat memilih Index Only Scan pada partisi yang sesuai. Di arsip uji, sekitar 6.76 ms menjadi 0.027 ms; itu hasil dataset dan cache saat pengukuran.”

7. **“Apa yang dilakukan ROLLUP/CUBE dan bagaimana ETL mencegah duplikasi?”**  
   “Fakta DW satu baris per detail COMPLETED. ETL memakai `id_detail` sebagai key fakta dan `ON CONFLICT DO NOTHING`, lalu refresh materialized view. ROLLUP memberi subtotal bertingkat; CUBE memberi semua kombinasi subtotal dimensi. Ini query analitik di DW, terpisah dari transaksi OLTP.”

8. **“Pesanan PENDING kedaluwarsa tepat 15 menit?”**  
   “Deadline disimpan 15 menit setelah dibuat, tetapi job memeriksa secara periodik—default tiap 60 detik—dengan `FOR UPDATE SKIP LOCKED`, lalu CANCELLED, restore kuota, dan tulis log dalam transaksi. Jadi pembatalan dapat terlambat sampai interval job.”

## Catatan konsistensi dokumen dan demo

- **Sumber rute dan query yang paling tepercaya:** `frontend/src/App.tsx`, `backend/app/routers/*.py`, `db/*.sql`, serta `docs/SCRIPT_DEMO_FINAL.md`.
- `danusgo_presentation_source.md` dan `DanusGo_Presentation_Final.pptx` memiliki klaim/diagram lama yang tidak cocok dengan implementasi: deck menyebut Redis/PostgreSQL 15+, schema e-commerce generik, route produk/keranjang yang tidak terdaftar, serta contoh query `orders/products ... FOR UPDATE`. Compose saat ini menggunakan PostgreSQL 16 tanpa Redis; schema aktual memakai `pesanan_danus`, `detail_pesanan`, `sesi_produk`, dan tabel DanusGo. Jangan gunakan contoh slide itu sebagai SQL aplikasi.
- `reports/audit/project-audit.md` adalah audit awal bertanggal 22 November 2026 yang menyebut `03_queries.sql` masih stub dan belum ada hasil EXPLAIN. Itu bertentangan dengan isi SQL saat ini dan arsip benchmark yang sudah ada; gunakan `reports/audit/missing-evidence.md`, `reports/benchmark/benchmark-results.md`, dan file `raw_explain_*.txt` untuk bukti yang lebih baru.
- `docker-compose.yml` hanya memasang `01_schema.sql`, `02_seed_master.sql`, dan `06_dw_schema.sql` saat volume database kosong. `03_queries.sql`, indeks sekunder `04_indexes.sql`, dan eksperimen `05_partition.sql` tidak otomatis dijalankan. Keberadaan DDL di repo tidak membuktikan indeks/objek eksperimen sudah aktif pada database demo.
- Backend seluruhnya raw SQL lewat psycopg3; tidak ada ORM yang menyusun query di belakang layar. Database PostgreSQL memakai WAL bawaan; tidak ada custom WAL subsystem.
