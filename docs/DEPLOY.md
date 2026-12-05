# Panduan Deploy Gratis DanusGo (Supabase + Render + Vercel)

Arsitektur produksi gratis:
- **Database & Storage:** Supabase (PostgreSQL + Storage public bucket untuk foto produk & QRIS)
- **Backend API:** Render (Web Service Free, Docker)
- **Frontend SPA:** Vercel (React + Vite)

----

## 1. Siapkan Supabase (Database + Storage)

1. Buat project baru di [Supabase](https://supabase.com).
2. Buka **Connect** → pilih **Session pooler** (port `5432`, IPv4-compatible untuk Render Free) dan salin connection string-nya:
   ```text
   postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require
   ```
   > **Catatan:** Jangan pakai *Direct connection* (`db.<ref>.supabase.co`) di Render Free karena Direct connection hanya mendukung IPv6.
3. Jalankan skema database secara berurutan lewat **Supabase SQL Editor** atau `psql`:
   - `db/01_schema.sql`
   - `db/02_seed_master.sql`
   - `db/06_dw_schema.sql`
   - *(Opsional untuk data demo awal)* `db/07_seed_demo.sql` atau script seed sesuai kebutuhan.
4. *(Agar foto produk & QRIS tidak hilang saat Render restart)*:
   - Buka menu **Storage** → buat bucket baru bernama **`danusgo-uploads`** dengan opsi **Public bucket = ON**.
   - Salin **Project URL** (`https://<ref>.supabase.co`) dan **service_role key** dari **Project Settings → API** (jangan pernah taruh key ini di frontend).

---

## 2. Deploy Backend di Render

1. Push repo ini ke GitHub.
2. Di [Render](https://render.com), pilih **New → Blueprint** dan arahkan ke repo ini (otomatis membaca `render.yaml`), **atau** buat **New → Web Service** dengan:
   - **Runtime:** Docker
   - **Root / Docker Context:** `./backend`
   - **Dockerfile Path:** `./backend/Dockerfile`
   - **Health Check Path:** `/health`
   - **Plan:** Free
3. Isi Environment Variables di Render:
   - `DATABASE_URL` = connection string **Session pooler** Supabase (`?sslmode=require`)
   - `JWT_SECRET` = string acak panjang
   - `CORS_ORIGINS` = URL Vercel kamu setelah langkah 3 (mis. `https://danusgo.vercel.app`, sementara bisa `*`)
   - `SUPABASE_URL` = `https://<ref>.supabase.co`
   - `SUPABASE_SERVICE_KEY` = `service_role` key Supabase
   - `SUPABASE_STORAGE_BUCKET` = `danusgo-uploads`
4. Tunggu hingga status **Live**, lalu uji `https://<nama-service>.onrender.com/health` mengembalikan `200 OK`.

---

## 3. Deploy Frontend di Vercel

1. Di [Vercel](https://vercel.com), klik **Add New → Project** dan pilih repo ini.
2. Atur **Root Directory** ke **`frontend`**.
   - Framework Preset: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - SPA routing sudah ditangani oleh `frontend/vercel.json`.
3. Tambahkan Environment Variable di Vercel:
   - `VITE_API_BASE_URL` = `https://<nama-service>.onrender.com/api/v1`
4. Klik **Deploy**. Setelah dapat domain Vercel (mis. `https://danusgo.vercel.app`), update `CORS_ORIGINS` di Render menjadi domain tersebut agar lebih aman.

---

## Catatan Free Tier
- **Cold start Render:** Jika tidak ada request selama ±15 menit, service akan sleep dan request pertama butuh ±30–50 detik.
- **Lokal Docker tetap berjalan normal:** Tanpa `SUPABASE_URL` dan `SUPABASE_SERVICE_KEY`, backend otomatis menyimpan upload ke folder lokal `/uploads/...` seperti biasa.
