# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

## P0 PRD alignment update (4 Desember 2026)

Perubahan frontend yang dibuat pada audit PRD DanusGo:

- Registrasi Buyer mengirim `POST /auth/register` dengan `nim`, `nama`, `email`, `no_hp`, `id_prodi`, dan `password`; login menerima identifier email atau NIM.
- Radar mengirim filter fakultas, spot, kategori, rentang harga, serta sort; data Buyer dipolling setiap 10 detik. Indikator kuota dan countdown sesi juga ditampilkan.
- Checkout mendukung keranjang beberapa item untuk satu sesi, pilihan varian, pilihan pickup per item, serta QRIS/CASH_COD. Jumlah item digabung pada produk-varian yang sama dan kuota dibatasi di UI; validasi atomik tetap wajib di backend/database.
- Dashboard OLAP menyediakan slice kategori dan dice rentang jam, dan tombol ETL manual melalui `POST /admin/etl/run`.
- Panel Bukti Performa mengirim mode `dengan_indeks` atau `tanpa_indeks` dan hanya body `skenario` serta `mode`, mengikuti kontrak PRD.
- URL API memakai `VITE_API_BASE_URL` dengan fallback `http://localhost:8000/api/v1`.

**Catatan integrasi:** PRD menetapkan master data read-only sebagai akses login, sedangkan form registrasi membutuhkan daftar fakultas/prodi sebelum user login. Backend perlu mengizinkan GET master fakultas/prodi secara publik untuk form registrasi, atau keputusan akses ini perlu diklarifikasi dan PRD diperbarui. Perubahan ini hanya frontend; transaksi stok, state transition, harga, dan otorisasi wajib ditegakkan backend/database.

## P1 PRD alignment update (4 Desember 2026)

- Seller: halaman manajemen Produk untuk tambah/edit produk, tambah/hapus varian dan metode pickup, dengan validasi harga jual tidak di bawah harga modal (FR-S01).
- Seller: halaman Sesi Jualan untuk membuat sesi, memilih spot/tanggal/jam, memilih produk dan kuota, mengatur jendela pesan untuk PRE_ORDER, membuka/menutup sesi, mengedit jam, menambah kuota, serta menghapus sesi UPCOMING (FR-S02).
- Seller: halaman Kas Danus menggunakan `GET /seller/kas` dengan filter tanggal dan group hari/produk/sesi; CSV melalui `GET /seller/kas/export.csv`. Ringkasan di UI memuat omzet, modal, dan laba yang berasal dari pesanan COMPLETED (FR-S05, BR-14).
- Seller: Dashboard, daftar pesanan/pickup, dan sesi jualan menyediakan filter tanggal Dari–Sampai; filter aktivitas memakai waktu pesanan atau tanggal sesi yang sesuai.
- Admin: halaman `/admin/pengajuan` memuat antrean `GET /admin/pengajuan-seller`, detail NIM/prodi/alasan/bukti, persetujuan dan penolakan dengan `catatan_admin` wajib (FR-D01, BR-12).
- Admin: Ringkasan, OLAP/heatmap, transaksi platform, moderasi stand, dan antrean pengajuan mendukung filter tanggal Dari–Sampai.
- Buyer: detail pesanan tersedia pada route `/pesanan/:id`; data diperoleh melalui `GET /pesanan/{id}` dan tombol pembatalan hanya ditampilkan saat status PENDING (FR-B06).

**Catatan kontrak API:** PRD menyebut endpoint buat sesi dan PATCH sesi tetapi belum menguraikan seluruh bentuk body item/penambahan kuota. Frontend saat ini mengirim item sesi sebagai `id_produk` + `kuota_awal` (ditambah jendela pesan PRE_ORDER) dan payload tambah kuota sebagai `tambah_kuota` berisi `id_sesi_produk` + `jumlah`. Pastikan implementasi backend memakai struktur yang sama atau sinkronkan payload sebelum integrasi final. Semua aturan bisnis/validasi transaksi tetap harus dijalankan backend/database.
