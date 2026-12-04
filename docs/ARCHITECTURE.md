# Arsitektur Sistem, Skema Database, & Kontrak API — ParadisaLand

Dokumen ini menjelaskan cara kerja teknis aplikasi **ParadisaLand** dari frontend hingga MongoDB Atlas agar AI agent baru dapat memahami alur data, struktur dokumen database, dan semua endpoint API tanpa menebak-nebak.

---

## 1. Gambaran Arsitektur

```text
Browser (HP / Laptop / PC keluarga)
  │
  ├── ProviderWrapper (src/store/ProviderWrapper.tsx)
  │     ├── Redux Store (Snackbar / LippoToast)
  │     ├── ConfigProvider (Tema Light/Dark -> <html data-theme>)
  │     ├── ThemeCustomization (MUI v5 + lippolandOverrides)
  │     └── TrackerProvider (src/contexts/TrackerContext.tsx)
  │           ├── State bersama 4 halaman (month, cycleStartDay, rangeMode, transactions, feed, budget, recurring, goals, metrics)
  │           ├── Auto-refresh saat tab aktif kembali (document visibilitychange)
  │           └── Global SettingsModal (Pengaturan Awal Bulan)
  │
  ▼ fetch('/api/...', { cache: 'no-store' })
Next.js App Router Route Handlers (src/app/api/**/route.js, dynamic = 'force-dynamic')
  │
  ▼ getDb() (src/lib/mongodb.js — cached globalThis._mongoClientPromise)
MongoDB Atlas (Cluster0 — database default: paradisa_tracker)
  ├── users          (akun PIN 6 digit, role, isAdmin, statusType, active)
  ├── categories     (master kategori pengeluaran/pemasukan + subCategories)
  ├── wallets        (master dompet/rekening + initialBalance)
  ├── transactions   (expense, income, transfer + subCategory, tag, toWallet, userId)
  ├── budgets
  ├── settings
  ├── recurring
  ├── goals          (kantong saving + category, color, history[] setor/tarik)
  └── debts          (hutang/piutang + dueDate, status, payments[] cicilan)
```

### Mengapa State Dipusatkan di `TrackerContext`?
- Header (`src/layout/MainLayout/Header/index.tsx`) memiliki kontrol **Role Aktif**, **Pemilih Bulan**, dan **Awal Tgl X** yang memengaruhi seluruh 4 halaman (`/`, `/analitik`, `/budget-kategori`, `/rutin-tabungan`).
- Dengan `TrackerProvider` di `ProviderWrapper.tsx`, perpindahan halaman melalui Sidebar terasa instan tanpa kehilangan filter periode, bulan terpilih, atau role aktif, dan setiap mutasi data (tambah/edit/hapus) cukup memanggil `await fetchDashboard({}, true)` untuk menyegarkan seluruh tampilan.

### Penyimpanan Lokal (`localStorage`)
Hanya preferensi perangkat yang disimpan di `localStorage`:
- `paradisa_active_role_v2` — Role default di perangkat ini (`'Suami' | 'Istri' | 'Anak'`).
- `paradisa_active_wallet_v2` — Dompet terakhir yang dipilih di form input.
- `berry-config-ts` (dikelola `ConfigContext`) — Mode tema Light / Dark & preferensi layout.

Semua data keuangan (transaksi, budget, siklus awal bulan, rutin, tabungan) **100% tersimpan di MongoDB Atlas**.

---

## 2. Skema Database MongoDB (`paradisa_tracker`)

Koneksi dan inisialisasi indeks berada di [`src/lib/mongodb.js`](../src/lib/mongodb.js). Indeks dibuat otomatis sekali per proses server (`globalThis._mongoIndexesReady`).

### 2.1 Koleksi `transactions`
Menyimpan seluruh catatan pemasukan dan pengeluaran keluarga.

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | `ObjectId` | ID unik MongoDB (dikembalikan ke client sebagai `id: string`) |
| `date` | `string` | Format wajib `YYYY-MM-DD` (mis. `"2026-12-03"`) |
| `month` | `string` | Format `YYYY-MM`, diturunkan dari `date.slice(0, 7)` (bulan kalender transaksi) |
| `type` | `'expense' \| 'income'` | Tipe transaksi |
| `category` | `string` | Kategori (lihat `CATEGORIES` di `src/lib/constants.ts`) |
| `amount` | `number` | Bilangan bulat positif dalam Rupiah (`Math.round`) |
| `note` | `string` | Catatan opsional (maks. 140 karakter) |
| `role` | `'Suami' \| 'Istri' \| 'Anak'` | Anggota keluarga yang mengisi (dinormalisasi via `normalizeRole`) |
| `wallet` | `string` | `'Cash / Tunai' \| 'Transfer Bank' \| 'E-Wallet / QRIS' \| 'Kartu Kredit'` |
| `createdBy` | `string` | Identitas pembuat (default mengikuti `role`, maks. 30 karakter) |
| `recurringId` | `string` | Opsional; ID dokumen `recurring` jika dicatat dari tombol 1-klik "Catat Bulan Ini" |
| `createdAt` | `string` | ISO timestamp saat dibuat |
| `updatedAt` | `string` | ISO timestamp saat terakhir diedit (ada setelah `PATCH`) |

**Indeks:** `{ month: 1, date: -1 }`, `{ date: -1, createdAt: -1 }`.

> **Catatan Penting Query Siklus:** Karena siklus bulanan bisa dimulai bukan tanggal 1 (mis. tgl 25 Nov – 24 Des), query periode di `/api/dashboard` dan `/api/export` menyaring berdasarkan field **`date` (`$gte: startDate, $lte: endDate`)**, BUKAN hanya field `month`.

### 2.2 Koleksi `budgets`
Menyimpan target total pengeluaran bulanan dan amplop budget per kategori untuk tiap bulan siklus (`YYYY-MM`).

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | `ObjectId` | ID unik |
| `month` | `string` | Format `YYYY-MM` (**unique index**) |
| `limit` | `number` | Target total pengeluaran bulanan (`0` berarti tanpa target) |
| `categoryLimits` | `Record<string, number>` | Peta `{ "Makanan & Minuman": 1500000, ... }` (hanya nilai `> 0`) |
| `updatedBy` | `string` | Role terakhir yang memperbarui |
| `updatedAt` | `string` | ISO timestamp |

**Indeks:** `{ month: 1 }` (`unique: true`).

### 2.3 Koleksi `settings`
Menyimpan pengaturan global bersama seluruh anggota keluarga (dokumen tunggal `key: 'app_settings'`).

| Field | Tipe | Keterangan |
|---|---|---|
| `key` | `string` | Selalu `'app_settings'` |
| `cycleStartDay` | `number` | Bilangan bulat `1..31` (default `1`) |
| `updatedBy` | `string` | Role terakhir yang mengubah |
| `updatedAt` | `string` | ISO timestamp |

### 2.4 Koleksi `recurring`
Menyimpan template tagihan / pemasukan rutin bulanan.

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | `ObjectId` | ID unik (`id` di response) |
| `title` | `string` | Nama rutin, mis. `"WiFi"`, `"Listrik"` (maks. 80 karakter) |
| `type` | `'expense' \| 'income'` | Tipe transaksi |
| `amount` | `number` | Nominal default (bilangan bulat > 0) |
| `category` | `string` | Kategori default |
| `wallet` | `string` | Dompet default |
| `role` | `'Suami' \| 'Istri' \| 'Anak'` | Penanggung jawab |
| `dayOfMonth` | `number` | Tanggal rutin tiap bulan (`1..28`, dibatasi 28 agar aman di Februari) |
| `createdAt` | `string` | ISO timestamp |

**Indeks:** `{ dayOfMonth: 1 }`.

### 2.5 Koleksi `goals`
Menyimpan target tabungan keluarga.

| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | `ObjectId` | ID unik (`id` di response) |
| `title` | `string` | Nama target, mis. `"Dana Darurat"` (maks. 80 karakter) |
| `targetAmount` | `number` | Target nominal (> 0) |
| `currentAmount` | `number` | Saldo yang sudah terkumpul (>= 0) |
| `deadline` | `string` | Opsional, format `YYYY-MM-DD` atau `""` |
| `ownerRole` | `'Suami' \| 'Istri' \| 'Anak'` | Penanggung jawab target |
| `note` | `string` | Catatan opsional (maks. 120 karakter) |
| `createdAt` | `string` | ISO timestamp |

**Indeks:** `{ createdAt: -1 }`.

---

## 3. Kontrak Seluruh API Route (`src/app/api/`)

Semua route memakai `export const dynamic = 'force-dynamic';` agar tidak pernah di-cache secara statis oleh Next.js.

| Endpoint | Method | Parameter / Body | Fungsi & Response Utama |
|---|---|---|---|
| `/api/auth/login` | `POST` | JSON: `{ pin }` (6 digit) | Verifikasi PIN 6 digit (rate-limited), set `HttpOnly` signed cookie `paradisa_session` (90 hari), return `{ ok, user }`. |
| `/api/auth/logout` | `POST` | — | Menghapus cookie `paradisa_session`. |
| `/api/auth/me` | `GET` | — | Memverifikasi cookie sesi & mengembalikan `{ authenticated, user }`. |
| `/api/users` | `GET` / `POST` | Admin only | Daftar semua user (`GET`) dan tambah user baru dengan PIN 6 digit unik (`POST`). |
| `/api/users/[id]` | `PATCH` / `DELETE` | Admin only | Edit nama/role/akses/badge/aktif/reset PIN (`PATCH`) atau hapus user (`DELETE`). |
| `/api/master/types` | `GET` / `POST` | `GET` auth, `POST` Admin | Daftar & tambah **Master Jenis Transaksi** kustom (`name`, `direction: out\|in`, `includeInDailyAvg`, `isSaving`, `color`). Default ter-seed: `Pengeluaran`, `Bills / Tagihan Bulanan`, `Savings / Invest`, `Pemasukan`. |
| `/api/master/types/[id]` | `PATCH` / `DELETE` | Admin only | Edit nama/perilaku/warna jenis (`PATCH`) atau hapus/arsipkan (`DELETE`, aman untuk histori transaksi & kategori). |
| `/api/master/categories` | `GET` / `POST` | `GET` auth, `POST` Admin | Ambil daftar kategori & sub-kategori untuk seluruh jenis (`GET`) atau tambah baru (`POST`). |
| `/api/master/categories/[id]` | `PATCH` / `DELETE` | Admin only | Edit kategori, sub-kategori, atau pindahkan ke jenis lain (sinkron otomatis ke transaksi lama), atau hapus/arsipkan (`DELETE`). |
| `/api/master/wallets` | `GET` / `POST` | `GET` auth, `POST` Admin | Ambil master dompet (`GET`) atau tambah dompet baru beserta `initialBalance` (`POST`). |
| `/api/master/wallets/[id]` | `PATCH` / `DELETE` | Admin only | Edit dompet (sinkron nama ke transaksi lama) atau hapus/arsipkan (`DELETE`). |
| `/api/dashboard` | `GET` | Query: `month`, `rangeMode`, `startDate`, `endDate` | Endpoint agregasi utama (wajib login). Mengembalikan `currentUser`, `users`, `categories`, `wallets`, `walletBalances`, `transactions`, `monthTransactions`, `feedTransactions`, `budgetLimit`, `categoryLimits`, `prevMonthSummary`, `trend`, `recurring`, dan `goals`. |
| `/api/analytics` | `GET` | Query: `month`, `rangeMode`, `startDate`, `endDate`, `members`, `wallet`, `category` | Endpoint analitik khusus lintas-user & rentang tanggal kustom (wajib login). Mendukung single-user / multi-user (`members` koma-terpisah, menangani `user:<id>` & histori `role:<name>`), KPI + delta periode lalu, tren 6 siklus terfilter, tren 6 siklus per-user, arus kas kumulatif, pengeluaran harian, donut kategori & sub-kategori (pengeluaran/pemasukan), Budget vs Realisasi, pola belanja per hari (Sen–Min), Top 5 pengeluaran terbesar, kebiasaan berulang, rekap `#Tag`, perbandingan multi-user, dompet, dan insight otomatis. |
| `/api/personal` | `GET` | Query: `month`, `rangeMode`, `startDate`, `endDate` | Daftar seluruh person/user/role beserta ringkasan periode (pemasukan, pengeluaran, selisih, porsi keluarga, kategori terbesar) dan statistik sepanjang waktu (total transaksi, dompet favorit, jumlah saving/hutang/rutin). |
| `/api/personal/[memberKey]` | `GET` | Path: `slug` (`user_<id>` / `role_<name>`), Query: `month`, `rangeMode`, `startDate`, `endDate` | Halaman detail khusus 1 person: profil + statistik sepanjang waktu, KPI periode + delta periode lalu, insight personal, seluruh daftar transaksi milik person tersebut, grafik analitik lengkap (tren 6 siklus, arus kas kumulatif, harian, donut kategori/sub-kategori, pola hari, top 5, kebiasaan, dompet, `#Tag`), serta daftar `goals`, `debts`, dan `recurring` miliknya. |
| `/api/transactions` | `GET` | Query: `scope=all\|period`, `skip`, `limit`, `search`, `type`, `role`, `wallet`, `category`, `subCategory`, `startDate`, `endDate` | Mendukung pagination & pencarian/filter **server-side** di seluruh histori MongoDB. |
| `/api/transactions` | `POST` | JSON: `{ type, amount, category?, subCategory?, date, note?, role?, wallet, toWallet?, recurringId? }` | Mendukung `expense`, `income`, dan `transfer`. Member otomatis tercatat atas akun/role-nya sendiri; Admin dapat memilih role lain. |
| `/api/transactions/[id]` | `PATCH` / `DELETE` | Path param `id` | Edit atau hapus transaksi. Member hanya boleh mengubah/menghapus transaksi miliknya sendiri; Admin bebas semua. |
| `/api/budget` | `GET` / `PUT` | `PUT`: `{ month, limit?, categoryLimits?, copyFromMonth? }` | Ambil atau simpan target bulanan & amplop kategori; mendukung `copyFromMonth` untuk salin 1 klik dari bulan lalu. |
| `/api/settings` | `GET` / `PUT` | JSON: `{ cycleStartDay }` | Ambil / simpan `cycleStartDay` (`1..31`) ke `settings` (`key: 'app_settings'`). |
| `/api/recurring` | `GET` / `POST` | JSON: `{ title, type, amount, category, subCategory?, wallet, role, dayOfMonth }` | Daftar & tambah template rutin (mendukung `subCategory`). |
| `/api/recurring/[id]` | `PATCH` / `DELETE` | Path param `id` | Edit atau hapus template rutin. |
| `/api/goals` | `GET` / `POST` | JSON: `{ title, category?, color?, targetAmount, currentAmount?, deadline?, note? }` | Daftar & buat kantong saving baru. |
| `/api/goals/[id]` | `PATCH` / `DELETE` | JSON: `{ addAmount, wallet?, recordTransaction? }` atau `{ withdrawAmount, wallet?, recordTransaction? }` atau edit penuh | Setor (`+`), tarik (`-`) dengan pencatatan `history[]` + opsional mutasi dompet, edit penuh, atau hapus kantong. |
| `/api/debts` | `GET` / `POST` | JSON: `{ type, person, title, totalAmount, paidAmount?, dueDate?, note? }` | Daftar & catat hutang (`payable`) atau piutang (`receivable`). |
| `/api/debts/[id]` | `PATCH` / `DELETE` | JSON: `{ paymentAmount, wallet?, recordTransaction? }` atau edit penuh | Catat cicilan/pelunasan (opsional masuk mutasi dompet), edit, atau hapus catatan hutang/piutang. |
| `/api/wallets/adjust` | `POST` | JSON: `{ wallet, targetBalance, note? }` | Penyesuaian saldo (*balance reconciliation*): otomatis membuat transaksi `Penyesuaian Saldo` sebesar selisih saldo aktual vs saldo sebenarnya. |
| `/api/export` | `GET` | Query: `month`, `rangeMode`, `startDate?`, `endDate?` | Runtime `nodejs`. Membuat file `.xlsx` **6 sheet** (`Transaksi`, `Ringkasan & Net Worth`, `Saldo Dompet`, `Budget Kategori`, `Saving & Tabungan`, `Hutang & Piutang`). |

---

## 4. Aturan Bisnis Kritis (`src/lib/constants.ts`)

### 4.1 Logika Siklus Awal Bulan (`cycleStartDay` 1..31)
Fungsi `getCycleDateRange(monthStr, cycleStartDay)` dan `getCycleMonthForDate(dateStr, cycleStartDay)` menerapkan standar aplikasi keuangan modern:
- **`cycleStartDay === 1`**: Kalender normal (`YYYY-MM-01` s/d akhir bulan).
- **`cycleStartDay` 2..14**: Siklus bulan `M` dimulai tgl `D` di bulan `M` sampai H-1 tgl `D` di bulan `M+1`.
  - Contoh (`D = 5`, `M = 2026-12`): `2026-12-05` s/d `2027-01-04`.
- **`cycleStartDay` 15..31 (Siklus Gajian Akhir Bulan)**: Siklus bulan `M` dimulai tgl `D` di bulan `M-1` sampai H-1 tgl `D` di bulan `M`.
  - Contoh (`D = 25`, `M = 2026-12`): `2026-11-25` s/d `2026-12-24`.
- **Clamping Bulan Pendek (Februari 28/29 hari & bulan 30 hari):**
  - Setiap tanggal mulai di-clamp ke jumlah hari maksimum bulan tersebut (`clampDateInMonth`), lalu tanggal akhir dihitung tepat `shiftDateDays(nextStart, -1)`.
  - Hasilnya **dijamin tidak pernah ada celah (gap) maupun hari ganda (overlap)** antar siklus di seluruh kombinasi 31 tanggal mulai × tahun kabisat/non-kabisat.
- **Zona Waktu Server:** Di server (Vercel berjalan di UTC), fungsi `getJakartaToday()` menambahkan offset `+7 jam` (WIB) agar penentuan siklus bulan berjalan sesuai waktu Indonesia.

### 4.2 Pemisahan `transactions` vs `monthTransactions` vs `feedTransactions`
Agar filter periode ringkasan tidak merusak halaman lain:
- `transactions`: mengikuti filter aktif (`month` / `custom` / `all`) → dipakai untuk **4 kartu KPI**, **Ringkasan per Anggota**, **Analitik & Grafik**, dan mode riwayat `Sesuai Periode`.
- `monthTransactions`: selalu mengikuti **siklus bulan terpilih** (`cycleRange`) → dipakai untuk **Budget Kategori**, **peringatan over-budget**, dan status **✓ Tercatat** pada Tagihan Rutin.
- `feedTransactions`: transaksi terbaru lintas semua bulan (di-paginate bertahap per 80 item) → dipakai oleh tampilan default **Riwayat Transaksi (`Semua Bulan`)**.

### 4.3 Normalisasi Data Lama / Defensif
- `normalizeRole(val, 'Suami')` memastikan data lama yang belum memiliki field `role` tetap terbaca bersih sebagai salah satu dari `'Suami' | 'Istri' | 'Anak'`.
- `normalizeWallet(val)` memastikan transaksi lama tanpa `wallet` otomatis jatuh ke `'Cash / Tunai'`.
- Semua nominal di-`Math.round()` menjadi integer Rupiah (tanpa floating-point error).
