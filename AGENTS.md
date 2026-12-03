# Panduan AI Agent — ParadisaLand (Keuangan Keluarga)

Dokumen ini adalah titik masuk utama (**single source of truth**) untuk AI coding agent baru yang akan melanjutkan pengembangan atau pemeliharaan aplikasi **ParadisaLand**. Baca dokumen ini terlebih dahulu sebelum mengubah kode apa pun.

---

## 1. Gambaran Singkat Produk

- **Nama Aplikasi:** ParadisaLand — Keuangan Keluarga
- **Tujuan:** Aplikasi pencatatan, pemantauan, analitik, dan perencanaan keuangan keluarga bersama (`Suami`, `Istri`, `Anak`) dari HP, laptop, dan PC dengan **1 database MongoDB bersama**.
- **URL Produksi (Vercel):** `https://trackersimple.vercel.app`
- **Repositori GitHub:** `https://github.com/Arkharantika/trackersimple.git` (branch `main`, auto-deploy ke Vercel saat push).
- **Bahasa UI:** **Bahasa Indonesia** (semua label, tombol, pesan validasi, notifikasi toast, dan dialog wajib berbahasa Indonesia).

### Stack Teknologi
- **Framework:** Next.js `14.2.x` (App Router di folder `src/`)
- **UI & Styling:** React `18.2`, TypeScript `5.3`, MUI v5 (`@mui/material@^5.15.11`), `@phosphor-icons/react`, CSS Custom Properties (`src/styles/lippoland-*.css`), font **Inter** lokal (`src/assets/fonts/inter/`).
- **State & Notifikasi:** React Context (`TrackerContext` + `ConfigContext`), Redux Toolkit (khusus global Snackbar/Toast), SWR (menu/drawer state).
- **Grafik:** `react-apexcharts` + `apexcharts` v4 (dinamis `ssr: false`).
- **Backend & Database:** Next.js Route Handlers (`src/app/api/**`), MongoDB Driver (`mongodb@^6.15.0`) ke MongoDB Atlas (`paradisa_tracker`), Excel export via `exceljs`.

> **Peringatan Kompatibilitas Stack:** Jangan upgrade mendadak ke Next.js 15 atau React 19 tanpa memigrasikan MUI v5 (`@mui/material@5.15.x`), `react-perfect-scrollbar`, dan `react-apexcharts` terlebih dahulu, karena akan memicu error peer-dependency dan runtime.

---

## 2. Aturan Wajib & Larangan Keras (Non-Negotiable)

1. **TANPA Login Wall / AuthGuard**
   - Aplikasi ini memang dirancang **tanpa login email/password** agar suami, istri, dan anak cukup membuka link Vercel dan langsung mencatat bersama.
   - Jangan memasang `AuthGuard`, halaman login, atau tombol "Keluar / Logout" palsu di `AccountPanel`.
2. **DILARANG Pakai Popup Native Browser**
   - Jangan pernah menggunakan `window.confirm()`, `window.alert()`, atau `window.prompt()`.
   - Wajib gunakan:
     - `LippoDialog` (`src/components/ui-component/extended/LippoDialog.tsx`) untuk modal form / pengaturan.
     - `LippoAlertDialog` (`src/components/ui-component/extended/LippoAlertDialog.tsx`) untuk konfirmasi hapus (`severity="error"` + `destructive`).
     - `notify()` dari `useTracker()` untuk toast (`LippoToast` via Redux Snackbar).
3. **Konsistensi Brand: ParadisaLand (Bukan LippoLand)**
   - Fondasi design system diadopsi dari template berbasis LippoLand (nama file internal seperti `lippoland-tokens.css` dan komponen `LippoDialog` sengaja dipertahankan agar tidak merusak struktur token/override).
   - **Namun di seluruh tampilan user (UI, Logo, Favicon, `<title>`, Breadcrumb, Header, AccountPanel, Export Excel), WAJIB tertulis `ParadisaLand` dan DILARANG ada teks `LippoLand` yang tampil ke pengguna.**
4. **Wajib Mendukung Light & Dark Mode**
   - Mode tema dikendalikan lewat `<html data-theme="light|dark">` oleh `ConfigContext` & `ThemeCustomization`.
   - Jangan hardcode `#ffffff`, `#000000`, atau warna abu mentah di komponen baru. Selalu gunakan CSS semantic tokens (`var(--color-background-primary)`, `var(--color-text-primary)`, `var(--color-text-secondary)`, `var(--color-black-400)`, `var(--color-mahogany-700)`, dst.).
   - Lihat detail token di [`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md).
5. **Lindungi Data Produksi & Rahasia**
   - File `.env.local` berisi `MONGODB_URI` aktif yang terhubung ke **database produksi berisi transaksi asli keluarga**.
   - **JANGAN PERNAH** meng-commit `.env.local` ke Git.
   - Saat melakukan pengujian lokal, **JANGAN menghapus atau mengubah transaksi asli pengguna**. Jika membuat transaksi uji coba, hapus kembali hanya transaksi uji tersebut.
6. **Lingkungan Windows (PowerShell)**
   - ExecutionPolicy Windows di mesin ini memblokir skrip `.ps1`. Selalu gunakan `npm.cmd` dan `npx.cmd` (bukan `npm` / `npx`), serta gunakan `;` untuk memisahkan perintah (bukan `&&` di PowerShell 5.1).

---

## 3. Peta Direktori & File Kunci

```text
paradisa-tracker/
├── AGENTS.md                        # Panduan utama AI agent (file ini)
├── CLAUDE.md                        # Pointer ke AGENTS.md untuk Claude Code
├── README.md                        # Setup lokal, MongoDB Atlas, dan deploy Vercel
├── docs/
│   ├── ARCHITECTURE.md              # Arsitektur, skema MongoDB, kontrak 10 API, logika siklus
│   └── DESIGN-SYSTEM.md             # Token warna, Dark Mode, komponen UI siap pakai
├── .env.example                     # Contoh variabel lingkungan
├── .env.local                       # (gitignored) MONGODB_URI & MONGODB_DB aktif
├── next.config.js                   # Konfigurasi Next 14 (modularizeImports MUI)
├── tsconfig.json                    # Path alias: "@/*" -> src/*, "ui-component/*" -> src/components/ui-component/*
└── src/
    ├── config.ts                    # Konfigurasi layout shell & font Inter lokal
    ├── api/menu.ts                  # State drawer/sidebar berbasis SWR
    ├── lib/
    │   ├── mongodb.js               # Singleton MongoClient + auto-index 5 koleksi
    │   └── constants.ts             # Tipe TypeScript, ROLES, WALLETS, CATEGORIES, kalkulasi siklus & format Rupiah
    ├── contexts/
    │   ├── ConfigContext.tsx        # State tema Light/Dark & layout (persisted localStorage)
    │   └── TrackerContext.tsx       # State global data keuangan + CRUD helpers + global SettingsModal
    ├── menu-items/
    │   ├── index.tsx                # Daftar menu sidebar
    │   └── paradisa.tsx             # 4 menu utama level-1 dengan ikon Phosphor
    ├── layout/MainLayout/
    │   ├── index.tsx                # Shell utama: AppBar, LinearProgress, Sidebar, Breadcrumbs, dbError alert
    │   ├── Header/
    │   │   ├── index.tsx            # Logo, Role Switcher, Month Picker, tombol Awal Tgl X, ProfileSection
    │   │   └── ProfileSection/      # Popover AccountPanel (Tema Light/Dark, Role, Pengaturan Awal Bulan)
    │   └── Sidebar/                 # Sidebar desktop collapsible + Drawer mobile
    ├── components/
    │   ├── paradisa/                # Komponen modal domain khusus ParadisaLand
    │   │   ├── EditTransactionModal.tsx
    │   │   ├── BudgetTargetModal.tsx
    │   │   └── SettingsModal.tsx
    │   └── ui-component/
    │       ├── Logo.tsx             # Wordmark SVG ParadisaLand (adaptif Light/Dark)
    │       └── extended/            # Komponen baku Design System (PageHeader, Field, FormLayout, LippoDialog, dll.)
    ├── styles/                      # 5 file CSS token & dark mode (JANGAN ditulis ulang manual)
    ├── themes/                      # ThemeCustomization & lippolandOverrides (MUI v5)
    ├── store/                       # Redux store (Snackbar) & ProviderWrapper
    └── app/
        ├── layout.tsx               # Root layout, metadata ParadisaLand, import 5 CSS token berurutan
        ├── icon.svg                 # Favicon Mahogany "P"
        ├── globals.css              # PerfectScrollbar & ApexCharts tooltip token fixes
        ├── (dashboard)/
        │   ├── layout.tsx           # Membungkus halaman dengan MainLayout (tanpa AuthGuard)
        │   ├── page.tsx             # Route "/" — Ringkasan & Input + Riwayat Transaksi Lintas Bulan
        │   ├── analitik/page.tsx    # Route "/analitik" — ApexCharts (Tren 6 bln, Donut, Harian, Anggota, Dompet)
        │   ├── budget-kategori/page.tsx  # Route "/budget-kategori" — Budget amplop per kategori
        │   └── rutin-tabungan/page.tsx   # Route "/rutin-tabungan" — Tagihan rutin 1-klik & Target tabungan
        └── api/                     # 10 Route Handler Next.js (force-dynamic, terhubung ke MongoDB Atlas)
```

---

## 4. Fitur Inti yang Harus Selalu Dipertahankan

Jika Anda memodifikasi halaman atau API, pastikan seluruh fitur berikut tetap berfungsi penuh:

1. **Role Anggota Keluarga (`Suami`, `Istri`, `Anak`)**:
   - Switcher default perangkat di Header & AccountPanel (tersimpan di `localStorage` key `paradisa_active_role_v2`).
   - Bisa dipilih ulang per transaksi saat input maupun edit.
   - Ditampilkan sebagai `StatusPill`, bisa difilter di riwayat, dan dihitung di ringkasan & analitik per anggota.
2. **Siklus Awal Bulan Kustom (`cycleStartDay` 1–31)**:
   - Disimpan di MongoDB koleksi `settings` (`key: 'app_settings'`) agar semua anggota keluarga melihat periode bulanan yang sama.
   - Perhitungan dilakukan terpusat melalui `getCycleDateRange()` & `getCycleMonthForDate()` di `src/lib/constants.ts` (aman untuk Februari 28/29 hari tanpa celah atau tumpang tindih).
3. **Filter Periode & Rentang Tanggal Bebas**:
   - Default menampilkan siklus bulan berjalan (`rangeMode: 'month'`), dengan preset `7 Hari Terakhir`, `30 Hari Terakhir`, `Semua Waktu`, serta input bebas `Dari Tanggal` – `Sampai Tanggal` (`rangeMode: 'custom'`).
4. **Riwayat Transaksi Fleksibel Lintas Bulan (Mobile-Banking Style)**:
   - Default `Semua Bulan` menampilkan seluruh transaksi lintas bulan dengan sticky month header, kolom tanggal bertumpuk (`DD / MMM / YYYY`), dan infinite scroll (`IntersectionObserver` + `/api/transactions?scope=all`).
   - Tersedia toggle ke `Sesuai Periode` + filter pencarian teks, Role, Tipe, dan Dompet.
5. **Budget Total & Budget Amplop per Kategori**:
   - Target total bulanan di halaman utama + target per kategori di `/budget-kategori`, dengan peringatan otomatis jika ada kategori over-budget.
6. **Tagihan Rutin 1-Klik & Target Tabungan Keluarga**:
   - Di `/rutin-tabungan`: simpan template rutin lalu catat ke bulan terpilih dengan 1 klik (menghindari duplikasi lewat `recurringId`), serta kelola target tabungan + modal `+ Nabung` (atomic `$inc` + opsi catat sebagai transaksi pengeluaran).
7. **Export Excel 4-Sheet (`.xlsx`)**:
   - Endpoint `GET /api/export` menghasilkan workbook 4 sheet (`Transaksi`, `Ringkasan`, `Budget Kategori`, `Target Tabungan`) yang mengikuti filter periode & `cycleStartDay`.

---

## 5. Perintah Pengembangan & Checklist Verifikasi

```powershell
# Masuk ke folder proyek
cd c:\Users\User\Desktop\sementara\paradisa-tracker

# Jalankan server dev lokal (http://localhost:3000)
npm.cmd run dev

# Cek TypeScript (wajib 0 error)
npx.cmd tsc --noEmit -p .

# Production build (wajib sukses sebelum commit/push)
npm.cmd run build

# Jalankan hasil production build secara lokal
npm.cmd run start
```

### Checklist Sebelum Commit & Push
- [ ] `npx.cmd tsc --noEmit -p .` lulus dengan 0 error.
- [ ] `npm.cmd run build` lulus tanpa error.
- [ ] Uji tampilan di **Light Mode** dan **Dark Mode**, desktop & mobile.
- [ ] Pastikan tidak ada teks `"LippoLand"` di UI/title/export dan tidak ada `confirm()`/`alert()`/`prompt()`.
- [ ] Cek `git diff --cached --name-only` — pastikan `.env.local` **tidak ikut ter-stage**.
- [ ] Push ke `origin main` → Vercel otomatis deploy ke `https://trackersimple.vercel.app`.

---

## 6. Dokumentasi Lanjutan

- **Arsitektur, Skema MongoDB, Kontrak API, & Logika Bisnis:** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- **Design System, Token Warna, Dark Mode, & Komponen UI:** [`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md)
- **Setup Lokal & Deploy Vercel:** [`README.md`](README.md)
