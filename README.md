# Paradisa Tracker (Next.js + MongoDB + Vercel)

Aplikasi budget & expense tracker bersama berbasis **Next.js (App Router)** dan **MongoDB Atlas**. Tanpa login email — cukup buka link Vercel dari HP Anda, HP istri, laptop, maupun komputer, dan semuanya otomatis terhubung ke **1 database MongoDB yang sama**.

---

## 1. Persiapan MongoDB Atlas (Gratis Permanen M0)
1. Buat cluster gratis **M0** di [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Di menu **Network Access**, klik **Add IP Address** → pilih **Allow Access from Anywhere (`0.0.0.0/0`)** → **Confirm** *(wajib agar Vercel bisa terhubung ke MongoDB)*.
3. Di menu **Database → Connect → Drivers**, salin connection string `mongodb+srv://...` dan ganti `<db_password>` dengan password user database Anda.

---

## 2. Jalankan di Lokal (Komputer)
1. Salin `.env.example` menjadi **`.env.local`** lalu tempel link MongoDB Anda:
   ```env
   MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   MONGODB_DB=paradisa_tracker
   ```
2. Jalankan server lokal *(pakai `npm.cmd` di PowerShell Windows)*:
   ```powershell
   cd c:\Users\User\Desktop\sementara\paradisa-tracker
   npm.cmd run dev
   ```
3. Buka `http://localhost:3000`.

---

## 3. Deploy ke Vercel (Gratis)
### Opsi A — Lewat GitHub (Paling Mudah)
1. Push folder `paradisa-tracker` ke repositori GitHub (file `.env.local` otomatis diabaikan oleh `.gitignore`).
2. Buka [vercel.com](https://vercel.com) → **Add New Project** → pilih repo tersebut.
3. Di bagian **Environment Variables**, tambahkan:
   * `MONGODB_URI` = *(tempel link MongoDB Atlas Anda)*
   * `MONGODB_DB` = `paradisa_tracker`
4. Klik **Deploy** → selesai! Anda langsung dapat link seperti `https://paradisa-tracker.vercel.app`.

### Opsi B — Langsung dari Terminal (Tanpa GitHub)
```powershell
cd c:\Users\User\Desktop\sementara\paradisa-tracker
npx.cmd vercel
```
Saat selesai, tambahkan `MONGODB_URI` di Dashboard Vercel (**Project → Settings → Environment Variables**) lalu jalankan `npx.cmd vercel --prod`.
