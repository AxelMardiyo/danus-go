# Panduan Deploy Gratis DanusGo (Supabase + Vercel Backend & Frontend)

Arsitektur produksi **100% gratis tanpa kartu kredit**:
- **Database & Storage:** Supabase (PostgreSQL + Storage public bucket untuk foto produk & QRIS)
- **Backend API:** Vercel (Python Serverless — project dengan Root Directory `backend`)
- **Frontend SPA:** Vercel (React + Vite — project dengan Root Directory `frontend`)

---

## 1. Siapkan Supabase (Database + Storage)

1. Buat project baru di [Supabase](https://supabase.com).
2. Buka **Connect** → pilih **Session pooler** (port `5432`, atau **Transaction pooler** port `6543`) dan salin connection string-nya:
   ```text
   postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require
   ```
3. Jalankan skema database secara berurutan lewat **Supabase SQL Editor** atau `psql`:
   - `db/01_schema.sql`
   - `db/02_seed_master.sql`
   - `db/06_dw_schema.sql`
4. *(Wajib agar foto produk & QRIS permanen)*:
   - Buka menu **Storage** → buat bucket **`danusgo-uploads`** dengan **Public bucket = ON**.
   - Buka **Project Settings → API** → salin **Project URL** (`https://<ref>.supabase.co`) dan **`service_role` key** (`secret`).

---

## 2. Deploy Backend di Vercel (`Root Directory: backend`)

1. Push semua perubahan repo ini ke **GitHub**.
2. Di [Vercel](https://vercel.com), klik **Add New → Project** → pilih repo GitHub kamu.
3. Atur:
   - **Project Name:** mis. `danusgo-api`
   - **Root Directory:** **`backend`**
   - **Framework Preset:** **Other** (Vercel otomatis mendeteksi Python + `api/index.py` + `requirements.txt`)
4. Tambahkan **Environment Variables**:
   - `DATABASE_URL` = connection string pooler Supabase (`?sslmode=require`)
   - `JWT_SECRET` = string acak panjang
   - `CORS_ORIGINS` = `*` *(nanti ubah ke domain frontend Vercel setelah langkah 3)*
   - `SUPABASE_URL` = `https://<ref>.supabase.co`
   - `SUPABASE_SERVICE_KEY` = `service_role` key Supabase
   - `SUPABASE_STORAGE_BUCKET` = `danusgo-uploads`
   - `CRON_SECRET` = *(opsional)* token rahasia untuk endpoint cron
5. Klik **Deploy**, lalu uji di browser:
   ```text
   https://<domain-backend>.vercel.app/health
   ```
   Pastikan muncul `{"status":"ok"}`.

---

## 3. Deploy Frontend di Vercel (`Root Directory: frontend`)

1. Di Vercel, klik **Add New → Project** → pilih **repo GitHub yang sama** lagi.
2. Atur:
   - **Project Name:** mis. `danusgo`
   - **Root Directory:** **`frontend`**
   - **Framework Preset:** **Vite**
3. Tambahkan **Environment Variable**:
   - `VITE_API_BASE_URL` = `https://<domain-backend>.vercel.app/api/v1`
4. Klik **Deploy**. Setelah domain frontend jadi (mis. `https://danusgo.vercel.app`), kembali ke project **Backend** di Vercel → **Settings → Environment Variables** → ubah `CORS_ORIGINS` menjadi `https://danusgo.vercel.app` lalu **Redeploy**.

---

## 4. Opsional: Auto-Expire Pesanan 15 Menit (Gratis)

Karena Vercel serverless tidak menjalankan background loop terus-menerus (`SCHEDULER_ENABLED` otomatis `false` di Vercel), kamu bisa memakai layanan cron gratis seperti [cron-job.org](https://cron-job.org) untuk memanggil endpoint berikut tiap 1–5 menit:
- **URL:** `https://<domain-backend>.vercel.app/api/v1/internal/cron-jobs`
- **Header (jika `CRON_SECRET` diisi):** `Authorization: Bearer <CRON_SECRET>`
