<!-- ppt-master-schema: design-spec/v1 -->
# DanusGo - Design Spec

## I. Project Information

| Item | Value |
| --- | --- |
| Project Name | DanusGo |
| Canvas Format | PPT 16:9 |
| Page Count | 36 |
| Primary Language | id-ID |
| Target Audience | Dosen penguji, tim teknis |
| Communication Intent | Presentasi demo project end-to-end, highlight arsitektur dan query kompleks |
| Desired Audience Outcome | Pemahaman lengkap arsitektur, workflow demo, dan optimasi database |
| Core Message / Ask / Action | DanusGo: sistem e-commerce dengan database scaling, OLAP, dan constraint anti-overselling |
| Delivery Context | Presentation |
| Artifact Afterlife | Archive presentasi, revisi untuk defensi |
| Reading Mode | presentation |
| Content Strategy | presentation |
| Design Style | Modern minimalis, palet biru-putih |
| AI Image Acquisition Path | placeholder |
| Generation Mode | continuous |
| Spec Refinement | disabled |
| Speaker Notes | enabled — user instruction |
| Custom Animations | disabled — workflow default |
| Narration Audio | disabled — workflow default |
| Created Date | 2026-12-07 |

## II. Canvas Specification

| Property | Value |
| --- | --- |
| Format | PPT 16:9 |
| Dimensions | 1280 × 720 |
| viewBox | `0 0 1280 720` |
| Margins | 40 px kiri-kanan-bawah, 60 px atas |
| Content Area | 1200 × 600 |

## III. Visual Theme

### Theme Style

- **Mode**: custom
- **Visual style**: modern minimalis
- **Theme**: Branding DanusGo (e-commerce, modern, tech)
- **Tone**: Profesional, jelas, fokus data

### Color Scheme

| Role | HEX | Purpose |
| --- | --- | --- |
| Background | #FFFFFF | Slide background |
| Secondary background | #F8F9FA | Section highlights |
| Primary | #1E88E5 | Headline, icons, accents |
| Accent | #1565C0 | Hover, secondary action |
| Secondary accent | #29B6F6 | Info highlights |
| Body text | #212121 | Main text |
| Secondary text | #757575 | Caption, annotation |
| Divider | #E0E0E0 | Separator line |

## IV. Typography System

### Font Plan

| Role | Character (Reference) | Primary | English if non-English | Fallback tail |
| --- | --- | --- | --- | --- |
| Title | Headline | Inter | Inter | Arial, sans-serif |
| Body | Body | Inter | Inter | Arial, sans-serif |

- **Typography upgrade (Reference)**: Inter → Calibri (PPT default fallback) saat instalasi PPTX
- **Title stack**: Inter, Calibri, Arial, sans-serif
- **Body stack**: Inter, Calibri, Arial, sans-serif

### Font Size Hierarchy

| Purpose | Anchor Size (px) |
| --- | ---: |
| Body | 24 |
| Title | 44 |
| Subtitle | 32 |
| Annotation | 18 |

## V. Layout Principles

### Deck-wide Direction

- **Hierarchy direction**: top-down: headline → subtitle → list → detail
- **Composition tendency**: balanced center-left alignment, visual weight kanan untuk ilustrasi
- **Cross-page continuity**: nomor slide, header (logo dan judul), footer (nama tim dan halaman)
- **Spacing posture**: open dengan block yang jelas
- **Spacing anchors**: page margin 40 px, block gap 32 px, column gutter 24 px, corner radius 8 px, body leading 32 px

## VI. Icon Usage Specification

- **Primary bundled library**: tabler-filled
- **Brand-logo library**: none

| Icon Path | Suitable Scenarios |
| --- | --- |
| icon-park-outline:product | Product management slide |
| icon-park-outline:order | Transaction/checkout slide |
| icon-park-outline:store | Seller dashboard slide |
| icon-park-outline:database | Database/schema slide |
| icon-park-outline:chart | OLAP/Analytics slide |

## VII. Visualization Reference List

(empty — no predefined chart/table templates)

## VIII. Image Resource List

| Filename | Dimensions | Ratio | Purpose | Type | Image pattern | Crop Policy | Acquire Via | Status | Reference | text_policy | page_role |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| placeholder-cover.png | 1280×720 | 16:9 | Cover slide background | Placeholder | Full-bleed biru gradasi | no-crop | placeholder | Pending | — | — | — |
| placeholder-erd.png | 960×540 | 16:9 | ERD slide | Placeholder | Full-bleed diagram grid | no-crop | placeholder | Pending | — | — | — |
| placeholder-flow.png | 960×540 | 16:9 | User flow slide | Placeholder | Full-bleed flowchart | no-crop | placeholder | Pending | — | — | — |
| placeholder-sitemap.png | 960×540 | 16:9 | Sitemap slide | Placeholder | Full-bleed sitemap | no-crop | placeholder | Pending | — | — | — |
| placeholder-buyer-demo.png | 960×540 | 16:9 | Buyer demo step | Placeholder | Browser window mockup | no-crop | placeholder | Pending | — | — | — |
| placeholder-seller-product.png | 960×540 | 16:9 | Seller product management | Placeholder | Browser window mockup | no-crop | placeholder | Pending | — | — | — |
| placeholder-seller-sesi.png | 960×540 | 16:9 | Seller sesi management | Placeholder | Browser window mockup | no-crop | placeholder | Pending | — | — | — |
| placeholder-seller-kasir.png | 960×540 | 16:9 | Seller kasir/checkout | Placeholder | Browser window mockup | no-crop | placeholder | Pending | — | — | — |
| placeholder-checkout.png | 960×540 | 16:9 | Buyer checkout flow | Placeholder | Browser window mockup | no-crop | placeholder | Pending | — | — | — |
| placeholder-pickup.png | 960×540 | 16:9 | Pickup process | Placeholder | Browser window mockup | no-crop | placeholder | Pending | — | — | — |
| placeholder-admin-dashboard.png | 960×540 | 16:9 | Admin dashboard | Placeholder | Browser window mockup | no-crop | placeholder | Pending | — | — | — |
| placeholder-admin-report.png | 960×540 | 16:9 | Admin laporan | Placeholder | Browser window mockup | no-crop | placeholder | Pending | — | — | — |
| placeholder-olap.png | 960×540 | 16:9 | OLAP dashboard | Placeholder | Chart dashboard mockup | no-crop | placeholder | Pending | — | — | — |
| placeholder-benchmark.png | 960×540 | 16:9 | Benchmark result | Placeholder | Table/summary mockup | no-crop | placeholder | Pending | — | — | — |

## IX. Content Outline

### Part 1: Overview

#### Slide 01 - Cover

- **Audience move**: Perhatian terpental → Fokus penuh
- **Relationships**: Judul utama, subtitle, logo tim, tanggal
- **Title**: DanusGo — Sistem E-commerce Modern
- **Core message**: Presentasi demo end-to-end: arsitektur, workflow, query kompleks, OLAP, benchmark
- **Content**:
  - Judul: DanusGo — Sistem E-commerce Modern dengan Database Scaling
  - Subtitle: Presentasi Final Project Basis Data Lanjut
  - Tim: [Nama anggota]
  - Dosen Penguji: [Nama dosen]
  - Tanggal: 7 Desember 2026

#### Slide 02 - Agenda

- **Audience move**: Tahu isi → Siap mengikuti alur
- **Relationships**: 5 babak, ringkasan demo dan teknis
- **Title**: Agenda Presentasi
- **Core message**: Alur presentasi terstruktur dalam 5 babak
- **Content**:
  - Babak 1: Registrasi & Profil
  - Babak 2: Seller Flow (Produk, Sesi, Kasir)
  - Babak 3: Transaksi End-to-End (Checkout, Pickup)
  - Babak 4: Admin Control & Dashboard
  - Babak 5: OLAP Dashboard & Benchmark

#### Slide 03 - Latar Belakang & Masalah

- **Audience move**: Konteks umum → Masalah spesifik
- **Relationships**: Latar belakang e-commerce, gap, tantangan database
- **Title**: Latar Belakang & Masalah
- **Core message**: E-commerce butuh database yang scalable, konsisten, dan analytical
- **Content**:
  - E-commerce tumbuh pesat, traffic tinggi
  - Tantangan: concurrency, data integrity, reporting
  - Masalah: overselling, slow query, no analytical reporting

#### Slide 04 - Arsitektur Sistem

- **Audience move**: Gambaran umum → Layer detail
- **Relationships**: Frontend (React), Backend (FastAPI), Database (PostgreSQL), Cache (Redis)
- **Title**: Arsitektur Sistem
- **Core message**: 4-layer architecture dengan separation concern yang jelas
- **Content**:
  - Frontend: React (frontend/src/App.tsx)
  - Backend: FastAPI (backend/app/routers/*.py)
  - Database: PostgreSQL 15+ dengan extension
  - Cache: Redis untuk session & cache

#### Slide 05 - Database Schema Overview

- **Audience move**: Konsep → Struktur nyata
- **Relationships**: Tabel-tabel utama dan relasi
- **Title**: Database Schema Overview
- **Core message**: 12 tabel utama dengan foreign key integrity
- **Content**:
  - Users, Products, ProductImages, Categories
  - Sessions, SessionProducts, Carts, CartItems
  - Orders, OrderItems, Payments, Addresses

#### Slide 06 - ERD (Entity Relationship Diagram)

- **Audience move**: Visual → Relasi tangible
- **Relationships**: ERD visual (placeholder)
- **Title**: ERD
- **Core message**: 12 tabel utama dengan relasi foreign key & cascade
- **Content**:
  - [Screenshot: ERD diagram]

#### Slide 07 - User Flow & Sitemap

- **Audience move**: Alur abstrak → Sitemap nyata
- **Relationships**: User journey map, sitemap page hierarchy
- **Title**: User Flow & Sitemap
- **Core message**: Flow Buyer/Seller/Admin terstruktur
- **Content**:
  - Buyer: register → browse → cart → checkout → pickup
  - Seller: register → add product → manage sesi → kasir
  - Admin: login → dashboard → report → user/product management
  - [Screenshot: sitemap]

#### Slide 08 - Demo: Registrasi & Profil (Babak 1)

- **Audience move**: Demo plan → Flow konkret
- **Relationships**: Babak 1: registrasi, login, profil
- **Title**: Demo Babak 1: Registrasi & Profil
- **Core message**: End-to-end user onboarding flow
- **Content**:
  - Regis buyer (email, password, nama, alamat)
  - Regis seller (tambah data toko)
  - Login & home page
  - [Screenshot: registrasi/login]

### Part 2: Seller Flow

#### Slide 09 - Demo: Seller Product Management (Babak 2.1)

- **Audience move**: Demo plan → Seller task
- **Relationships**: Product CRUD, image upload, category selection
- **Title**: Demo Babak 2.1: Product Management
- **Core message**: Seller add/manage products dengan image
- **Content**:
  - Add product (nama, kategori, harga, stok)
  - Upload product images (multi)
  - Edit/delete product
  - [Screenshot: product list/add]

#### Slide 10 - Demo: Seller Sesi Management (Babak 2.2)

- **Audience move**: Demo plan → Sesi logistics
- **Relationships**: Sesi CRUD, product assignment, timing
- **Title**: Demo Babak 2.2: Sesi Management
- **Core message**: Seller manage sessions untuk pickup timing
- **Content**:
  - Add session (nama, start/end time)
  - Edit/delete session
  - Assign product ke sesi
  - [Screenshot: session list]

#### Slide 11 - Demo: Seller Kasir (Babak 2.3)

- **Audience move**: Demo plan → Payment flow
- **Relationships**: Cart → checkout → payment → order
- **Title**: Demo Babak 2.3: Kasir & Checkout
- **Core message**: Seller handle transaction end-to-end
- **Content**:
  - View cart items
  - Checkout (pilih sesi, alamat)
  - Payment confirmation
  - [Screenshot: kasir/checkout]

### Part 3: Transaction & User Flow

#### Slide 12 - Demo: Buyer Checkout (Babak 3.1)

- **Audience move**: Demo plan → Buyer task
- **Relationships**: Cart, checkout, address selection
- **Title**: Demo Babak 3.1: Buyer Checkout
- **Core message**: Buyer complete purchase dari frontend
- **Content**:
  - View cart summary
  - Select address
  - Choose session pickup
  - [Screenshot: checkout page]

#### Slide 13 - Demo: Buyer Pickup (Babak 3.2)

- **Audience move**: Demo plan → Pickup flow
- **Relationships**: Order status, pickup validation
- **Title**: Demo Babak 3.2: Pickup Process
- **Core message**: Buyer complete pickup dengan order verification
- **Content**:
  - Order list & status
  - Pickup confirmation
  - [Screenshot: pickup page]

#### Slide 14 - Query Kompleks 1: ROLLUP

- **Audience move**: Query plan → Aggregation
- **Relationships**: Query SQL, result, explanation
- **Title**: Query Kompleks 1: ROLLUP
- **Core message**: Agregasi penjualan per kategori & total
- **Content**:
  - Query: `SELECT category, SUM(amount) FROM orders GROUP BY ROLLUP(category)`
  - Result: subtotal per kategori + grand total
  - [Screenshot: query execution]

#### Slide 15 - Query Kompleks 2: CUBE

- **Audience move**: Query plan → Multi-dimensi
- **Relationships**: Query SQL, result, explanation
- **Title**: Query Kompleks 2: CUBE
- **Core message**: Agregasi penjualan per kategori & payment type
- **Content**:
  - Query: `SELECT category, payment_type, SUM(amount) FROM orders GROUP BY CUBE(category, payment_type)`
  - Result: semua kombinasi subtotal
  - [Screenshot: query execution]

#### Slide 16 - Query Kompleks 3-5: Constraint/Trigger/Partisi

- **Audience move**: Query plan → Integrity & performance
- **Relationships**: Heatmap jam sibuk, exclusion constraint, row-level lock
- **Title**: Query Kompleks 3-5: Heatmap, Constraint, Lock
- **Content**:
  - Heatmap jam sibuk: `WITH ... GROUP BY EXTRACT(hour FROM ...)`
  - Exclusion constraint (GIST): anti-overlap sesi
  - Row-level locking: `SELECT ... FOR UPDATE`
  - [Screenshot: execution]

### Part 4: Admin & Analytics

#### Slide 17 - Demo: Admin Dashboard (Babak 4.1)

- **Audience move**: Demo plan → Admin overview
- **Relationships**: User, product, order, revenue stats
- **Title**: Demo Babak 4.1: Admin Dashboard
- **Core message**: Admin overview stats & metrics
- **Content**:
  - Total users, products, orders, revenue
  - Active users, recent orders
  - [Screenshot: dashboard]

#### Slide 18 - Demo: Admin User Management (Babak 4.2)

- **Audience move**: Demo plan → User CRUD
- **Relationships**: User list, role change, status
- **Title**: Demo Babak 4.2: User Management
- **Core message**: Admin manage user accounts
- **Content**:
  - User list (buyer/seller/admin)
  - Change role/status
  - Delete user
  - [Screenshot: user management]

#### Slide 19 - Demo: Admin Product & Report (Babak 4.3)

- **Audience move**: Demo plan → Product & report
- **Relationships**: Product list, report export
- **Title**: Demo Babak 4.3: Product & Report
- **Core message**: Admin product management & report export
- **Content**:
  - Product list & search
  - Export report (CSV/Excel)
  - [Screenshot: product/report]

#### Slide 20 - OLAP Dashboard

- **Audience move**: Demo plan → Analytics
- **Relationships**: Cube view, metrics, filters
- **Title**: OLAP Dashboard
- **Core message**: Multi-dimensional analytics dengan OLAP cube
- **Content**:
  - Sales per kategori & payment type (CUBE result)
  - Time series trend
  - Filter: date, category, payment
  - [Screenshot: OLAP dashboard]

#### Slide 21 - Benchmark & Performance

- **Audience move**: Demo plan → Performance proof
- **Relationships**: Query time, scaling, optimization
- **Title**: Benchmark & Performance
- **Core message**: Query optimization proof dengan benchmark
- **Content**:
  - Query time: ROLLUP, CUBE, join-heavy
  - Index impact: with/without index
  - Concurrency test: 100 user parallel
  - [Screenshot: benchmark result]

#### Slide 22 - Query Kompleks: Heatmap Jam Sibuk

- **Audience move**: Query plan → Heatmap
- **Relationships**: Query SQL, heatmap result
- **Title**: Query Kompleks: Heatmap Jam Sibuk
- **Core message**: Analisis jam sibuk transaksi
- **Content**:
  - Query: `EXTRACT(hour FROM created_at), COUNT(*)`
  - Heatmap visual (table/grid)
  - [Screenshot: heatmap]

#### Slide 23 - Query Kompleks: Exclusion Constraint (GIST)

- **Audience move**: Query plan → Integrity
- **Relationships**: Constraint SQL, insert test
- **Title**: Query Kompleks: Exclusion Constraint (GIST)
- **Core message**: Anti-overlap sesi dengan GIST
- **Content**:
  - Constraint: `EXCLUDE USING GIST (session_id WITH =, tsrange(start_time, end_time) WITH &&)`
  - Insert error on overlap
  - [Screenshot: constraint test]

#### Slide 24 - Query Kompleks: Row-Level Locking

- **Audience move**: Query plan → Concurrency
- **Relationships**: Lock SQL, anti-overselling
- **Title**: Query Kompleks: Row-Level Locking
- **Core message**: Anti-overselling dengan `SELECT FOR UPDATE`
- **Content**:
  - Query: `SELECT * FROM products WHERE id = ? FOR UPDATE`
  - Test concurrent transaction
  - [Screenshot: lock test]

#### Slide 25 - Tantangan & Solusi

- **Audience move**: Problem → Solution
- **Relationships**: Challenge list, mitigation, result
- **Title**: Tantangan & Solusi
- **Core message**: 4 tantangan besar dengan solusi teknis
- **Content**:
  - Concurrency & overselling → Row-level lock
  - Slow OLAP query → Index & partition
  - Data consistency → Constraint & trigger
  - User experience → Cache & async

#### Slide 26 - Kesimpulan

- **Audience move**: Review → Final takeaway
- **Relationships**: Summary arsitektur, fitur, query
- **Title**: Kesimpulan
- **Core message**: DanusGo: arsitektur solid, query kompleks, demo sukses
- **Content**:
  - Arsitektur 4-layer terstruktur
  - 12 tabel dengan constraint & trigger
  - Query kompleks: ROLLUP, CUBE, Heatmap, Constraint, Lock
  - Demo 5 babak end-to-end
  - OLAP dashboard & benchmark validasi

#### Slide 27 - Q&A

- **Audience move**: Presentasi selesai → Interaksi
- **Relationships**: Terbuka untuk pertanyaan
- **Title**: Q&A
- **Core message**: Terbuka untuk pertanyaan
- **Content**:
  - Terima kasih atas perhatiannya
  - Siap menjawab pertanyaan

#### Slide 28 - Appendix: Database Schema Detail

- **Audience move**: Review detail
- **Relationships**: Schema per tabel
- **Title**: Appendix: Database Schema
- **Core message**: Detail schema per tabel untuk referensi
- **Content**:
  - Users, Products, Categories, Sessions, Carts
  - Orders, Payments, Addresses, ProductImages
  - CartItems, SessionProducts

#### Slide 29 - Appendix: API Endpoint Summary

- **Audience move**: Review detail
- **Relationships**: Endpoint per module
- **Title**: Appendix: API Endpoint Summary
- **Core message**: Endpoint per role (Buyer/Seller/Admin)
- **Content**:
  - Buyer: auth, product, cart, order, payment
  - Seller: auth, product, sesi, kasir
  - Admin: auth, user, product, report

#### Slide 30 - Appendix: Frontend Route Summary

- **Audience move**: Review detail
- **Relationships**: Route per halaman
- **Title**: Appendix: Frontend Route Summary
- **Core message**: Route mapping di App.tsx
- **Content**:
  - /register, /login, /profile
  - /products, /product/:id, /cart, /checkout
  - /seller/products, /seller/sessions, /seller/kasir
  - /admin/dashboard, /admin/users, /admin/products

#### Slide 31 - Appendix: Demo Script Detail (Babak 1)

- **Audience move**: Review detail
- **Relationships**: Script babak 1
- **Title**: Appendix: Demo Script Babak 1
- **Content**:
  - Regis buyer: input, validation, redirect
  - Regis seller: input, toko data, redirect
  - Login: cred, session, home
  - Profile: view/edit

#### Slide 32 - Appendix: Demo Script Detail (Babak 2)

- **Audience move**: Review detail
- **Relationships**: Script babak 2
- **Title**: Appendix: Demo Script Babak 2
- **Content**:
  - Add product: form, image upload, validation
  - Manage session: CRUD, assign product
  - Kasir: cart view, checkout, payment

#### Slide 33 - Appendix: Demo Script Detail (Babak 3)

- **Audience move**: Review detail
- **Relationships**: Script babak 3
- **Title**: Appendix: Demo Script Babak 3
- **Content**:
  - Checkout: cart, address, session
  - Pickup: order list, confirm pickup

#### Slide 34 - Appendix: Demo Script Detail (Babak 4)

- **Audience move**: Review detail
- **Relationships**: Script babak 4
- **Title**: Appendix: Demo Script Babak 4
- **Content**:
  - Dashboard: stats, active users
  - User management: list, role change
  - Product/report: list, export

#### Slide 35 - Appendix: Query Detail & Execution Plan

- **Audience move**: Review detail
- **Relationships**: Query SQL, explain plan
- **Title**: Appendix: Query Detail & Execution Plan
- **Content**:
  - ROLLUP/CUBE execution plan
  - Index usage analysis
  - Lock behavior trace

#### Slide 36 - Terima Kasih

- **Audience move**: Penutupan
- **Relationships**: Gratitude, contact
- **Title**: Terima Kasih
- **Core message**: Terima kasih, silakan tanya
- **Content**:
  - Terima kasih atas perhatiannya
  - Tim DanusGo
  - [Email/NIM]

## X. Speaker Notes Requirements

- **Generation**: enabled
- **Filename**: match each slide name (P01.md, P02.md, ..., P36.md) di `notes/`
- **Content**: narasi lengkap setiap slide, timing estimasi, poin kunci
- **Total duration**: ~20 menit (rata-rata ~33 detik per slide)
- **Notes style**: formal-profesional
- **Presentation purpose**: Presentasi demo project end-to-end, highlight arsitektur dan query kompleks
