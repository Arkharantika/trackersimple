# ParadisaLand — Keuangan Keluarga

Aplikasi pencatatan, analitik, dan perencanaan keuangan keluarga bersama berbasis **Next.js 14 (App Router)**, **MUI v5 + Design System Light/Dark Mode**, **ApexCharts**, dan **MongoDB Atlas**. Dirancang tanpa dinding login email agar anggota keluarga (`Suami`, `Istri`, `Anak`) cukup membuka satu URL dari HP, laptop, atau PC dan langsung terhubung ke **1 database MongoDB bersama**.

- **Live App (Vercel):** https://trackersimple.vercel.app
- **Repository:** https://github.com/Arkharantika/trackersimple

---

## Fitur Utama

- **Ringkasan & Input (`/`)**:
  - 4 kartu KPI hero (Saldo, Total Pemasukan, Total Pengeluaran, Rata-rata/Hari + estimasi akhir siklus).
  - **Filter Periode & Rentang Tanggal Bebas** (`Bulan Dipilih`, `7 Hari Terakhir`, `30 Hari Terakhir`, `Semua Waktu`, serta input tanggal `Dari` – `Sampai`).
  - **Pengaturan Awal Bulan Kustom (Tgl 1–31)** tersinkron di MongoDB (mis. siklus gajian tgl 25–24, aman untuk bulan pendek seperti Februari).
  - **Role Anggota Keluarga (`Suami`, `Istri`, `Anak`)** & **4 Dompet** (`Cash / Tunai`, `Transfer Bank`, `E-Wallet / QRIS`, `Kartu Kredit`).
  - **Riwayat Transaksi Lintas Bulan** bergaya mobile banking dengan sticky header per bulan, kolom tanggal bertumpuk, infinite scroll, pencarian & filter lengkap, serta edit/hapus via modal standar.
- **Analitik & Grafik (`/analitik`)**: Grafik **ApexCharts** interaktif (tren 6 siklus terakhir, donut kategori, pengeluaran harian, kontribusi per anggota keluarga, dan breakdown per dompet) adaptif Light/Dark Mode.
- **Budget Kategori (`/budget-kategori`)**: Amplop anggaran per kategori pengeluaran lengkap dengan status `Aman` / `Waspada` / `Over` dan peringatan di halaman utama.
- **Rutin & Tabungan (`/rutin-tabungan`)**: Template tagihan/pemasukan rutin dengan pencatatan 1 klik per bulan serta target tabungan keluarga + modal `+ Nabung`.
- **Export Excel 4-Sheet (`.xlsx`)**: Laporan terformat Rupiah berisi sheet `Transaksi`, `Ringkasan`, `Budget Kategori`, dan `Target Tabungan`.
- **Light & Dark Mode**: Switch tema langsung dari menu akun di kanan atas header.

---

## Dokumentasi Sistem (Untuk Developer & AI Agent Baru)

Jika Anda (atau AI coding agent baru) akan memodifikasi proyek ini, baca urutan berikut:

1. **[`AGENTS.md`](AGENTS.md)** — Titik masuk utama: aturan wajib proyek, peta folder, fitur inti, dan checklist sebelum deploy.
2. **[`CLAUDE.md`](CLAUDE.md)** — Ringkasan cepat yang merujuk ke `AGENTS.md` (untuk Claude Code & coding agent lain).
3. **[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)** — Alur state `TrackerContext`, skema 5 koleksi MongoDB, kontrak lengkap 10 API endpoint, dan logika siklus awal bulan.
4. **[`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md)** — Token warna Light/Dark Mode, komponen UI baku (`PageHeader`, `FormSection`, `Field`, `LippoDialog`, `LippoAlertDialog`, `StatusPill`), dan cara menambah halaman baru.

---

## 1. Persiapan MongoDB Atlas (Gratis Permanen M0)

1. Buat cluster gratis **M0** di [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Di menu **Network Access**, klik **Add IP Address** → pilih **Allow Access from Anywhere (`0.0.0.0/0`)** → **Confirm** *(wajib agar serverless Vercel dapat terhubung ke MongoDB)*.
3. Di menu **Database → Connect → Drivers**, salin connection string `mongodb+srv://...` dan ganti `<db_password>` dengan password user database Anda.

---

## 2. Menjalankan di Lokal

1. Salin `.env.example` menjadi **`.env.local`** lalu isi kredensial MongoDB Anda:
   ```env
   MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   MONGODB_DB=paradisa_tracker
   ```
2. Install dependensi dan jalankan server lokal *(di PowerShell Windows, gunakan `npm.cmd` / `npx.cmd`)*:
   ```powershell
   cd c:\Users\User\Desktop\sementara\paradisa-tracker
   npm.cmd install
   npm.cmd run dev
   ```
3. Buka `http://localhost:3000`.

### Perintah Verifikasi
```powershell
npx.cmd tsc --noEmit -p .
npm.cmd run build
```

---

## 3. Deploy ke Vercel

Proyek ini terhubung ke GitHub (`main` branch). Setiap `git push origin main` akan memicu build & deploy otomatis di Vercel.

Pastikan **Environment Variables** berikut sudah terpasang di Dashboard Vercel (**Project → Settings → Environment Variables**):
- `MONGODB_URI` = *(connection string MongoDB Atlas)*
- `MONGODB_DB` = `paradisa_tracker`
