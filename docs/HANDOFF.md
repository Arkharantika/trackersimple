# Handoff & Catatan Progress Lengkap — ParadisaLand (Keuangan Keluarga)

> **Terakhir diperbarui:** 10 Desember 2026  
> **Commit terakhir sebelum dokumen ini:** `4a02aea` (`main...origin/main`)  
> **Live Production (Vercel):** https://trackersimple.vercel.app  
> **Repositori GitHub:** https://github.com/Arkharantika/trackersimple (auto-deploy ke Vercel pada setiap push ke `main`)  
> **Lokasi Workspace Lokal:** `c:\Users\User\Desktop\sementara\paradisa-tracker`

Dokumen ini adalah **catatan serah terima (handoff)** lengkap agar percakapan baru / AI coding agent berikutnya bisa langsung melanjutkan pengembangan **ParadisaLand** tanpa kehilangan konteks, keputusan desain, maupun aturan penting apa pun.

---

## 1. Status Proyek Saat Ini (Snapshot Terverifikasi)

- **Status Build & Deploy:** Lulus `npx.cmd tsc --noEmit -p .` (0 error), lulus `npm.cmd run build`, sudah diuji desktop & mobile (`375×812`, 0 horizontal overflow, 0 console/API error), dan sudah live di Vercel.
- **Database Produksi Aktif:** MongoDB Atlas (`paradisa_tracker`) terhubung lewat `.env.local` (gitignored) dan **berisi transaksi asli keluarga** (user aktif: `Admin`, `Rifqi paradisa` / `Suami`, `Athaya Salsabila` / `Istri`).
- **Inventaris Aktual Kode:**
  - **12 Halaman Next.js App Router** (`src/app/**/page.tsx`)
  - **29 API Route Handlers** (`src/app/api/**/route.js`, seluruhnya `export const dynamic = 'force-dynamic'`)
  - **11 Koleksi MongoDB** (`users`, `transaction_types`, `categories`, `wallets`, `master_items`, `transactions`, `budgets`, `settings`, `recurring`, `goals`, `debts`)
  - **5 Modul Library Inti** (`src/lib/auth.js`, `constants.ts`, `memberResolver.js`, `mongodb.js`, `serializers.js`)

---

## 2. Kronologi Progress & Fitur yang Sudah Selesai

Seluruh pekerjaan pada sesi pengembangan ini telah di-commit dan di-deploy berurutan:

### Milestone 1 — Auth PIN 6 Digit, User Management, Master Data, Transfer, Server Search & PWA (`ff24f0b`)
- **Login PIN 6 Digit (`/login`, `/api/auth/{login,logout,me}`, `src/middleware.ts`):**
  - Tanpa email/password; sesi `HttpOnly` signed cookie `paradisa_session` (masa berlaku 90 hari), rate-limiting percobaan PIN, hash `scrypt` + indeks unik `pinLookup` HMAC.
  - PIN Admin bawaan **`354313`** otomatis di-seed jika koleksi `users` belum memiliki Admin.
- **Manajemen User (`/users`, `/api/users`, `/api/users/[id]`, khusus Admin):**
  - Tambah user dengan PIN 6 digit unik (ada generator PIN acak), edit nama, role bebas, warna badge (`StatusPill`), status Admin/Member, reset PIN, nonaktifkan, atau hapus.
  - **Hak Akses:** Semua user bisa melihat seluruh transaksi keluarga, tetapi **Member** hanya bisa mengedit/menghapus transaksi yang dicatatnya sendiri (`canUserModifyTransaction`); **Admin** bebas mengelola semuanya.
- **Master Data Awal (`/master-data`, `/api/master/categories`, `/api/master/wallets`):**
  - CRUD Kategori, Sub-Kategori, dan Dompet dengan saldo awal. Rename otomatis menyelaraskan transaksi lama; hapus data yang sudah terpakai otomatis diarsipkan (`active: false`).
- **Transfer Antar Dompet (`type: 'transfer'`)**, **Pencarian & Filter Riwayat Server-Side (`/api/transactions`)**, **Salin Budget dari Bulan Lalu (`copyFromMonth`)**, **PWA** (`src/app/manifest.ts`, `public/sw.js`, `public/icons/*.png`), serta perbaikan tanggal transaksi rutin lintas siklus (`resolveRecurringDateInCycle`).

### Milestone 2 — Pembersihan UI Lama & Fitur Keuangan Modern (`8498d29`)
- Menghapus pemilih manual **"Diisi Oleh"** yang sudah usang di `/` dan `EditTransactionModal` (pencatatan transaksi otomatis memakai identitas & role akun yang login).
- Menghapus pemaksaan role hardcoded `Suami/Istri/Anak` di `TrackerContext`.
- **Saldo & Dompet (`/dompet-saldo`):** Estimasi **Kekayaan Bersih (Net Worth)** = `Saldo Dompet + Dana Saving + Piutang − Hutang`, kartu saldo aktual tiap dompet, **Penyesuaian Saldo / Balance Reconciliation** (`POST /api/wallets/adjust`), transfer cepat, dan riwayat mutasi per dompet.
- **Saving & Tabungan (`/tabungan`):** Kantong tabungan terpisah dengan aksi **Setor (`+`)**, **Tarik (`-`)**, **Riwayat Mutasi Saving (`history[]`)**, kalkulasi **Rekomendasi Nabung/Bulan**, serta opsional sinkronisasi mutasi dompet.
- **Hutang, Piutang & Tagihan Rutin (`/hutang-rutin`):** Mencatat **Hutang Saya** (`payable`) dan **Piutang** (`receivable`), cicilan sebagian/pelunasan penuh (`payments[]`), badge jatuh tempo (`H-7` / lewat), plus tab **Tagihan & Pemasukan Rutin** 1 klik (`/rutin-tabungan` redirect otomatis ke `/hutang-rutin`).
- **Tag / Event (`#Tag`)**, **Saving Rate (%)**, Smart Alerts, dan **Export Excel 6-Sheet** (`GET /api/export`).

### Milestone 3 — Perombakan Responsivitas Mobile (`b4aa346`)
- Mengatasi seluruh overflow horizontal di layar HP (`375×812` → terverifikasi `0 px` overflow di seluruh route):
  - Header mobile ringkas (`<600px`: monogram `P`, pemilih bulan singkat, avatar).
  - `PageHeader`, `FormSection`, `LippoAlert`, `LippoTabs`, `LippoDialog`, `StatusPill`, `AccountPanel`, serta baris transaksi 2-baris bergaya mobile banking.

### Milestone 4 — Upgrade Analitik Multi-User & Rentang Tanggal (`edd23dc`)
- Endpoint khusus **`GET /api/analytics`** mendukung filter **single-user**, **multi-user** (chip pilihan 1 atau lebih anggota, menggabungkan akun PIN baru & histori role lama), preset periode (`Bulan Dipilih`, `7/30/90 Hari`, `Tahun Ini`, `Semua Waktu`), tanggal bebas `Dari`–`Sampai`, `Dompet`, dan `Kategori`.
- Halaman **`/analitik`** ditata menjadi 3 tab mobile-friendly (`Ringkasan`, `Kategori`, `User & Dompet`) dengan **Insight Otomatis**, perbandingan periode sebelumnya, **Tren 6 Siklus**, **Arus Kas Kumulatif**, **Pengeluaran Harian**, **Budget vs Realisasi**, **Pola Belanja per Hari (Sen–Min)**, **Top 5 Pengeluaran Terbesar**, **Kebiasaan Berulang (Latte Factor)**, **Perbandingan Multi-User**, **Tren 6 Siklus per User**, dan tombol 1-klik **Fokus Analitik User Ini**.

### Milestone 5 — Menu Baru "Data Per Person" (`/personal` & `/personal/[memberKey]`) (`c84ef5d`)
- Menambahkan shared identity resolver **`src/lib/memberResolver.js`** (`buildMemberResolver`, `toMemberSlug`, `findMemberByParam`) agar URL bersih (`/personal/user_<id>` atau `/personal/role_<slug>`).
- Menambahkan item sidebar **`Data Per Person`** (`/personal`) + dukungan active highlight & Breadcrumb sub-route (`ParadisaLand > Data Per Person > Detail`).
- **`/personal`** (`GET /api/personal`): Daftar seluruh user/role dengan ringkasan periode & sepanjang waktu, kategori terbesar, dompet favorit, badge modul terkait, serta tombol **Buka Halaman Saya** / **Lihat Detail & Semua Data**.
- **`/personal/[memberKey]`** (`GET /api/personal/[memberKey]`): Halaman khusus 1 user berisi profil + total sepanjang waktu + chip **Pindah Person** + 4 tab (`Ringkasan`, `Transaksi` lengkap dengan cari/filter/edit/hapus, `Analitik`, dan `Lainnya` berisi *Saving*, *Hutang/Piutang*, & *Rutin* milik person tersebut).

### Milestone 6 — Master Jenis Transaksi Kustom, Rata-rata Operasional Akurat & Category Drill-Down (`0d25622`)
Menjawab langsung masukan istri (Athaya) & permintaan kustomisasi penuh:
- **Koleksi & API Baru `transaction_types` (`/api/master/types`, `/api/master/types/[id]`):**
  - Setiap **Jenis Transaksi** bisa **ditambah, diedit, diarsipkan, atau dihapus** di `/master-data` tab **`Jenis`** (selain `Transfer` sebagai aksi pindah dompet bawaan).
  - Setiap Jenis memiliki: `name`, `direction` (`out` | `in`), `includeInDailyAvg` (apakah masuk *Pengeluaran Operasional & Rata-rata / Hari*), `isSaving` (apakah dihitung sebagai *Savings / Invest / Financial Goals* yang menaikkan *Saving Rate*), `color`, `active`.
  - Otomatis ter-seed (non-destruktif terhadap data lama):
    1. **Pengeluaran** (`key: 'expense'`, `out`, `includeInDailyAvg: true`, `isSaving: false`)
    2. **Bills / Tagihan Bulanan** (`key: 'bills'`, `out`, `includeInDailyAvg: false`, `isSaving: false`) + kategori seed *Tagihan Rumah*, *Cicilan & Kredit*, *Langganan & Asuransi*
    3. **Savings / Invest** (`key: 'savings'`, `out`, `includeInDailyAvg: false`, `isSaving: true`) + kategori seed *Savings Biasa*, *Financial Goals* (*Tabungan Nikah*, *DP Rumah*, *Liburan*, *Pendidikan*), *Investasi*
    4. **Pemasukan** (`key: 'income'`, `in`, `includeInDailyAvg: false`, `isSaving: false`)
  - Di **Master Data → Kategori**, Admin dapat **memindahkan kategori ke jenis lain** dan seluruh transaksi lama otomatis ikut tersinkron.
  - Di **Saving & Tabungan (`/tabungan`)**, kategori kantong tabungan kini bebas diketik custom (dengan chip rekomendasi).
- **Perhitungan Metrik Lebih Akurat (Di seluruh Dashboard, Analitik, Personal & Excel):**
  - **Rata-rata Operasional / Hari** & **Estimasi Akhir Bulan** hanya menghitung transaksi dari jenis yang berbendera `includeInDailyAvg: true` (*exclude* `Bills` & `Savings / Invest`), sehingga tidak lagi bias oleh cicilan besar atau tabungan nikah.
  - **Saving Rate (%)** = `(Pemasukan − (Operasional + Bills)) ÷ Pemasukan` — alokasi `Savings / Invest` kini dihitung sebagai tabungan, bukan pengeluaran.
  - **Saldo Dompet Aktual** tetap akurat berkurang saat uang keluar untuk `Pengeluaran`, `Bills`, maupun `Savings / Invest`, bertambah saat `direction === 'in'`, dan berpindah saat `transfer`.
- **Drill-Down Detail Transaksi per Kategori & Sub-Kategori:**
  - Di `/analitik` (Tab `Kategori`) dan `/personal/[memberKey]` (Tab `Analitik`), grafik Donut mendukung perpindahan ke **seluruh jenis transaksi**.
  - Klik kategori → menampilkan chip **Sub-Kategori** yang bisa diklik **sekaligus daftar transaksi detailnya** tepat di bawahnya (lengkap dengan tombol **Edit** cepat untuk memindahkan jenis/kategori jika perlu).

### Milestone 7 — Kustomisasi & Edit Penuh Seluruh Aspek Item Sistem (10 Des 2026)
- **Koleksi & API Baru `master_items` (`/api/master/items`, `/api/master/items/[id]`):**
  - Menjadikan **Tipe Dompet** (`wallet_type`), **Kategori Saving** (`saving_category`), **Kategori Hutang/Piutang** (`debt_category`), **Tag / Event** (`tag`), dan **Preset Role Anggota** (`role_preset`) 100% dapat ditambah, diedit/rename (dengan sinkronisasi otomatis ke koleksi terkait), diurutkan (`sortOrder` naik/turun), diwarnai (termasuk custom hex color picker), serta diarsip/aktifkan kembali.
  - **Preset Nominal Cepat** (`quickAmounts`, `savingPresets`, `budgetPresets`) kini tersimpan global di `settings` (`/api/settings`) dan dapat diedit dari Master Data.
- **Pusat Master Data 5 Tab (`/master-data`):**
  - Tab `Jenis`, `Kategori` (kini dilengkapi **edit/rename & reorder Sub-Kategori inline** dengan sinkronisasi otomatis ke transaksi & rutin), `Dompet` (+ Master Tipe Dompet), `Saving & Hutang`, dan `Tag & Preset`.
  - Seluruh item Master (Jenis, Kategori, Dompet, Master Items) mendukung tombol reorder naik/turun dan `ColorPickerField` custom hex.
- **Kustomisasi Inline di Semua Form (`QuickMasterModal`):**
  - Admin dapat langsung menambah Jenis, Kategori, Sub-Kategori, Dompet, Kategori Saving, Kategori Hutang, Tag, dan Preset Role dari dalam form tanpa pindah halaman (`Ringkasan & Input`, `Edit Transaksi`, `Hutang & Rutin`, `Saving & Tabungan`, `Saldo & Dompet`, `Budget Kategori`, `Manajemen User`).
- **Kesetaraan Penuh Template Rutin & Perbaikan Sinkronisasi Transaksi:**
  - `Tambah / Edit Template Rutin` (`/hutang-rutin`) kini setara dengan `Ringkasan & Input`: tombol pil warna seluruh jenis + **`Transfer` antar dompet (`toWallet`)**, Nominal Cepat, Sub-Kategori, `#Tag`, dan Catatan.
  - `Setor/Tarik Saving` (`/tabungan`), `Bayar/Terima Hutang` (`/hutang-rutin`), dan `Sesuaikan Saldo` (`/dompet-saldo`) kini membiarkan user memilih **Jenis Transaksi, Kategori, Sub-Kategori, & Tag** sendiri (default cerdas: `savings` untuk setor saving, `bills` untuk bayar hutang, non-operasional untuk selisih saldo minus; memperbaiki bug `computeWalletBalances` di `/api/wallets/adjust`).
  - Riwayat mutasi di `/tabungan` (setor/tarik), `/hutang-rutin` (riwayat cicilan), dan `/dompet-saldo` (mutasi dompet) kini semua mendukung **Edit & Hapus** langsung.
  - `/budget-kategori` kini mendukung filter per Jenis Transaksi (termasuk target alokasi bulanan untuk `Savings / Invest`).
- **Reformasi Sistem Role (`Admin` vs `User`) & Privilege "Dicatat Sebagai":**
  - Memisahkan tegas **Tingkat Hak Akses** (`Admin` vs `User`) dari **Role / Label Anggota** (`Suami`, `Istri`, `Anak`, `Orang Tua`, `Bersama`, atau role custom dari Master Data).
  - Menambahkan helper server `resolveActorAssignment` (`src/lib/auth.js`) dan komponen `ActorSelectorField` (`src/components/paradisa/ActorSelectorField.tsx`):
    - Akun **`User`** otomatis terkunci mencatat atas namanya sendiri.
    - Akun **`Admin`** mendapat form tambahan **"Dicatat Sebagai / Pemilik"** (default akun sendiri, bebas pilih akun terdaftar atau role custom seperti `Bersama`/`Anak` + tombol `+ Role Baru`) pada **Tambah Transaksi (`/`)**, **Edit Transaksi (`EditTransactionModal`)**, **Tambah/Edit Template Rutin** (termasuk pewarisan pemilik saat klik *Catat Bulan Ini*), **Saving (`/tabungan`)**, dan **Hutang/Piutang (`/hutang-rutin`)** — dengan sinkronisasi `userId`/`role`/`createdBy` yang 100% akurat ke `/analitik` & `/personal/[memberKey]`.

---

## 3. Aturan Teknis & Hal Penting yang Tidak Boleh Terlewat

1. **Lingkungan Windows PowerShell 5.1:**
   - ExecutionPolicy memblokir skrip `.ps1` → **wajib gunakan `npm.cmd` dan `npx.cmd`** (bukan `npm`/`npx`).
   - Pisahkan perintah dengan `;` (bukan `&&` atau `||`).
2. **Keamanan Database Produksi & `.env.local`:**
   - `.env.local` terhubung ke database produksi keluarga (`paradisa_tracker`).
   - **JANGAN PERNAH** commit `.env.local`.
   - Saat QA lokal, lakukan pengujian secara **read-only**; jangan menghapus/mengubah transaksi asli pengguna.
3. **Konvensi UI & Design System:**
   - Seluruh teks UI, label, tooltip, notifikasi, dan Excel wajib berbahasa **Indonesia** dengan brand **`ParadisaLand`** (jangan tampilkan teks `"LippoLand"` ke user).
   - **Dilarang** memakai `window.alert()`, `window.confirm()`, `window.prompt()` — gunakan `LippoDialog`, `LippoAlertDialog`, dan `notify()`.
   - **Perhatian Prop Komponen Internal:**
     - `LippoDialog` menggunakan prop `description` (**bukan** `subtitle`).
     - `LippoAlertDialog` wajib diberi **`onCancel`** selain `onClose` agar tombol `Batal` menutup dialog.
     - MUI `<Chip clickable>` dengan warna latar custom wajib menyertakan `'&:focus, &.Mui-focusVisible': { bgcolor: ... }` agar tidak berkedip putih saat fokus.
   - **Mobile-First (`375×812`):** Pastikan `0 px` horizontal overflow, gunakan `minWidth: 0` pada grid/flex children, bungkus `<Chart>` dalam `<Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>`, dan jaga label `LippoTabs` tetap ringkas.
   - **Light & Dark Mode:** Gunakan semantic CSS variables (`var(--color-*)`) dan `useThemeChartTokens(mode)` + `key` berbasis `mode` pada seluruh ApexCharts.
4. **Kompatibilitas Next.js 14:**
   - File `route.js` hanya boleh mengekspor HTTP method handler (`GET`, `POST`, `PATCH`, `PUT`, `DELETE`, `dynamic`, `runtime`); fungsi helper bersama ditaruh di `src/lib/`.
   - Jangan upgrade Next.js 15 / React 19 tanpa migrasi MUI v5 & `react-apexcharts`.

---

## 4. Tindak Lanjut & Ide Pengembangan Berikutnya (Untuk Chat Baru)

Hal-hal yang belum dikerjakan / bisa dipertimbangkan di sesi berikutnya:

1. **Tindakan Pengguna (Data Historis di UI):**
   - Pengguna dapat memindahkan transaksi lama yang masih berada di `Pengeluaran → Tabungan & Cicilan` lewat tombol **Edit** (mis. *Uang Nikah Athaya* → `Savings / Invest › Financial Goals › Tabungan Nikah`, dan *Cicilan Komputer di UB* → `Bills / Tagihan Bulanan › Cicilan & Kredit`) — atau bila diinginkan, bisa dibuatkan fitur **Bulk Reclassify / Pindah Massal** untuk memindahkan banyak transaksi sekaligus.
2. **Integrasi Transaksi `Savings / Invest` dengan Kantong `/tabungan` (Opsional):**
   - Saat ini transaksi bertipe `Savings / Invest` tercatat di arus kas & analitik, sementara kantong target di `/tabungan` dikelola lewat tombol Setor/Tarik. Ke depan bisa ditambahkan pilihan opsional `"Hubungkan ke Kantong Tabungan"` di form input transaksi agar setor tabungan dari Home otomatis menambah saldo kantong target di `/tabungan`.
3. **Budget Terpisah (Operasional vs Bills):**
   - Saat ini target budget bulanan & `/budget-kategori` menghitung seluruh pengeluaran non-saving (`Operasional + Bills`). Jika diinginkan, bisa dipisah batas anggaran khusus **Operasional Harian** vs **Bills Bulanan**.
4. **Penyesuaian Lain yang Sering Bermanfaat:**
   - Laporan ringkas bulanan siap kirim ke WhatsApp / Export PDF.
   - Upload / lampiran foto struk pada transaksi.
   - Filter Multi-Jenis atau Export Excel berdasarkan filter user/range yang sedang dibuka di `/analitik` atau `/personal/[memberKey]`.
   - Reorder (drag/panah naik-turun `sortOrder`) untuk urutan Jenis, Kategori, dan Dompet di `/master-data`.

---

## 5. Prompt Singkat untuk Memulai Chat Baru

Anda bisa langsung menempelkan pesan berikut di awal chat baru:

> *"Halo, kita lanjutkan pengembangan proyek expense tracker keluarga **ParadisaLand** di `c:\Users\User\Desktop\sementara\paradisa-tracker`. Tolong baca `AGENTS.md`, `docs/HANDOFF.md`, dan `docs/ARCHITECTURE.md` terlebih dahulu sebagai konteks lengkap sebelum kita mulai. Hari ini aku mau mengerjakan: [tulis kebutuhan baru di sini]."*
