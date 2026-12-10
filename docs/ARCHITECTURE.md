# Arsitektur Sistem, Skema Database, & Kontrak API — ParadisaLand

Dokumen ini menjelaskan cara kerja teknis aplikasi **ParadisaLand** dari frontend hingga MongoDB Atlas agar AI agent baru dapat memahami alur data, struktur 10 koleksi database, 27 endpoint API, dan seluruh aturan bisnis tanpa menebak-nebak.

---

## 1. Gambaran Arsitektur

```text
Browser (HP / Laptop / PC keluarga — PWA)
  │
  ├── src/middleware.ts (cek HttpOnly cookie 'paradisa_session'; redirect ke /login jika belum login)
  │
  ├── ProviderWrapper (src/store/ProviderWrapper.tsx)
  │     ├── Redux Store (Snackbar / LippoToast)
  │     ├── ConfigProvider (Tema Light/Dark -> <html data-theme>)
  │     ├── ThemeCustomization (MUI v5 + lippolandOverrides)
  │     └── TrackerProvider (src/contexts/TrackerContext.tsx)
  │           ├── State bersama seluruh halaman (currentUser, users, transactionTypes, categories,
  │           │   wallets, walletBalances, month, cycleStartDay, rangeMode, transactions,
  │           │   monthTransactions, feedTransactions, budget, recurring, goals, debts, metrics)
  │           ├── Auto-refresh saat tab aktif kembali (document visibilitychange)
  │           └── Global SettingsModal (Pengaturan Awal Bulan)
  │
  ▼ fetch('/api/...', { cache: 'no-store' })
Next.js App Router Route Handlers (27 route di src/app/api/**/route.js, dynamic = 'force-dynamic')
  ├── src/lib/auth.js           (PIN scrypt+HMAC, signed session cookie 90 hari, requireAuth/Admin, resolveActorAssignment, auto-seed)
  ├── src/lib/memberResolver.js (Resolusi identitas user:<id> & histori role:<name> lintas koleksi)
  ├── src/lib/serializers.js    (Serialisasi dokumen + computeWalletBalances)
  └── src/lib/constants.ts      (Tipe TS, seed default, resolveTxTypeInfo, kalkulasi siklus & format Rupiah)
  │
  ▼ getDb() (src/lib/mongodb.js — cached globalThis._mongoClientPromise + auto-index)
MongoDB Atlas (Cluster0 — database default: paradisa_tracker)
  ├── users              (akun PIN 6 digit, role, isAdmin, statusType, active)
  ├── transaction_types  (master jenis transaksi kustom: expense, bills, savings, income, + custom)
  ├── categories         (master kategori per jenis + subCategories[])
  ├── wallets            (master dompet/rekening + initialBalance)
  ├── transactions       (seluruh transaksi: jenis kustom & transfer + subCategory, tag, toWallet, userId)
  ├── budgets            (target pengeluaran bulanan & amplop categoryLimits per bulan)
  ├── settings           (pengaturan global bersama: cycleStartDay)
  ├── recurring          (template tagihan/pemasukan/saving rutin bulanan)
  ├── goals              (kantong saving/tabungan + category bebas, color, history[] setor/tarik)
  ├── debts              (hutang/piutang + category kustom, dueDate, status, payments[] cicilan editable)
  └── master_items       (master item dinamis: wallet_type, saving_category, debt_category, tag, role_preset)
```

### Mengapa State Dipusatkan di `TrackerContext`?
- Header (`src/layout/MainLayout/Header/index.tsx`) memiliki kontrol **Pemilih Bulan**, **Awal Tgl X**, dan **AccountPanel** (info akun login, tema Light/Dark, pengaturan siklus, logout) yang memengaruhi seluruh halaman dashboard.
- Dengan `TrackerProvider`, perpindahan antar menu sidebar terasa instan tanpa kehilangan bulan terpilih atau master data, dan setiap mutasi data cukup memanggil `await fetchDashboard({}, true)` untuk menyegarkan seluruh tampilan.
- Halaman khusus dengan filter lokal intensif (`/analitik`, `/personal`, `/personal/[memberKey]`) tetap tersinkron dengan bulan di Header, namun memanggil endpoint server-side masing-masing (`/api/analytics`, `/api/personal`, `/api/personal/[memberKey]`) agar filter multi-user & rentang tanggal berjalan cepat dan akurat.

### Penyimpanan Lokal (`localStorage`) & Cookie
- **`paradisa_session` (`HttpOnly` signed cookie, 90 hari):** Sesi autentikasi PIN 6 digit (dikelola server).
- **`paradisa_active_wallet_v2` (`localStorage`):** Dompet terakhir yang dipilih di form input.
- **`berry-config-ts` (`localStorage` via `ConfigContext`):** Mode tema Light / Dark & preferensi layout.
- Semua data keuangan & master data **100% tersimpan di MongoDB Atlas**.

---

## 2. Skema Database MongoDB (`paradisa_tracker`) — 10 Koleksi

Koneksi dan inisialisasi indeks berada di [`src/lib/mongodb.js`](../src/lib/mongodb.js). Auto-seed idempoten (Admin default, 4 jenis transaksi default, kategori & dompet awal) dijalankan sekali per cold start di `ensureSeedData(db)` pada [`src/lib/auth.js`](../src/lib/auth.js).

### 2.1 Koleksi `users`
| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | `ObjectId` | ID unik (`id: string`) |
| `name` | `string` | Nama tampilan user (mis. `"Rifqi paradisa"`, `"Athaya Salsabila"`, `"Admin"`) |
| `role` | `string` | Role bebas (mis. `"Suami"`, `"Istri"`, `"Anak"`, `"Admin"`) |
| `isAdmin` | `boolean` | `true` = akses penuh (edit semua transaksi, `/users`, `/master-data`) |
| `statusType` | `StatusPillType` | Warna badge (`info \| error \| waiting \| success \| additional \| neutral`) |
| `pinHash` | `string` | Hash `scrypt` (`salt:derivedHex`) |
| `pinLookup` | `string` | HMAC-SHA256 unik untuk pencarian PIN cepat (**unique index**) |
| `active` | `boolean` | `false` menonaktifkan login tanpa menghapus histori |

### 2.2 Koleksi `transaction_types` (Master Jenis Transaksi Kustom)
| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | `ObjectId` | ID unik |
| `key` | `string` | Slug unik stabil (mis. `expense`, `bills`, `savings`, `income`, `financial_goals`) (**unique index**) |
| `name` | `string` | Label tampilan yang bisa diubah kapan saja |
| `direction` | `'out' \| 'in'` | `'in'` menambah saldo dompet; `'out'` mengurangi saldo dompet asal |
| `includeInDailyAvg` | `boolean` | `true` = masuk **Pengeluaran Operasional** & **Rata-rata / Hari** (hanya untuk `out`) |
| `isSaving` | `boolean` | `true` = dihitung sebagai **Savings / Invest / Financial Goals** (menaikkan *Saving Rate*, bukan konsumsi) |
| `color` | `string` | Hex color untuk chip, badge, dan grafik |
| `sortOrder` | `number` | Urutan tampilan |
| `active` | `boolean` | `false` jika diarsipkan (aman untuk histori lama) |

### 2.3 Koleksi `categories`
| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | `ObjectId` | ID unik |
| `type` | `string` | Mengacu ke `transaction_types.key` (mis. `expense`, `bills`, `savings`, `income`, atau jenis custom) |
| `name` | `string` | Nama kategori (maks. 60 karakter) |
| `color` | `string` | Hex color |
| `subCategories` | `string[]` | Daftar sub-kategori opsional |
| `sortOrder` | `number` | Urutan tampilan |
| `active` | `boolean` | `false` jika diarsipkan |

**Indeks:** `{ type: 1, name: 1 }` (`unique: true`).

### 2.4 Koleksi `wallets`
| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | `ObjectId` | ID unik |
| `name` | `string` | Nama dompet/rekening (**unique index**) |
| `type` | `'cash' \| 'bank' \| 'ewallet' \| 'credit' \| 'other'` | Jenis dompet |
| `initialBalance` | `number` | Saldo awal (integer Rupiah) |
| `color` | `string` | Hex color |
| `sortOrder` | `number` | Urutan tampilan |
| `active` | `boolean` | `false` jika diarsipkan |

### 2.5 Koleksi `transactions`
| Field | Tipe | Keterangan |
|---|---|---|
| `_id` | `ObjectId` | ID unik (`id: string`) |
| `date` | `string` | Format wajib `YYYY-MM-DD` |
| `month` | `string` | Format `YYYY-MM`, diturunkan dari `date.slice(0, 7)` |
| `type` | `string` | `'transfer'` atau salah satu `transaction_types.key` (`expense`, `bills`, `savings`, `income`, custom) |
| `category` | `string` | Nama kategori (atau `'Transfer Antar Dompet'` / `'Penyesuaian Saldo'`) |
| `subCategory` | `string` | Sub-kategori opsional |
| `amount` | `number` | Bilangan bulat positif dalam Rupiah (`Math.round`) |
| `note` | `string` | Catatan opsional (maks. 140 karakter) |
| `tag` | `string` | Tag / Event opsional tanpa `#` (maks. 40 karakter) |
| `role` | `string` | Role akun pencatat (otomatis dari sesi login) |
| `wallet` | `string` | Dompet utama / dompet asal transfer |
| `toWallet` | `string` | Dompet tujuan (khusus `type === 'transfer'`) |
| `userId` | `string` | ID user pencatat (otomatis dari sesi login; transaksi historis lama bisa kosong) |
| `createdBy` | `string` | Nama user pencatat |
| `recurringId` | `string` | Opsional; ID dokumen `recurring` bila dicatat 1-klik |
| `createdAt` / `updatedAt` | `string` | ISO timestamp |

**Indeks:** `{ month: 1, date: -1 }`, `{ date: -1, createdAt: -1 }`, `{ userId: 1, date: -1 }`, `{ type: 1, date: -1 }`, `{ category: 1, date: -1 }`, `{ tag: 1 }`.

> **Catatan Penting Query Siklus:** Karena siklus bulanan bisa dimulai bukan tanggal 1 (mis. tgl 25 Nov – 24 Des), seluruh query periode menyaring berdasarkan field **`date` (`$gte: startDate, $lte: endDate`)**, BUKAN hanya field `month`.

### 2.6 Koleksi `budgets`
- `month` (`YYYY-MM`, **unique index**), `limit` (target total siklus), `categoryLimits` (`Record<string, number>`), `updatedBy`, `updatedAt`.

### 2.7 Koleksi `settings`
- Dokumen tunggal `key: 'app_settings'` (**unique index**), `cycleStartDay` (`1..31`, default `1`), `quickAmounts` (`number[]`), `savingPresets` (`number[]`), `budgetPresets` (`number[]`), `updatedBy`, `updatedAt`.

### 2.8 Koleksi `recurring`
- `title`, `type` (`'transfer'` atau `transaction_types.key`), `amount`, `category`, `subCategory`, `wallet`, `toWallet` (khusus `transfer`), `tag`, `note`, `role`, `userId`, `createdBy`, `dayOfMonth` (`1..28`), `createdAt`. **Indeks:** `{ dayOfMonth: 1 }`.

### 2.9 Koleksi `goals` (Kantong Saving & Tabungan)
- `title`, `category` (mengacu Master `saving_category` atau custom), `color`, `targetAmount`, `currentAmount`, `deadline`, `ownerRole`, `userId`, `createdBy`, `note`, `history[]` (`{ id, action: 'deposit'|'withdraw', amount, wallet, date, note, recordedBy }` — mendukung edit & hapus item riwayat), `createdAt`, `updatedAt`. **Indeks:** `{ createdAt: -1 }`.

### 2.10 Koleksi `debts` (Hutang & Piutang)
- `type` (`payable` | `receivable`), `category` (mengacu Master `debt_category` atau custom), `person`, `title`, `totalAmount`, `paidAmount`, `dueDate`, `status` (`open` | `paid`), `note`, `role`, `userId`, `createdBy`, `payments[]` (`{ id, date, amount, wallet, note, recordedBy }` — mendukung edit & hapus item riwayat), `createdAt`, `updatedAt`. **Indeks:** `{ status: 1, dueDate: 1 }`, `{ createdAt: -1 }`.

### 2.11 Koleksi `master_items` (Master Item Sistem Dinamis)
- `group` (`'wallet_type' | 'saving_category' | 'debt_category' | 'tag' | 'role_preset'`), `key` (slug unik per grup), `name`, `color`, `statusType` (khusus `role_preset`), `sortOrder`, `active`, `createdAt`, `updatedAt`.
- **Indeks:** `{ group: 1, key: 1 }` (`unique: true`), `{ group: 1, sortOrder: 1, name: 1 }`.
- Rename pada `saving_category` otomatis menyelaraskan `goals.category`; `debt_category` → `debts.category`; `tag` → `transactions.tag` & `recurring.tag`.

---

## 3. Kontrak Seluruh API Route (27 Endpoint di `src/app/api/`)

Semua route memakai `export const dynamic = 'force-dynamic';` dan terlindungi autentikasi (`requireAuth` / `requireAdmin`), kecuali `/api/auth/*`.

| Endpoint | Method | Akses / Parameter | Fungsi & Response Utama |
|---|---|---|---|
| `/api/auth/login` | `POST` | Publik `{ pin }` | Verifikasi PIN 6 digit (rate-limited), set cookie `paradisa_session` (90 hari), return `{ ok, user }`. |
| `/api/auth/logout` | `POST` | Publik | Hapus cookie `paradisa_session`. |
| `/api/auth/me` | `GET` | Cookie sesi | Cek sesi & kembalikan `{ authenticated, user }`. |
| `/api/users` | `GET` / `POST` | Admin | Daftar semua user (`GET`) & tambah user PIN 6 digit unik (`POST`). |
| `/api/users/[id]` | `PATCH` / `DELETE` | Admin | Edit nama/role/akses/badge/aktif/reset PIN atau hapus user. |
| `/api/master/types` | `GET` / `POST` | `GET` auth, `POST` Admin | Daftar & tambah **Master Jenis Transaksi** kustom (`name`, `direction`, `includeInDailyAvg`, `isSaving`, `color`). |
| `/api/master/types/[id]` | `PATCH` / `DELETE` | Admin | Edit jenis (`PATCH`) atau hapus/arsipkan (`DELETE`; menjaga minimal 1 jenis `in` & 1 `out` aktif). |
| `/api/master/categories` | `GET` / `POST` | `GET` auth, `POST` Admin | Daftar & tambah kategori + sub-kategori untuk jenis mana pun. |
| `/api/master/categories/[id]` | `PATCH` / `DELETE` | Admin | Edit kategori/sub-kategori/pindah jenis (sinkron otomatis ke transaksi lama) atau hapus/arsipkan. |
| `/api/master/wallets` | `GET` / `POST` | `GET` auth, `POST` Admin | Daftar & tambah master dompet (mendukung tipe dompet kustom) beserta `initialBalance`. |
| `/api/master/wallets/[id]` | `PATCH` / `DELETE` | Admin | Edit dompet (sinkron nama ke `transactions`, `recurring`, `goals`, `debts`), reorder (`move`), atau hapus/arsipkan. |
| `/api/master/items` | `GET` / `POST` | `GET` auth, `POST` Admin | Daftar & tambah master item sistem (`wallet_type`, `saving_category`, `debt_category`, `tag`, `role_preset`). |
| `/api/master/items/[id]` | `PATCH` / `DELETE` | Admin | Edit (sinkron nama otomatis ke koleksi terkait), reorder (`move`), atau hapus/arsipkan master item. |
| `/api/wallets/adjust` | `POST` | Auth | Penyesuaian saldo (*balance reconciliation*): sadar `transaction_types` kustom, mendukung pilihan `txType`, `category`, `tag`, & `date`. |
| `/api/dashboard` | `GET` | Query: `month`, `rangeMode`, `startDate`, `endDate` | Agregasi utama: `currentUser`, `users`, `transactionTypes`, `categories`, `wallets`, `walletBalances`, `availableTags`, `transactions`, `monthTransactions`, `feedTransactions`, `budgetLimit`, `categoryLimits`, `prevMonthSummary`, `trend`, `recurring`, `goals`, `debts`. |
| `/api/analytics` | `GET` | Query: `month`, `rangeMode`, `startDate`, `endDate`, `members`, `wallet`, `category` | Analitik server-side single/multi-user & rentang tanggal kustom: KPI operasional/bills/savings, `typeBreakdown`, `categoriesByType`, `transactions` (drill-down), tren 6 siklus & per-user, arus kas kumulatif, harian, pola hari Sen–Min, Budget vs Realisasi, Top 5, kebiasaan berulang, `#Tag`, dompet, dan `insights`. |
| `/api/personal` | `GET` | Query: `month`, `rangeMode`, `startDate`, `endDate` | Daftar seluruh person/user/role beserta ringkasan periode & statistik sepanjang waktu. |
| `/api/personal/[memberKey]` | `GET` | Path: `slug`, Query periode | Profil keuangan lengkap 1 person: statistik all-time, KPI periode, insight, daftar transaksi, analitik lengkap + drill-down kategori, plus `goals`, `debts`, `recurring` miliknya. |
| `/api/transactions` | `GET` / `POST` | `GET`: pagination & filter server-side (`scope`, `search`, `type`, `role`, `wallet`, `category`, `subCategory`, `tag`) | Ambil riwayat lintas bulan atau catat transaksi baru (User terkunci ke akun sendiri; Admin dapat memilih `asUserId` / `asRole`). |
| `/api/transactions/[id]` | `PATCH` / `DELETE` | Auth (ownership check) | Edit (termasuk ganti jenis transaksi; Admin juga bisa memindah kepemilikan via `asUserId`/`asRole`) atau hapus transaksi. User biasa terbatas pada transaksinya sendiri; Admin bebas semua. |
| `/api/budget` | `GET` / `PUT` | Auth | Ambil/simpan target bulanan & `categoryLimits`; mendukung `copyFromMonth`. |
| `/api/settings` | `GET` / `PUT` | Auth | Ambil/simpan `cycleStartDay` (`1..31`). |
| `/api/recurring` | `GET` / `POST` | Auth | Daftar & tambah template rutin (mendukung seluruh jenis kustom & sub-kategori). |
| `/api/recurring/[id]` | `PATCH` / `DELETE` | Auth | Edit atau hapus template rutin. |
| `/api/goals` | `GET` / `POST` | Auth | Daftar & buat kantong saving baru (kategori bebas/custom). |
| `/api/goals/[id]` | `PATCH` / `DELETE` | Auth | Setor (`+`), tarik (`-`) dengan pencatatan `history[]` + opsional mutasi dompet, edit penuh, atau hapus kantong. |
| `/api/debts` | `GET` / `POST` | Auth | Daftar & catat hutang (`payable`) atau piutang (`receivable`). |
| `/api/debts/[id]` | `PATCH` / `DELETE` | Auth | Catat cicilan/pelunasan (opsional masuk mutasi dompet), edit, atau hapus catatan hutang/piutang. |
| `/api/export` | `GET` | Query periode (`nodejs` runtime) | Ekspor Excel `.xlsx` **6 sheet** (`Transaksi`, `Ringkasan & Net Worth` dengan breakdown Operasional/Bills/Savings, `Saldo Dompet`, `Budget Kategori`, `Saving & Tabungan`, `Hutang & Piutang`). |

---

## 4. Aturan Bisnis Kritis

### 4.1 Logika Siklus Awal Bulan (`cycleStartDay` 1..31)
Dikelola terpusat di `src/lib/constants.ts` (`getCycleDateRange`, `getCycleMonthForDate`, `resolveRecurringDateInCycle`):
- `cycleStartDay === 1`: kalender normal.
- `cycleStartDay` `2..14`: bulan `M` berjalan dari tgl `D` bulan `M` s/d H-1 tgl `D` bulan `M+1`.
- `cycleStartDay` `15..31`: bulan `M` berjalan dari tgl `D` bulan `M-1` s/d H-1 tgl `D` bulan `M`.
- Menggunakan `clampDateInMonth` + `shiftDateDays(..., -1)` sehingga bebas gap/overlap pada Februari & bulan 30 hari. Server selalu memakai `getJakartaToday()` (`UTC+7`).

### 4.2 Perhitungan Jenis Transaksi Kustom (`resolveTxTypeInfo`)
- **`direction === 'in'`** (mis. *Pemasukan*): `+` saldo dompet & total `income`.
- **`isTransfer`** (`type === 'transfer'`): `-` dompet asal, `+` dompet tujuan; tidak mengubah total pemasukan/pengeluaran.
- **`direction === 'out' && includeInDailyAvg === true`** (mis. *Pengeluaran Operasional*): `-` saldo dompet, masuk `operationalExpense`, menjadi dasar **Rata-rata Operasional / Hari** & **Estimasi Operasional Akhir Bulan**.
- **`direction === 'out' && !includeInDailyAvg && !isSaving`** (mis. *Bills / Tagihan Bulanan*): `-` saldo dompet, masuk `billsTotal` & total konsumsi (`expense`), **tidak** memengaruhi rata-rata harian operasional.
- **`direction === 'out' && isSaving === true`** (mis. *Savings / Invest / Financial Goals*): `-` saldo dompet asal, masuk `savingsTotal`, **tidak** dianggap pengeluaran konsumsi, dan **ikut menaikkan `Saving Rate (%)`** (`(income - (operationalExpense + billsTotal)) / income`).
- **`balance` (Sisa Kas Bebas Periode)** = `income - (operationalExpense + billsTotal + savingsTotal)`.

### 4.3 Pemisahan `transactions` vs `monthTransactions` vs `feedTransactions`
- `transactions`: mengikuti filter periode aktif (`month` / `custom` / `all`) → untuk KPI & ringkasan Home.
- `monthTransactions`: selalu mengikuti siklus bulan terpilih (`cycleRange`) → untuk Budget Kategori, peringatan over-budget, dan status **Tercatat** pada Tagihan Rutin.
- `feedTransactions`: transaksi terbaru lintas semua bulan (pagination per 80 item + server-side search saat filter aktif).

### 4.4 Resolusi Identitas Anggota (`src/lib/memberResolver.js`)
Menyatukan akun PIN terdaftar (`user:<id>`, slug URL `user_<id>`) dengan transaksi historis lama yang belum memiliki `userId`:
- Jika `record.userId` cocok dengan user terdaftar → dipetakan ke `user:<id>`.
- Jika `record.userId` kosong dan tepat 1 user aktif memiliki `role` sama → otomatis digabungkan ke `user:<id>` tersebut.
- Jika masih ada role historis tanpa akun → tetap dipertahankan sebagai `role:<lower>` (slug `role_<lower>`).
