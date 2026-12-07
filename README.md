# ParadisaLand — Keuangan Keluarga

Aplikasi pencatatan, analitik, dan perencanaan keuangan keluarga bersama berbasis **Next.js 14 (App Router)**, **MUI v5 + Design System Light/Dark Mode**, **ApexCharts**, **PWA**, dan **MongoDB Atlas**. Menggunakan sistem **Login PIN 6 Digit** tanpa ribet email/password sehingga aman dari akses publik namun tetap instan di HP keluarga.

- **Live App (Vercel):** https://trackersimple.vercel.app
- **Repository:** https://github.com/Arkharantika/trackersimple

---

## Fitur Utama

- **Login PIN 6 Digit & Manajemen User (`/login`, `/users`)**:
  - Masuk instan dengan 6 digit PIN (sesi cookie `HttpOnly` 90 hari), PIN Admin default `354313`.
  - Admin dapat menambah, mengedit role & badge, mereset PIN, menonaktifkan, atau menghapus akun anggota keluarga.
  - Pencatatan transaksi otomatis menggunakan identitas & role akun yang login (tanpa perlu pilih "Diisi Oleh" manual). Member hanya bisa mengedit/menghapus transaksi miliknya sendiri; Admin bebas semua.
- **Saldo & Dompet (`/dompet-saldo`)**:
  - Ringkasan **Kekayaan Bersih (Net Worth)** = Saldo Dompet + Dana Saving + Piutang − Hutang.
  - Kartu saldo aktual tiap dompet, tombol **Sesuaikan Saldo** (reconcile otomatis selisih saldo fisik/rekening), **Transfer Antar Dompet**, dan mutasi per dompet.
- **Saving & Tabungan (`/tabungan`)**:
  - Kantong tabungan terpisah per kategori (Dana Darurat, Liburan, Pendidikan, dll.) dengan fitur **Setor (`+`)**, **Tarik (`-`)**, **Riwayat Mutasi Saving**, dan **Rekomendasi Nabung/Bulan** otomatis.
- **Hutang, Piutang & Tagihan Rutin (`/hutang-rutin`)**:
  - Kelola **Hutang Saya** & **Piutang** lengkap dengan cicilan sebagian, pelunasan penuh, badge jatuh tempo (`H-7` / lewat), riwayat cicilan, dan sinkron otomatis ke saldo dompet.
  - Template **Tagihan & Pemasukan Rutin** dengan pencatatan 1 klik akurat sesuai siklus gajian (`cycleStartDay`).
- **Master Data Fleksibel (`/master-data`, khusus Admin)**:
  - Kelola **Jenis Transaksi Kustom** (*Pengeluaran Operasional*, *Bills / Tagihan Bulanan*, *Savings / Invest*, *Pemasukan*, serta bebas tambah/edit/hapus jenis sendiri seperti *Financial Goals*), lengkap dengan pengaturan apakah masuk hitungan *Rata-rata Harian* atau dihitung sebagai *Saving Rate*.
  - Kelola **Kategori & Sub-Kategori** untuk setiap jenis (bisa memindahkan kategori antar jenis sekaligus menyelaraskan transaksi lama), serta **Dompet / Sumber Dana** beserta saldo awalnya.
- **Ringkasan & Input (`/`)**:
  - 4 kartu KPI hero, strip Net Worth + Saving + **Saving Rate (%)**, pengingat otomatis (over-budget, tagihan rutin tertunda, hutang jatuh tempo), input kategori + **sub-kategori** + **Tag/Event (`#Tag`)**, serta riwayat transaksi **server-side search & filter**.
- **Budget Kategori (`/budget-kategori`)**: Amplop anggaran per kategori dari Master Data + tombol **Salin dari Bulan Lalu** 1 klik.
- **Analitik & Grafik (`/analitik`)**: Analitik fleksibel **per-user, multi-user, dan rentang tanggal bebas** (`7/30/90 Hari`, `Tahun Ini`, `Semua Waktu`, atau `Dari`–`Sampai`) dalam 3 tab: **Insight Otomatis**, **Saving Rate & Net Worth**, perbandingan periode sebelumnya, **Tren 6 Siklus**, **Arus Kas Kumulatif**, **Pengeluaran Harian**, **Donut Pengeluaran/Pemasukan & Sub-Kategori**, **Budget vs Realisasi**, **Pola Belanja per Hari (Sen–Min)**, **Top 5 Pengeluaran Terbesar**, **Kebiasaan Belanja Berulang**, rekap `#Tag`, **Perbandingan & Tren 6 Siklus per User**, serta saldo aktual dompet.
- **Data Per Person (`/personal`, `/personal/[memberKey]`)**: Menu khusus daftar seluruh user/anggota beserta halaman profil keuangan masing-masing — memuat ringkasan periode & sepanjang waktu, daftar transaksi lengkap (dengan pencarian, filter, edit/hapus sesuai izin), analitik lengkap per orang, serta kantong tabungan, hutang/piutang, dan jadwal rutin miliknya.
- **Export Excel 6-Sheet (`.xlsx`) & PWA**: Laporan Excel lengkap (`Transaksi`, `Ringkasan & Net Worth`, `Saldo Dompet`, `Budget Kategori`, `Saving & Tabungan`, `Hutang & Piutang`) + siap *Add to Home Screen* di HP.

---

## Dokumentasi Sistem (Untuk Developer & AI Agent Baru)

Jika Anda (atau AI coding agent baru) akan memodifikasi proyek ini, baca urutan berikut:

1. **[`AGENTS.md`](AGENTS.md)** — Titik masuk utama: aturan wajib proyek, peta folder aktual, fitur inti, dan checklist sebelum deploy.
2. **[`docs/HANDOFF.md`](docs/HANDOFF.md)** — Catatan progress lengkap, keputusan desain, detail penting, dan ide tindak lanjut untuk sesi/chat baru.
3. **[`CLAUDE.md`](CLAUDE.md)** — Ringkasan cepat yang merujuk ke `AGENTS.md` & `docs/HANDOFF.md` (untuk Claude Code & coding agent lain).
4. **[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)** — Alur state `TrackerContext`, skema 10 koleksi MongoDB, kontrak lengkap 27 API endpoint, logika siklus awal bulan, dan aturan Custom Jenis Transaksi.
5. **[`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md)** — Token warna Light/Dark Mode, komponen UI baku (`PageHeader`, `FormSection`, `Field`, `LippoDialog`, `LippoAlertDialog`, `StatusPill`, `LippoTabs`), dan aturan responsivitas mobile.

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
