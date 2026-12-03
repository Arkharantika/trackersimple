# ParadisaLand — Keuangan Keluarga

Aplikasi pencatatan, analitik, dan perencanaan keuangan keluarga bersama berbasis **Next.js 14 (App Router)**, **MUI v5 + Design System Light/Dark Mode**, **ApexCharts**, **PWA**, dan **MongoDB Atlas**. Menggunakan sistem **Login PIN 6 Digit** tanpa ribet email/password sehingga aman dari akses publik namun tetap instan di HP keluarga.

- **Live App (Vercel):** https://trackersimple.vercel.app
- **Repository:** https://github.com/Arkharantika/trackersimple

---

## Fitur Utama

- **Login PIN 6 Digit & Manajemen User (`/login`, `/users`)**:
  - Masuk instan dengan 6 digit PIN (sesi cookie `HttpOnly` 90 hari), PIN Admin default `354313`.
  - Admin dapat menambah, mengedit role & badge, mereset PIN, menonaktifkan, atau menghapus akun anggota keluarga.
  - Member dapat melihat semua transaksi keluarga, namun hanya bisa mengedit/menghapus transaksi miliknya sendiri (Admin bebas semua).
- **Master Data Fleksibel (`/master-data`, khusus Admin)**:
  - Kelola **Kategori Pengeluaran**, **Kategori Pemasukan**, **Sub-Kategori** per kategori, serta **Dompet / Sumber Dana** beserta saldo awalnya.
  - Perubahan nama otomatis menyelaraskan transaksi lama; penghapusan item yang sudah terpakai otomatis diarsipkan agar histori tetap utuh.
- **Ringkasan & Input (`/`)**:
  - 4 kartu KPI hero, saldo aktual per dompet, **Transfer Antar Dompet** (tidak merusak total keluar/masuk), input kategori & **sub-kategori**, serta preset nominal cepat.
  - **Filter Periode & Rentang Tanggal Bebas** + **Pengaturan Awal Bulan Kustom (Tgl 1–31)**.
  - **Riwayat Transaksi Lintas Bulan** dengan pencarian & filter **server-side** (Teks, Role, Tipe, Dompet, Kategori, Sub-Kategori) di seluruh histori MongoDB.
- **Analitik & Grafik (`/analitik`)**: Grafik **ApexCharts** interaktif (tren 6 siklus, donut kategori + rincian sub-kategori, pengeluaran harian, kontribusi per anggota, dan saldo aktual per dompet).
- **Budget Kategori (`/budget-kategori`)**: Amplop anggaran per kategori dari Master Data + tombol **Salin dari Bulan Lalu** 1 klik.
- **Rutin & Tabungan (`/rutin-tabungan`)**: Tambah & **edit** template tagihan/pemasukan rutin (pencatatan 1 klik akurat sesuai siklus gajian) serta kelola & **edit** target tabungan + modal `+ Nabung` dengan pilihan dompet.
- **Export Excel 4-Sheet (`.xlsx`) & PWA**: Laporan Excel menyertakan Sub-Kategori, Transfer, dan Saldo Dompet; siap dipasang ke layar utama HP (*Add to Home Screen*).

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
