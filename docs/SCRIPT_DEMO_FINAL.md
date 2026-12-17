# Script & Panduan Demo Final — DanusGo
**Campus Danusan & Food Tracking Hub**  
*Proyek Akhir Mata Kuliah Basis Data Lanjut*

---

## 1. Informasi Umum & Pembagian Peran
- **Estimasi Durasi Total:** 12–15 menit (termasuk sesi pembuktian OLAP & Benchmark).
- **Rekomendasi Pembagian Presenter (jika berkelompok 3 orang):**
  - **Presenter 1 (Host & Buyer Flow):** Pembukaan, Autentikasi (`/login`), Profil (`/profil`), Ajukan Seller (`/ajukan-seller`), Radar Jajanan & Checkout (`/`), Detail Pesanan (`/pesanan/:id`).
  - **Presenter 2 (Seller Flow):** Portal Seller (`/seller`, `/seller/produk`, `/seller/sesi`, `/seller/kas`), QRIS, Verifikasi Pickup.
  - **Presenter 3 (Admin & Basis Data Lanjut):** Pusat Kendali Admin (`/admin/*`), OLAP & ETL (`/admin/olap`), Bukti Performa / Benchmark (`/admin/benchmark`), serta demo CLI (Crash Recovery / Concurrency) jika diminta.

*(Jika presentasi dilakukan sendiri, cukup ikuti urutan Babak 1 hingga Babak 5 menggunakan 3 tab browser berbeda: Normal, Incognito, dan Profile/Container lain agar sesi Buyer, Seller, dan Admin tetap login bersamaan.)*

---

## 2. Pre-Flight Checklist (5 Menit Sebelum Demo)
- [ ] Backend API (`http://localhost:8000/api/v1`) dan Frontend berjalan normal.
- [ ] Database PostgreSQL aktif dengan data seed dan partisi siap.
- [ ] **Tab 1 (Buyer):** Siap di halaman `/login` (atau siapkan NIM/email baru untuk demo daftar akun).
- [ ] **Tab 2 (Seller):** Sudah login sebagai akun panitia danus terverifikasi di `/seller`.
- [ ] **Tab 3 (Admin):** Sudah login sebagai Admin (`admin@danusgo.local` / `ADMIN001`) di `/admin/ringkasan`.
- [ ] Siapkan 1 file gambar QRIS contoh di laptop untuk demo upload QRIS pada `/seller/kas`.

---

## 3. Pembukaan (00:00 – 01:00)

> **Naskah Bicara:**  
> *"Selamat pagi/siang Bapak/Ibu Dosen dan rekan-rekan sekalian. Pada kesempatan kali ini, kami akan mendemonstrasikan **DanusGo — Campus Danusan & Food Tracking Hub**, sebuah platform digital untuk memfasilitasi kegiatan dana usaha (danusan) mahasiswa di lingkungan kampus."*  
>  
> *"Selain menyelesaikan masalah nyata mahasiswa—seperti informasi jajanan danusan yang tersebar, pencatatan stok manual, hingga rekap kas panitia—DanusGo dirancang sebagai implementasi langsung konsep **Basis Data Lanjut**, mulai dari normalisasi skema, constraint dan trigger integritas data, transaksi atomik, partisi tabel berbasis zona waktu WIB, data warehouse Star Schema dengan kueri OLAP `ROLLUP` dan `CUBE`, hingga pembuktian performa indeks menggunakan `EXPLAIN ANALYZE`."*  
>  
> *"Demo hari ini akan mengikuti alur cerita end-to-end dari sudut pandang **Buyer**, **Seller**, hingga **Admin**."*

---

## 4. Babak 1 — Autentikasi, Profil, & Pengajuan Seller (01:00 – 03:00)

### Langkah 1.1: Masuk & Daftar Akun (`/login`)
- **Aksi di Layar:**
  1. Buka `/login`, klik tab **Daftar**.
  2. Pilih **Fakultas**, lalu pilih **Program Studi** (tunjukkan dropdown Prodi terfilter otomatis mengikuti Fakultas).
  3. Isi NIM, Nama, Email, No. HP, Password, lalu klik **Daftar**.
  4. Masuk menggunakan akun Buyer yang baru dibuat (atau akun Buyer demo).
- **Naskah Bicara:**  
  > *"Kita mulai dari halaman autentikasi `/login`. Saat mahasiswa mendaftar, pilihan Fakultas dan Program Studi dimuat langsung dari tabel master relasional. Keterhubungan user dengan Fakultas dan Prodi ini sangat penting karena nantinya akan digunakan di Data Warehouse untuk menganalisis tren pembeli per fakultas."*

### Langkah 1.2: Profil Saya (`/profil`)
- **Aksi di Layar:**
  1. Buka `/profil`.
  2. Tunjukkan badge role `BUYER`, informasi Prodi & Fakultas, serta form edit Nama, No. HP, dan Password.
- **Naskah Bicara:**  
  > *"Di halaman `/profil`, pengguna dapat melihat identitas akademiknya serta memperbarui data diri atau password. Nantinya, jika pengguna ini disetujui menjadi panitia danus (Seller), daftar organisasi yang ia kelola juga akan tampil di bagian bawah halaman ini."*

### Langkah 1.3: Ajukan Jadi Seller (`/ajukan-seller`)
- **Aksi di Layar:**
  1. Buka `/ajukan-seller`.
  2. Isi form pengajuan organisasi/program kerja danusan, lalu klik kirim.
- **Naskah Bicara:**  
  > *"Tidak semua mahasiswa bisa langsung membuka lapak. Untuk menjaga validitas panitia danus, mahasiswa harus mengajukan organisasi dan program kerjanya terlebih dahulu melalui halaman `/ajukan-seller` agar diverifikasi oleh Admin."*

---

## 5. Babak 2 — Portal Seller: Produk, Sesi Jualan, & Kas Danus (03:00 – 05:30)
*(Beralih ke **Tab 2 — Seller**)*

### Langkah 2.1: Manajemen Produk (`/seller/produk`)
- **Aksi di Layar:**
  1. Buka `/seller/produk`.
  2. Klik tambah produk (atau edit produk contoh): isi Nama Produk, Kategori (misal `MAKANAN_BERAT`), **Harga Modal**, **Harga Jual**, tipe penjualan (`READY_STOCK` atau `PRE_ORDER`), dan URL/foto produk, lalu simpan.
- **Naskah Bicara:**  
  > *"Sekarang kita masuk ke sudut pandang panitia danus di Portal Seller. Di `/seller/produk`, panitia dapat mengelola katalog jajanan. Perhatikan bahwa sistem memisahkan **Harga Modal** dan **Harga Jual** agar perhitungan margin keuntungan bersih di Kas Danus dapat dihitung otomatis."*

### Langkah 2.2: Sesi Jualan, Kuota, & Validasi Constraint (`/seller/sesi`)
- **Aksi di Layar:**
  1. Buka `/seller/sesi`.
  2. Pilih Spot Jualan, tanggal hari ini, jam mulai & jam selesai.
  3. *(Demo Constraint)* Jika memungkinkan, coba pilih Spot & jam yang sama dengan sesi lain yang sudah aktif untuk menunjukkan pesan error jadwal bentrok (`SESI_BENTROK`), lalu ubah ke jam/spot yang kosong.
  4. Centang produk yang ingin dijual, isi kuota stok. Tunjukkan perbedaan jika memilih produk `PRE_ORDER` (muncul jendela waktu pre-order) vs `READY_STOCK`. Simpan sesi.
- **Naskah Bicara:**  
  > *"Di halaman `/seller/sesi`, panitia membuka sesi jualan di spot kampus tertentu beserta kuota stoknya. Pada level PostgreSQL, kami menerapkan dua penjagaan integritas data:*  
  > *Pertama, **Exclusion Constraint (`SQLSTATE 23P01`)** yang menolak otomatis jika ada dua sesi beririsan di spot dan waktu yang sama.*  
  > *Kedua, trigger **`fn_validasi_sesi_produk`** yang memastikan produk `PRE_ORDER` wajib memiliki jendela waktu pemesanan, sedangkan `READY_STOCK` tidak."*

### Langkah 2.3: Kas Danus & Upload QRIS (`/seller/kas`)
- **Aksi di Layar:**
  1. Buka `/seller/kas`.
  2. Unggah gambar **QRIS organisasi**.
  3. Tunjukkan rekapitulasi Kas Danus: filter tanggal (`dari`–`sampai`), pengelompokan (`hari` / `produk` / `sesi`), dan tombol **Export CSV / XLSX**.
- **Naskah Bicara:**  
  > *"Di `/seller/kas`, panitia dapat mengunggah gambar QRIS organisasi agar pembeli bisa membayar secara non-tunai. Di sini juga tersedia rekap kas dan margin keuntungan otomatis yang dapat dikelompokkan per hari, produk, maupun sesi, serta diekspor ke CSV atau Excel untuk kebutuhan LPJ proker."*

---

## 6. Babak 3 — Radar Jajanan & Siklus Transaksi End-to-End (05:30 – 08:30)
*(Beralih antara **Tab 1 — Buyer** dan **Tab 2 — Seller**)*

### Langkah 3.1: Radar Jajanan (`/`)
- **Aksi di Layar (Tab Buyer):**
  1. Buka `/` (tab **Radar Jajanan**).
  2. Tunjukkan fitur filter **Spot**, **Kategori**, **Tipe Penjualan** (`READY_STOCK` / `PRE_ORDER`), dan **Pencarian**.
  3. Tambah jumlah item menggunakan tombol `+` (*quantity stepper*) pada produk yang baru dibuat Seller tadi, lalu klik **Checkout**.
- **Naskah Bicara:**  
  > *"Kembali ke sisi mahasiswa sebagai Buyer di halaman utama `/`. Melalui Radar Jajanan, mahasiswa bisa langsung mencari danusan yang sedang aktif di sekitar kampus, menyaring berdasarkan spot terdekat atau kategori makanan, dan melihat sisa kuota secara real-time."*

### Langkah 3.2: Checkout Overlay (`CheckoutPage`)
- **Aksi di Layar (Tab Buyer):**
  1. Pada overlay Checkout, tunjukkan pilihan metode pembayaran **QRIS** (aktif karena Seller sudah mengunggah QRIS) dan **Cash / COD**.
  2. Pilih **QRIS**, lalu klik konfirmasi pesanan.
- **Naskah Bicara:**  
  > *"Saat checkout, opsi QRIS otomatis aktif karena organisasi Seller sudah mengunggah QRIS. Ketika tombol pesan ditekan, backend menjalankan fungsi transaksi atomik di PostgreSQL untuk memotong kuota sesi dan menerbitkan kode pengambilan unik secara bersamaan—sehingga tidak akan terjadi overselling meskipun banyak mahasiswa memesan di detik yang sama."*

### Langkah 3.3: Detail Pesanan & Pembayaran QRIS (`/pesanan/:id`)
- **Aksi di Layar (Tab Buyer):**
  1. Di halaman `/pesanan/:id`, tunjukkan status `PENDING`, **countdown kedaluwarsa** (15 menit), dan gambar **QRIS** (klik untuk memperbesar).
  2. Klik tombol **"Saya Sudah Bayar"**.
  3. Catat/tunjukkan **Kode Pengambilan** yang tertera di halaman pesanan.
- **Naskah Bicara:**  
  > *"Buyer diarahkan ke `/pesanan/:id`. Di sini ada timer kedaluwarsa 15 menit—jika tidak dibayar tepat waktu, background job akan membatalkan pesanan dan mengembalikan kuota. Setelah memindai QRIS, Buyer menekan 'Saya Sudah Bayar'."*

### Langkah 3.4: Proses Pesanan & Verifikasi Pickup (`/seller`)
- **Aksi di Layar (Tab Seller):**
  1. Pindah ke `/seller`. Tunjukkan pesanan baru masuk di antrean.
  2. Klik konfirmasi pembayaran (`PAID`), lalu tandai siap diambil (`READY_TO_PICKUP`).
  3. Masuk ke bagian **Verifikasi Pickup**, ketik **Kode Pengambilan** dari halaman Buyer, lalu klik verifikasi/selesaikan. Status berubah menjadi `COMPLETED`.
- **Naskah Bicara:**  
  > *"Di dashboard `/seller`, panitia memverifikasi pembayaran masuk, menandai makanan siap diambil, dan terakhir melakukan verifikasi pickup menggunakan kode unik pembeli. Begitu selesai, status berubah menjadi `COMPLETED`."*

### Langkah 3.5: Pesanan Saya — Aktif vs Riwayat (`/`, tab Pesanan Saya)
- **Aksi di Layar (Tab Buyer):**
  1. Kembali ke `/` dan klik tab **Pesanan Saya**.
  2. Tunjukkan bahwa pesanan yang baru selesai sudah berpindah dari tab **Aktif** ke tab **Riwayat**.

---

## 7. Babak 4 — Pusat Kendali Admin (08:30 – 10:30)
*(Beralih ke **Tab 3 — Admin**)*

> **Naskah Pengantar Babak 4:**  
> *"Selanjutnya kita masuk ke **Pusat Kendali Admin** untuk melihat bagaimana pengelola platform menjaga tata kelola kampus."*

1. **Ringkasan Platform (`/admin/ringkasan`):**
   - *Aksi:* Tunjukkan KPI ringkasan platform, pintasan navigasi cepat, dan fitur export.
2. **Pengajuan Seller (`/admin/pengajuan`):**
   - *Aksi:* Tunjukkan antrean pengajuan Seller (termasuk pengajuan dari Babak 1), lalu lakukan simulasi **Setujui (Approve)** atau **Tolak (Reject)**.
3. **Persetujuan Organisasi (`/admin/organisasi`):**
   - *Aksi:* Tunjukkan daftar organisasi, filter status, pencarian, dialog persetujuan/penolakan, dan export.
4. **Master Data (`/admin/master`) & Manajemen Pengguna (`/admin/pengguna`):**
   - *Aksi:* Buka `/admin/master` untuk menunjukkan pengelolaan **Fakultas**, **Program Studi**, dan **Spot Jualan**. Lalu buka `/admin/pengguna` untuk menunjukkan daftar user dan perannya.
5. **Moderasi Stand (`/admin/stand`), Transaksi Platform (`/admin/transaksi`), & Pengaturan (`/admin/pengaturan`):**
   - *Aksi:* Tunjukkan panel moderasi stand dan laporan pembeli di `/admin/stand`, pantau seluruh transaksi lintas organisasi di `/admin/transaksi` (+ export), dan tunjukkan `/admin/pengaturan`.

> **Naskah Penutup Babak 4:**  
> *"Seluruh halaman operasional admin ini dilengkapi pencarian, filter, dan ekspor laporan CSV/XLSX untuk memudahkan pengawasan dan audit."*

---

## 8. Babak 5 — Analitik OLAP, ETL, & Bukti Performa Indeks (10:30 – 13:30)
*(Masih di **Tab 3 — Admin**)*

### Langkah 5.1: Dashboard OLAP & ETL Data Warehouse (`/admin/olap`)
- **Aksi di Layar:**
  1. Buka `/admin/olap`.
  2. Klik tombol **"Jalankan ETL"**. Tunggu notifikasi selesai yang menampilkan jumlah baris `COMPLETED` yang dimuat dan durasi (`ms`).
  3. Centang filter **ROLLUP**, klik **Terapkan**; lalu ganti ke **CUBE**, klik **Terapkan**.
  4. Tunjukkan visualisasi grafik, **Heatmap jam ramai**, analisis per **Fakultas**, serta tombol **Export CSV / XLSX**.
- **Naskah Bicara:**  
  > *"Masuk ke bagian inti Basis Data Lanjut—pertama adalah **Dashboard OLAP** di `/admin/olap` yang menerapkan **Star Schema (`dw.*`)**."*  
  > *"Saat tombol **Jalankan ETL** ditekan, sistem mengekstrak transaksi yang sudah `COMPLETED` dari tabel OLTP ke tabel fakta dan dimensi di skema `dw`—termasuk pesanan yang baru saja kita selesaikan di Babak 3."*  
  > *"Dengan mengaktifkan opsi **ROLLUP** atau **CUBE**, kueri SQL melakukan agregasi multidimensi sekaligus untuk menghasilkan subtotal omzet berdasarkan waktu, jam, spot, hingga fakultas, yang divisualisasikan dalam grafik dan heatmap jam ramai."*

### Langkah 5.2: Bukti Performa / Benchmark Indeks (`/admin/benchmark`)
- **Aksi di Layar:**
  1. Klik sub-tab **Bukti Performa** (atau buka `/admin/benchmark`).
  2. Pilih skenario (misal **Radar harian** atau **Sargability buruk** vs **Sargability baik**), lalu klik **Jalankan Benchmark**.
  3. Tunjukkan perbandingan waktu eksekusi (`ms`) dan *query plan* `EXPLAIN ANALYZE` antara mode **Dengan Indeks** dan **Tanpa Indeks**.
  4. Klik tombol **Salin Plan** atau **Export** untuk menunjukkan hasil benchmark bisa didokumentasikan.
- **Naskah Bicara:**  
  > *"Kedua adalah halaman **Bukti Performa** di `/admin/benchmark`. Halaman ini mengeksekusi langsung `EXPLAIN ANALYZE` ke PostgreSQL pada dataset besar untuk membandingkan performa kueri **Tanpa Indeks** versus **Dengan Indeks** (`04_indexes.sql`)."*  
  > *"Kita juga menyertakan skenario **Sargability buruk vs baik** untuk membuktikan bagaimana penulisan kondisi `WHERE` yang tepat memungkinkan PostgreSQL memanfaatkan Index Scan dan Partition Pruning pada tabel `pesanan` yang dipartisi per bulan WIB."*

---

## 9. Sesi Opsional (Jika Diminta Pembuktian CLI / Terminal)
Jika dosen penguji ingin melihat pembuktian langsung di level terminal PostgreSQL:
1. **Crash Recovery & WAL (Bab 4):**
   - Jalankan `make psql`, mulai transaksi `BEGIN; UPDATE ...;` tanpa `COMMIT`.
   - Jalankan `make crash` (`SIGKILL` ke postmaster), lalu `make up && make logs` untuk menunjukkan proses *redo recovery* PostgreSQL, dan `make wal` untuk menampilkan 40 record terakhir dari `pg_waldump`.
2. **Uji Konkurensi:**
   - Jalankan `backend/scripts/concurrency_test.py` untuk membuktikan tidak ada *race condition* atau kuota minus saat banyak request pemesanan masuk bersamaan.

---

## 10. Penutup (13:30 – 14:00)

> **Naskah Bicara:**  
> *"Demikian demonstrasi lengkap aplikasi **DanusGo**—mulai dari alur Buyer, Seller, Admin, hingga pembuktian fitur Basis Data Lanjut seperti Constraint, Trigger, Transaksi Atomik, Partisi, Star Schema OLAP (`ROLLUP`/`CUBE`), dan Benchmark `EXPLAIN ANALYZE`. Terima kasih atas perhatiannya, kami persilakan apabila ada pertanyaan atau masukan."*

---

## Lampiran: Checklist Cakupan Semua Route (`App.tsx`)
- [x] `/login` (`LoginPage`) — Babak 1
- [x] `/profil` (`ProfilePage`) — Babak 1
- [x] `/ajukan-seller` (`ApplySellerPage`) — Babak 1
- [x] `/seller/produk` (`SellerPage`) — Babak 2
- [x] `/seller/sesi` (`SellerPage`) — Babak 2
- [x] `/seller/kas` (`SellerPage`) — Babak 2
- [x] `/` (`BuyerPage`: Radar & Pesanan Saya) — Babak 3
- [x] Checkout Overlay (`CheckoutPage`) — Babak 3
- [x] `/pesanan/:id` (`BuyerOrderDetailPage`) — Babak 3
- [x] `/seller` (`SellerPage`: Dashboard & Verifikasi Pickup) — Babak 3
- [x] `/admin/ringkasan` (`AdminOverviewPage`) — Babak 4
- [x] `/admin/pengajuan` (`AdminApplicationsPage`) — Babak 4
- [x] `/admin/organisasi` (`AdminOrganizationsPage`) — Babak 4
- [x] `/admin/master` (`AdminMasterPage`) — Babak 4
- [x] `/admin/pengguna` (`AdminUsersPage`) — Babak 4
- [x] `/admin/stand` (`AdminStandsPage`) — Babak 4
- [x] `/admin/transaksi` (`AdminTransactionsPage`) — Babak 4
- [x] `/admin/pengaturan` (`AdminSettingsPage`) — Babak 4
- [x] `/admin/olap` (`AdminOlapPage`) — Babak 5
- [x] `/admin/benchmark` (`AdminBenchmarkPage`) — Babak 5
- [x] `*` (`NotFound` 404) — Opsional jika mengetik URL acak
