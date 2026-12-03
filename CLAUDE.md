# ParadisaLand — Petunjuk untuk AI Agent (Claude / Coding Agents)

Baca [`AGENTS.md`](AGENTS.md) terlebih dahulu sebelum melakukan perubahan apa pun di repositori ini.

Dokumen rujukan utama:
- [`AGENTS.md`](AGENTS.md) — Aturan wajib, peta folder, fitur inti, dan checklist build/deploy.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Alur data `TrackerContext`, skema 5 koleksi MongoDB, kontrak 10 API Route, dan aturan bisnis siklus awal bulan.
- [`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md) — Token warna Light/Dark Mode, komponen UI siap pakai (`PageHeader`, `FormSection`, `Field`, `LippoDialog`, `LippoAlertDialog`, `StatusPill`), dan cara menambah halaman baru.

Aturan cepat yang tidak boleh dilanggar:
1. **Tanpa Login / AuthGuard** — akses terbuka untuk anggota keluarga (`Suami`, `Istri`, `Anak`).
2. **Tanpa `window.confirm` / `alert` / `prompt`** — wajib `LippoDialog`, `LippoAlertDialog`, dan `notify()` (`LippoToast`).
3. **Brand UI wajib `ParadisaLand`** (jangan tampilkan teks `LippoLand` ke user).
4. **Dukung Light & Dark Mode** lewat CSS variables (`var(--color-*)`), jangan hardcode `#fff`/`#000`.
5. **Gunakan `npm.cmd` dan `npx.cmd`** di PowerShell Windows, jangan pernah commit `.env.local`, dan jangan hapus/ubah transaksi produksi pengguna di MongoDB saat testing.
