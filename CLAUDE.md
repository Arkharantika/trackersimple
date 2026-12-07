# ParadisaLand — Petunjuk untuk AI Agent (Claude / Coding Agents)

Baca [`AGENTS.md`](AGENTS.md) dan [`docs/HANDOFF.md`](docs/HANDOFF.md) terlebih dahulu sebelum melakukan perubahan apa pun di repositori ini.

Dokumen rujukan utama:
- [`AGENTS.md`](AGENTS.md) — Aturan wajib, peta folder aktual, daftar fitur inti, dan checklist build/deploy.
- [`docs/HANDOFF.md`](docs/HANDOFF.md) — Ringkasan progress lengkap, keputusan desain, aturan teknis penting, dan ide tindak lanjut untuk sesi baru.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Alur data `TrackerContext`, skema 10 koleksi MongoDB, kontrak 27 API Route, logika siklus awal bulan, dan aturan Custom Jenis Transaksi.
- [`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md) — Token warna Light/Dark Mode, komponen UI siap pakai (`PageHeader`, `FormSection`, `Field`, `LippoDialog`, `LippoAlertDialog`, `StatusPill`, `LippoTabs`), dan aturan mobile-first.

Aturan cepat yang tidak boleh dilanggar:
1. **Login PIN 6 Digit & Hak Akses** — semua halaman selain `/login` dilindungi `src/middleware.ts`; semua API selain `/api/auth/*` wajib memanggil `requireAuth()` atau `requireAdmin()`. Admin PIN default: `354313`. Member hanya boleh edit/hapus transaksi miliknya sendiri; Admin bebas semua + kelola `/users` & `/master-data`.
2. **Tanpa `window.confirm` / `alert` / `prompt`** — wajib `LippoDialog` (prop `description`), `LippoAlertDialog` (wajib sertakan `onCancel`), dan `notify()` (`LippoToast`).
3. **Brand UI wajib `ParadisaLand`** (jangan pernah tampilkan teks `LippoLand` ke user) dan seluruh teks UI wajib **Bahasa Indonesia**.
4. **Dukung Light & Dark Mode + Mobile `375×812` (`0 px` overflow)** lewat CSS variables (`var(--color-*)`), jangan hardcode `#fff`/`#000`.
5. **Gunakan `npm.cmd` dan `npx.cmd`** di PowerShell Windows (`;` bukan `&&`), jangan pernah commit `.env.local`, dan jangan hapus/ubah transaksi produksi pengguna di MongoDB saat testing.
