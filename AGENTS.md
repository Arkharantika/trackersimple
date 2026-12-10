# Panduan AI Agent — ParadisaLand (Keuangan Keluarga)

Dokumen ini adalah titik masuk utama (**single source of truth**) untuk AI coding agent baru yang akan melanjutkan pengembangan atau pemeliharaan aplikasi **ParadisaLand**. Baca dokumen ini bersama [`docs/HANDOFF.md`](docs/HANDOFF.md) terlebih dahulu sebelum mengubah kode apa pun.

---

## 1. Gambaran Singkat Produk

- **Nama Aplikasi:** ParadisaLand — Keuangan Keluarga
- **Tujuan:** Aplikasi pencatatan, pemantauan, analitik multi-user, data per person, dan perencanaan keuangan keluarga bersama dari HP, laptop, dan PC dengan **1 database MongoDB Atlas bersama**.
- **URL Produksi (Vercel):** https://trackersimple.vercel.app
- **Repositori GitHub:** https://github.com/Arkharantika/trackersimple (branch `main`, auto-deploy ke Vercel saat push).
- **Bahasa UI:** **Bahasa Indonesia** (semua label, tombol, pesan validasi, notifikasi toast, grafik, dan dialog wajib berbahasa Indonesia).

### Stack Teknologi
- **Framework:** Next.js `14.2.x` (App Router di folder `src/`)
- **UI & Styling:** React `18.2`, TypeScript `5.3`, MUI v5 (`@mui/material@^5.15.11`), `@phosphor-icons/react`, CSS Custom Properties (`src/styles/lippoland-*.css`), font **Inter** lokal (`src/assets/fonts/inter/`).
- **State & Notifikasi:** React Context (`TrackerContext` + `ConfigContext`), Redux Toolkit (khusus global Snackbar/Toast), SWR (menu/drawer state).
- **Grafik:** `react-apexcharts` + `apexcharts` v4 (dinamis `ssr: false`).
- **Backend & Database:** Next.js Route Handlers (29 route di `src/app/api/**`), MongoDB Driver (`mongodb@^6.15.0`) ke MongoDB Atlas (`paradisa_tracker`, 11 koleksi), Excel export 6-sheet via `exceljs`.

> **Peringatan Kompatibilitas Stack:** Jangan upgrade mendadak ke Next.js 15 atau React 19 tanpa memigrasikan MUI v5 (`@mui/material@5.15.x`), `react-perfect-scrollbar`, dan `react-apexcharts` terlebih dahulu.

---

## 2. Aturan Wajib & Larangan Keras (Non-Negotiable)

1. **Sistem Login PIN 6 Digit & Hak Akses Berbasis Role**
   - Autentikasi **PIN 6 digit** (`/login`) tanpa email/password dengan sesi `HttpOnly` signed cookie (`paradisa_session`, aktif 90 hari) dan perlindungan `src/middleware.ts`.
   - PIN Admin default (`354313`) otomatis di-seed ke koleksi `users` jika belum ada akun Admin.
   - Semua API Route (`/api/**` selain `/api/auth/*`) wajib memanggil `requireAuth()` atau `requireAdmin()` dari `src/lib/auth.js`.
   - **Hak Akses (`Admin` vs `User`):**
     - **`User` (Anggota):** Di-assign ke 1 role anggota (Suami, Istri, Anak, custom). Dapat melihat seluruh data keuangan keluarga; saat input otomatis terkunci ke akun sendiri dan hanya bisa edit/hapus transaksi miliknya (`canUserModifyTransaction`).
     - **`Admin`:** Bebas mengedit/menghapus semua transaksi, mengelola **Manajemen User** (`/users`) & **Master Data** (`/master-data`), **serta memiliki privilege memilih "Dicatat Sebagai / Atas Nama siapa"** (`ActorSelectorField` + `resolveActorAssignment`) saat input/edit Transaksi, Template Rutin, Saving, dan Hutang/Piutang.
2. **DILARANG Pakai Popup Native Browser**
   - Jangan pernah menggunakan `window.confirm()`, `window.alert()`, atau `window.prompt()`.
   - Wajib gunakan:
     - `LippoDialog` (prop keterangan adalah `description`, bukan `subtitle`) untuk modal form/pengaturan.
     - `LippoAlertDialog` (wajib sertakan `onCancel` selain `onClose`, plus `severity="error"` & `destructive` untuk aksi hapus).
     - `notify()` dari `useTracker()` untuk toast (`LippoToast` via Redux Snackbar).
3. **Konsistensi Brand: ParadisaLand (Bukan LippoLand)**
   - Nama file/komponen internal (`lippoland-tokens.css`, `LippoDialog`, dll.) dipertahankan untuk stabilitas token CSS.
   - **Di seluruh tampilan pengguna (UI, Logo, Favicon, `<title>`, Breadcrumb, Header, AccountPanel, Export Excel), WAJIB tertulis `ParadisaLand` dan DILARANG ada teks `LippoLand` yang tampil.**
4. **Wajib Mendukung Light & Dark Mode + Mobile-First (`375×812`)**
   - Selalu gunakan CSS semantic tokens (`var(--color-*)`), jangan hardcode `#ffffff`/`#000000`.
   - Pastikan **0 px horizontal overflow** di layar HP `375×812` (`minWidth: 0`, bungkus `<Chart>` dalam `overflow: 'hidden'`, label tab ringkas, dan set `'&:focus, &.Mui-focusVisible'` pada `<Chip clickable>` berwarna kustom).
   - Lihat detail lengkap di [`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md).
5. **Lindungi Data Produksi & Rahasia**
   - File `.env.local` berisi `MONGODB_URI` aktif ke **database produksi berisi transaksi asli keluarga**.
   - **JANGAN PERNAH** meng-commit `.env.local` ke Git.
   - Saat QA lokal, **JANGAN menghapus atau mengubah transaksi/user/master asli pengguna** (lakukan QA secara read-only).
6. **Lingkungan Windows (PowerShell 5.1)**
   - ExecutionPolicy memblokir skrip `.ps1`. Selalu gunakan `npm.cmd` dan `npx.cmd` (bukan `npm` / `npx`), serta gunakan `;` untuk memisahkan perintah (bukan `&&` / `||`).

---

## 3. Peta Direktori & File Kunci

```text
paradisa-tracker/
├── AGENTS.md                        # Panduan utama AI agent (file ini)
├── CLAUDE.md                        # Ringkasan cepat untuk coding agent
├── README.md                        # Fitur, setup lokal, MongoDB Atlas, & deploy Vercel
├── docs/
│   ├── HANDOFF.md                   # Catatan progress lengkap, konteks sesi, & backlog berikutnya
│   ├── ARCHITECTURE.md              # Arsitektur, skema 10 koleksi MongoDB, kontrak 27 API, aturan bisnis
│   └── DESIGN-SYSTEM.md             # Token warna, Dark Mode, komponen UI baku, aturan mobile
├── .env.example                     # Contoh variabel lingkungan
├── .env.local                       # (gitignored) MONGODB_URI & MONGODB_DB produksi aktif
├── next.config.js                   # Konfigurasi Next 14 (modularizeImports MUI)
├── tsconfig.json                    # Path alias: "@/*" -> src/*, "ui-component/*" -> src/components/ui-component/*
├── public/
│   ├── sw.js                        # Service worker PWA
│   └── icons/                       # Ikon PWA (192x192, 512x512)
└── src/
    ├── middleware.ts                # Proteksi route berbasis cookie 'paradisa_session'
    ├── config.ts                    # Konfigurasi layout shell & font Inter lokal
    ├── api/menu.ts                  # State drawer/sidebar berbasis SWR
    ├── lib/
    │   ├── mongodb.js               # Singleton MongoClient + auto-index 10 koleksi
    │   ├── auth.js                  # PIN scrypt+HMAC, signed cookie 90 hari, requireAuth/Admin, ensureSeedData
    │   ├── memberResolver.js        # Resolusi identitas user:<id> & histori role:<name> lintas koleksi
    │   ├── serializers.js           # Serialisasi dokumen + computeWalletBalances (custom Jenis aware)
    │   └── constants.ts             # Tipe TS, seed default, resolveTxTypeInfo, siklus & format Rupiah
    ├── contexts/
    │   ├── ConfigContext.tsx        # State tema Light/Dark & layout (persisted localStorage)
    │   └── TrackerContext.tsx       # State global keuangan, metrics operasional/bills/savings, SettingsModal
    ├── menu-items/
    │   ├── index.tsx                # Daftar menu sidebar
    │   └── paradisa.tsx             # 9 menu utama level-1 (7 umum + 2 khusus Admin)
    ├── layout/MainLayout/           # AppBar responsif, Sidebar + Drawer mobile, Breadcrumbs sub-route
    ├── components/
    │   ├── paradisa/                # EditTransactionModal, BudgetTargetModal, SettingsModal, QuickMasterModal, ColorPickerField, ActorSelectorField
    │   └── ui-component/            # Logo ParadisaLand + komponen baku Design System (extended/)
    ├── styles/                      # 5 file CSS token & dark mode (JANGAN ditulis ulang manual)
    ├── themes/                      # ThemeCustomization & lippolandOverrides (MUI v5)
    ├── store/                       # Redux store (Snackbar) & ProviderWrapper
    └── app/
        ├── layout.tsx               # Root layout, metadata ParadisaLand, PWA, 5 CSS token berurutan
        ├── manifest.ts              # Web App Manifest PWA
        ├── login/page.tsx           # Route "/login" — Layar masuk PIN 6 digit (keypad + keyboard)
        ├── (dashboard)/
        │   ├── layout.tsx           # Membungkus halaman dengan MainLayout
        │   ├── page.tsx             # Route "/" — Ringkasan Operasional, Input Dinamis, Riwayat Server-Side
        │   ├── dompet-saldo/page.tsx    # Route "/dompet-saldo" — Net Worth, Saldo Dompet, Reconcile, Transfer
        │   ├── tabungan/page.tsx        # Route "/tabungan" — Saving/Tabungan (Setor, Tarik, History, Kategori Custom)
        │   ├── budget-kategori/page.tsx # Route "/budget-kategori" — Amplop budget kategori + Salin bulan lalu
        │   ├── hutang-rutin/page.tsx    # Route "/hutang-rutin" — Hutang/Piutang + Tagihan/Saving Rutin 1-klik
        │   ├── rutin-tabungan/page.tsx  # Route lama -> redirect ke "/hutang-rutin"
        │   ├── analitik/page.tsx        # Route "/analitik" — Analitik Multi-User, Range Tanggal & Drill-Down Kategori
        │   ├── personal/page.tsx        # Route "/personal" — Daftar Data Per Person
        │   ├── personal/[memberKey]/page.tsx # Route "/personal/[memberKey]" — Halaman Khusus 1 User (semua data)
        │   ├── master-data/page.tsx     # Route "/master-data" (Admin) — Jenis Kustom, Kategori & Sub-Kategori, Dompet
        │   └── users/page.tsx           # Route "/users" (Admin) — Manajemen User & PIN 6 digit
        └── api/                     # 29 Route Handler Next.js (force-dynamic, terhubung ke MongoDB Atlas)
```

---

## 4. Fitur Inti yang Harus Selalu Dipertahankan

1. **Login PIN 6 Digit & Manajemen User (`/login`, `/users` khusus Admin)** — pencatatan transaksi otomatis memakai akun yang login; hak edit/hapus sesuai kepemilikan.
2. **Master Data Fleksibel & Kustomisasi Penuh (`/master-data`, khusus Admin + QuickMasterModal inline di semua form):**
   - **Jenis Transaksi Kustom** (`/api/master/types`: default *Pengeluaran*, *Bills / Tagihan Bulanan*, *Savings / Invest*, *Pemasukan*, dan bebas tambah/edit/reorder/arsip-hapus jenis sendiri + custom color picker).
   - **Kategori & Sub-Kategori** per jenis (rename kategori, **edit/rename & reorder sub-kategori**, pindah jenis — semuanya otomatis menyelaraskan transaksi & rutin lama).
   - **Dompet & Tipe Dompet Kustom** (`/api/master/wallets`, `/api/master/items?group=wallet_type`): tambah/edit/reorder dompet beserta tipe dompet bebas (mis. Rekening Syariah, Investasi/RDN, Emas).
   - **Kategori Saving, Kategori Hutang/Piutang, Tag/Event (`#Tag`), Preset Role Anggota, & Preset Nominal Cepat** (`/api/master/items`, `/api/settings`): semua item sistem dapat dikustomisasi & disinkronkan secara global.
3. **Metrik Operasional Akurat & Saving Rate:**
   - **Rata-rata Operasional / Hari** & proyeksi akhir bulan hanya menghitung jenis dengan `includeInDailyAvg: true` (*exclude* Bills & Savings).
   - **Saving Rate** menghitung alokasi jenis `isSaving: true` sebagai tabungan (bukan konsumsi).
4. **Transfer Antar Dompet & Saldo Dompet (`/dompet-saldo`):** Net Worth, saldo aktual real-time, **Sesuaikan Saldo** (`/api/wallets/adjust`), transfer cepat, dan mutasi per dompet.
5. **Saving & Tabungan (`/tabungan`):** Kantong saving berkategori custom dengan **Setor (`+`)**, **Tarik (`-`)**, **Riwayat Mutasi**, dan rekomendasi nabung/bulan.
6. **Hutang, Piutang & Rutin (`/hutang-rutin`):** Hutang/piutang dengan cicilan & jatuh tempo, plus template rutin (mendukung seluruh jenis kustom & siklus `cycleStartDay`).
7. **Siklus Awal Bulan Kustom (`cycleStartDay` 1–31)** tersimpan global di koleksi `settings`.
8. **Riwayat Transaksi Server-Side (`/`)** dengan filter teks, role, jenis kustom, dompet, kategori, sub-kategori, dan `#Tag`.
9. **Analitik Multi-User, Rentang Tanggal & Drill-Down Kategori (`/analitik`, `/api/analytics`):** 3 tab (`Ringkasan`, `Kategori`, `User & Dompet`), chip multi-user, range tanggal bebas, Donut multi-jenis, dan **drill-down daftar transaksi per kategori & sub-kategori**.
10. **Data Per Person (`/personal`, `/personal/[memberKey]`):** Daftar seluruh anggota dan halaman detail khusus tiap user (profil + total all-time, quick switcher, 4 tab: `Ringkasan`, `Transaksi`, `Analitik`, `Lainnya` berisi tabungan/hutang/rutin miliknya).
11. **Export Excel 6-Sheet (`.xlsx`) & PWA** (`GET /api/export`, `src/app/manifest.ts`, `public/sw.js`).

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
- [ ] Uji tampilan di **Light Mode** dan **Dark Mode**, desktop & mobile (`375×812`, 0 px overflow).
- [ ] Pastikan tidak ada teks `"LippoLand"` di UI/title/export dan tidak ada `confirm()`/`alert()`/`prompt()`.
- [ ] Cek `git diff --cached --name-only` — pastikan `.env.local` **tidak ikut ter-stage**.
- [ ] Push ke `origin main` → Vercel otomatis deploy ke `https://trackersimple.vercel.app`.

---

## 6. Dokumentasi Lanjutan

- **Handoff & Catatan Progress Terbaru:** [`docs/HANDOFF.md`](docs/HANDOFF.md)
- **Arsitektur, Skema 10 Koleksi MongoDB, Kontrak 27 API, & Aturan Bisnis:** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- **Design System, Token Warna, Dark Mode, & Komponen UI:** [`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md)
- **Setup Lokal & Deploy Vercel:** [`README.md`](README.md)
