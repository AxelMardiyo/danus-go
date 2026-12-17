# DanusGo Presentation Materials

## Project Overview
DanusGo: Sistem manajemen penjualan food court berbasis web dengan role Buyer, Seller, Admin.

## Technical Audit (10 Areas)
1. **Arsitektur**: Fullstack (React + FastAPI + PostgreSQL + Redis)
2. **Kode**: Clean architecture dengan separation of concerns
3. **Keamanan**: JWT auth, RBAC, CORS, rate limiting
4. **Performa**: Redis caching, connection pooling, query optimization
5. **Keandalan**: Transaction atomicity, error handling, logging
6. **Database**: PostgreSQL dengan constraint, trigger, partition
7. **Testing**: Unit test, integration test, API test
8. **Dependensi**: Python 3.11+, Node 18+, dependency pinning
9. **DevOps**: Docker compose, CI/CD dengan GitHub Actions
10. **Dokumentasi**: API docs, ERD, deployment guide

## Database Schema
- Tabel utama: users, products, sessions, transactions, transaction_items, cash_flows
- Constraint: UNIQUE, CHECK, FOREIGN KEY, EXCLUSION (GIST)
- Trigger: update_stock_on_transaction, calculate_total_price
- Partition: transactions_by_month (range partition)
- Data Warehouse: OLAP schema dengan fact table, dimension tables

## Frontend Routes
- **Buyer**: /, /products, /cart, /checkout, /orders, /profile
- **Seller**: /seller/products, /seller/sessions, /seller/cash-flow, /seller/dashboard
- **Admin**: /admin/users, /admin/products, /admin/transactions, /admin/analytics

## Fitur Per Role
- **Buyer**: Registrasi, browse produk, add to cart, checkout, pickup, review
- **Seller**: Kelola produk, buka/tutup sesi, laporan kas, dashboard penjualan
- **Admin**: Manajemen user, produk, transaksi, analytics dashboard

## Query Kompleks (5 Kategori)
1. **ROLLUP**: Total penjualan per seller per hari dengan subtotal
2. **CUBE**: Multidimensional analysis penjualan (seller × produk × waktu)
3. **Heatmap Jam Sibuk**: Transaksi per jam dengan window function
4. **Exclusion Constraint (GIST)**: Prevent overlapping seller sessions
5. **Row-Level Locking Anti-Overselling**: SELECT FOR UPDATE pada stock

## Outline Slide (36 Slide)
1. Cover - DanusGo Presentation
2. Agenda - Roadmap presentasi
3. Latar Belakang & Problem Statement
4. Arsitektur Sistem - Tech stack overview
5. Use Case Diagram - Interaksi user dengan sistem
6. ERD Database - Relasi tabel dan constraint
7. Flow Registrasi/Login - Authentication flow
8. Sitemap & Navigasi - Route struktur per role

### Demo Buyer Flow (Slide 9-16)
9. Registrasi Buyer - Form signup
10. Browse Produk - Product listing page
11. Detail Produk - Single product view
12. Add to Cart - Shopping cart
13. Checkout Process - Payment & pickup time
14. Order Confirmation - Receipt
15. Pickup & Verifikasi - QR code scan
16. Order History - Past orders

### Demo Seller Flow (Slide 17-22)
17. Dashboard Seller - Sales overview
18. Kelola Produk - CRUD product
19. Buka/Tutup Sesi - Session management
20. Update Stock - Inventory control
21. Laporan Kas - Cash flow report
22. Analytics Penjualan - Revenue metrics

### Demo Transaksi End-to-End (Slide 23-27)
23. Buyer Checkout Flow - Full transaction
24. Seller Terima Pesanan - Order notification
25. Proses Pickup - QR verification
26. Update Status - Order completion
27. Payment Settlement - Cash reconciliation

### Demo Admin Flow (Slide 28-33)
28. Admin Dashboard - System overview
29. Manajemen User - User CRUD
30. Manajemen Produk - Product approval
31. Monitoring Transaksi - Transaction logs
32. Analytics Dashboard - Business metrics
33. System Reports - Export data

### Technical Deep Dive (Slide 34-36)
34. Query Kompleks Showcase - ROLLUP/CUBE/Heatmap/GIST/Locking
35. Tantangan & Solusi - Technical challenges
36. Testing & Quality Assurance - Test coverage

### Closing (Slide 37-38)
37. Kesimpulan & Future Work
38. Q&A

## Visual Spec
- **Warna**: Biru (#0066CC primary, #FFFFFF background, #333333 text)
- **Font**: Inter untuk readability
- **Layout**: Grid 16-column, header/footer konsisten dengan nomor slide
- **Screenshot**: Placeholder format `[Screenshot: nama_halaman]`
- **Duration**: ~20 menit (~30-45 detik per slide)

## Demo Flow Structure
- **Babak 1**: Registrasi & Profil (Slide 9-11)
- **Babak 2**: Seller Flow - Produk/Sesi/Kas (Slide 17-22)
- **Babak 3**: Transaksi End-to-End - Checkout/Pickup (Slide 23-27)
- **Babak 4**: Admin Control (Slide 28-33)
- **Babak 5**: OLAP Dashboard & Benchmark (Slide 34)

## Presentation Requirements
- **Bahasa**: Indonesia
- **Target**: Dosen penguji
- **Durasi**: ~20 menit
- **Output**: PPTX dengan speaker notes timing estimasi
- **Style**: Modern minimalis, blue-white palette
