# Panduan Design System & UI — ParadisaLand

Aplikasi **ParadisaLand** mengadopsi penuh fondasi design system (token warna, tipografi Inter, komponen MUI v5 ter-override, Light/Dark Mode, shell Header + Sidebar) dengan identitas brand **ParadisaLand**.

---

## 1. Aturan Identitas & Branding

- **Nama Brand Terlihat:** Selalu **ParadisaLand** (Logo SVG di `src/components/ui-component/Logo.tsx`, favicon di `src/app/icon.svg`, metadata `<title>` di `src/app/layout.tsx`, Breadcrumb root di `src/components/ui-component/extended/Breadcrumbs.tsx`, dan judul laporan Excel di `src/app/api/export/route.js`).
- **Nama Internal Teknis:** File CSS (`src/styles/lippoland-*.css`), override tema (`src/themes/lippolandOverrides.tsx`), dan nama komponen internal (`LippoDialog`, `LippoAlertDialog`, `LippoAlert`, `LippoToast`, `LippoLinearProgress`) dipertahankan apa adanya agar konsisten dengan token CSS `--lippo-*` dan tidak memutus impor. **Jangan pernah menampilkan kata "LippoLand" di teks UI yang dilihat pengguna.**

---

## 2. Token Warna & Light / Dark Mode

Mode tema aktif dikendalikan oleh `ConfigContext` (`useConfig()`) melalui atribut `<html data-theme="light">` atau `<html data-theme="dark">`. Urutan impor 5 file CSS di `src/app/layout.tsx` **tidak boleh diubah**:

1. `styles/lippoland-tokens.css` (token primitif & semantik Light)
2. `styles/lippoland-dark.css` (pemetaan ulang seluruh token pada `:root[data-theme='dark']`)
3. `styles/lippoland-typography-overrides.css`
4. `styles/lippoland-scrollbar.css`
5. `styles/lippoland-skeleton.css`

### Token Semantik yang Wajib Dipakai
Selalu pakai CSS variables berikut (jangan hardcode hex terang/gelap di `sx`):

| Kebutuhan UI | Token CSS | Light | Dark |
|---|---|---|---|
| Permukaan kartu / header / dialog | `var(--color-background-primary)` | `#FFFFFF` | `#1A1918` |
| Permukaan sekunder / blok inset | `var(--color-black-200)` / `var(--color-black-300)` | `#F9FAFB` / `#F1F5F9` | `#221E1D` / `#272423` |
| Garis batas / divider | `var(--color-black-400)` | `#E6E9EC` | `#525252` |
| Teks utama | `var(--color-text-primary)` | `#020617` | `#F1F1F1` |
| Teks sekunder / keterangan | `var(--color-text-secondary)` | `#6C7583` | `#C4C4C4` |
| Warna utama brand (Mahogany) | `var(--color-mahogany-700)` | `#602626` | `#B96464` |
| Permukaan tombol solid Mahogany | `var(--lippo-solid-mahogany, var(--color-mahogany-700))` | `#602626` | `#9B4646` |
| Teks pemasukan / sukses | `var(--color-status-success-text)` | `#166534` | `#3FC77C` |
| Teks pengeluaran / error | `var(--color-status-error-text)` | `#B91C1C` | `#EC7765` |
| Teks info (Role Suami) | `var(--color-status-info-text)` | `#1D4ED8` | `#62A7FB` |
| Teks peringatan (Role Anak) | `var(--color-status-warning-text)` | `#854D0E` | `#F3C043` |
| Kartu Hero KPI (Ocean / Forest / Mahogany / Brass) | `var(--lippo-stat-ocean, var(--color-additional-ocean-solid))`, `var(--lippo-stat-forest, ...)`, `var(--lippo-stat-mahogany, ...)`, `var(--lippo-status-additional-bg, var(--color-brass-700))` | Warna solid cerah | Permukaan gelap harmonis |

### Aturan Khusus Grafik (ApexCharts)
- Komponen `Chart` dari `react-apexcharts` **wajib di-import secara dinamis**: `const Chart = dynamic(() => import('react-apexcharts'), { ssr: false });`.
- ApexCharts tidak membaca `var(--...)` langsung di atribut SVG tertentu, jadi gunakan helper `useThemeChartTokens(mode)` (seperti di `src/app/(dashboard)/analitik/page.tsx`) yang bergantung pada `mode` dari `useConfig()`, sertakan `theme: { mode: mode === ThemeMode.DARK ? 'dark' : 'light' }`, `chart: { background: 'transparent' }`, dan pasang `key` berbasis `mode` agar grafik re-render mulus saat pengguna beralih tema.

---

## 3. Komponen Baku yang Siap Dipakai

Gunakan komponen berikut sebelum membuat komponen MUI mentah dari nol:

| Komponen | Lokasi Impor | Kegunaan |
|---|---|---|
| `PageHeader` | `ui-component/extended/PageHeader` | Header judul tiap halaman + deskripsi + badge `status` atau 1–2 tombol `actions` di kanan |
| `FormStack`, `FormSection`, `FormRow`, `FormActions` | `ui-component/extended/FormLayout` | Tumpukan kartu putih (`FormSection` radius `10px`, elevation-4), grid field (`cols={1\|2\|3\|4}`), dan bar aksi rata kanan |
| `Field` | `ui-component/extended/Field` | Input / Select / Textarea dengan label statis di atas, `size="small" \| "large"`, `prefix="Rp"`, `startIcon`, `options` |
| `StatusPill` | `ui-component/extended/StatusPill` | Pill status (`neutral`, `info`, `waiting`, `error`, `success`, `additional`) — dipakai untuk badge Role, status budget, dan progres tabungan |
| `LippoDialog` | `ui-component/extended/LippoDialog` | Modal form/konten standar (desktop 600px, mobile bottom sheet), sudah mendukung tombol `✕`, state `dirty` (konfirmasi buang perubahan saat klik backdrop), dan penguncian saat `loading` |
| `LippoAlertDialog` | `ui-component/extended/LippoAlertDialog` | Dialog konfirmasi keputusan (`severity="error" \| "warning" \| "info" \| "success"`). Untuk hapus data wajib `severity="error"` dan `destructive` (fokus awal ke tombol `Batal`) |
| `LippoAlert` | `ui-component/extended/LippoAlert` | Banner peringatan/error inline di dalam halaman |
| `LippoLinearProgress` | `ui-component/extended/LippoProgress` | Progress bar warna Mahogany konsisten (untuk budget & target tabungan; pesan error muncul sebagai teks Coral di bawah bar) |
| `EmptyState` | `ui-component/extended/EmptyState` | Keadaan kosong terstandar (pakai prop `illustration`, `title`, `description`, `headingLevel="h3"`) |
| `notify(...)` | `useTracker()` (`contexts/TrackerContext`) | Membuka global `LippoToast` (kanan atas, auto-dismiss 5 detik) |

### Hierarki Tombol (Button)
- **Tombol Utama (Primary CTA):** `<Button variant="contained" color="secondary">` (Mahogany solid). **Maksimal 1 tombol solid per area keputusan / form / header.**
- **Tombol Sekunder / Pendukung:** `<Button variant="outlined" color="secondary">` atau `color="inherit"`.
- **Tombol Destruktif (Hapus):** `color="error"` (hanya di aksi hapus / konfirmasi `LippoAlertDialog`).

### Catatan Penting Komponen & Mobile (`375×812`)
- **`LippoDialog`:** gunakan prop `description` (bukan `subtitle`) untuk sub-judul dialog.
- **`LippoAlertDialog`:** selalu kirim `onCancel` selain `onClose` agar tombol `Batal` menutup dialog.
- **MUI `<Chip clickable>` dengan warna latar kustom:** sertakan `'&:focus, &.Mui-focusVisible': { bgcolor: ... }` agar tidak berkedip putih saat fokus.
- **Mobile `0 px` horizontal overflow:** berikan `minWidth: 0` pada grid/flex children, bungkus setiap `<Chart>` dengan `<Box sx={{ width: '100%', minWidth: 0, overflow: 'hidden' }}>`, dan jaga label tab `LippoTabs` tetap ringkas agar muat sejajar di lebar `375px`.

---

## 4. Cara Menambah Fitur / Halaman Baru dengan Benar

1. **Menambah Halaman Sidebar Baru:**
   - Buat file halaman di `src/app/(dashboard)/<slug>/page.tsx` (otomatis terbungkus `MainLayout` + `Breadcrumbs`).
   - Daftarkan item navigasi level-1 di `src/menu-items/paradisa.tsx` menggunakan ikon dari `@phosphor-icons/react` (jangan tambahkan judul grup).
   - Gunakan `PageHeader` di bagian paling atas dan `FormStack` + `FormSection` untuk isi halaman.
2. **Menambah Modal Baru:**
   - Tempatkan di `src/components/paradisa/<NamaModal>.tsx`.
   - Bungkus dengan `LippoDialog` (form/input) atau `LippoAlertDialog` (konfirmasi).
   - Setelah mutasi API berhasil, panggil `await fetchDashboard({}, true)` dan `notify('Pesan...', 'success')` dari `useTracker()`.
3. **Menambah Pengaturan Global Baru:**
   - Simpan di koleksi MongoDB `settings` (`key: 'app_settings'`) lewat `src/app/api/settings/route.js` agar tersinkron ke seluruh anggota keluarga.
   - Ekspos state & fungsi simpan lewat `src/contexts/TrackerContext.tsx`.
