import { SIDEBAR_VARIANT } from 'config';

// Gaya menu sidebar sesuai Figma (Side Navigation > Side Menu, 16 varian State × Theme × Function; diaudit langsung 2026-10-19).
// Expand : item tinggi 36, padding 8, gap 8, radius 4, ikon 16, teks 14. Gap antaritem 4.
// Collapse (2026-10-22, Sample › Side Bar 1966:99298): item 52×36 (padding 8, ikon 16 + caret 12 untuk induk), gap 4, sidebar 84 (padding 16);
// label muncul sebagai Micro-Tooltip (LippoMicroTooltip) saat hover/fokus.
// Light  : default #020617 · hover bg Mahogany/200 (teks tetap #020617 Regular) · pressed bg Mahogany/400 (teks tetap) · aktif bg Mahogany/300 + teks #602626 Medium.
// v2.0 (Menu 1949:53430, guideline 2701:60226, dibaca 2026-11-24): Dark aktif teks/ikon Mahogany/100 #D9ABAB (--lippo-nav-active);
// drawer mobile/tablet (< 1024) item tinggi 44 (padding 12).
// Brand  : (sidebar Mahogany) default #D7C9C9 · hover putih 10% · aktif putih 20% · pressed putih 30%; teks hover/aktif/pressed putih Medium.
// Indent item per level [FIGMA Submenu 1949:53540]: level 1 = 0, level 2 = 24, level 3 = 45 (+21 per level berikutnya).
export const submenuIndent = (level: number) => (level <= 1 ? 0 : 24 + 21 * (level - 2));

// asParent: item induk dari menu aktif ([FIGMA] state "Active as parent": tanpa latar, teks+ikon Mahogany Medium).
export const menuItemSx = (level: number, drawerOpen: boolean, asParent = false) => {
  // Popper submenu pada sidebar collapsed (level > 1) tetap memakai gaya bawaan.
  if (!drawerOpen && level > 1) return {};
  const collapsed = !drawerOpen;
  const brand = SIDEBAR_VARIANT === 'brand';
  const idle = brand ? 'var(--color-mahogany-400)' : 'var(--color-text-primary)';
  const hoverBg = brand ? 'rgb(255 255 255 / 10%)' : 'var(--color-mahogany-200)';
  const hoverColor = brand ? 'var(--color-primary-white)' : undefined; // v2.0: hover/pressed tidak mengubah warna teks
  const pressedBg = brand ? 'rgb(255 255 255 / 30%)' : 'var(--color-mahogany-400)';
  const activeBg = brand ? 'rgb(255 255 255 / 20%)' : 'var(--color-mahogany-300)';
  const activeColor = brand ? 'var(--color-primary-white)' : 'var(--lippo-nav-active, var(--color-mahogany-700))';
  const indent = collapsed ? 0 : submenuIndent(level);
  return {
    minHeight: 36, // Figma: 36 di expand maupun collapse (A7: ikuti ukuran frame komponen)
    py: '8px',
    // v2.0 §01: drawer mobile/tablet (< 1024) item 44 px
    '@media (max-width: 1023.95px)': { minHeight: 44, py: '12px' },
    pr: '8px',
    // indent lewat margin (bukan padding) supaya latar hover/aktif mulai di sisi kanan konektor, seperti Figma
    ml: `${indent}px`,
    width: collapsed ? 52 : `calc(100% - ${indent}px)`,
    pl: '8px',
    gap: '8px',
    mb: '4px',
    justifyContent: collapsed ? 'center' : undefined,
    '& .MuiListItemText-root': { my: 0 }, // hilangkan margin 4px bawaan MUI agar tinggi tepat 36
    borderRadius: 'calc(var(--radius-sm) / 2)',
    color: idle,
    // fokus terlihat: ring 2px (guideline Side Navigation)
    '&.Mui-focusVisible': { outline: `2px solid ${activeColor}`, outlineOffset: -2 },
    // [FIGMA v2.0] Hover: hanya latar; sidebar Brand tetap teks putih Medium
    '&:hover': { bgcolor: hoverBg, ...(brand && { color: hoverColor, fontWeight: 500 }) },
    // [FIGMA v2.0] Pressed: latar Mahogany/400, teks tetap
    '&:active': { bgcolor: pressedBg, ...(brand && { color: hoverColor, fontWeight: 500 }) },
    '&.Mui-selected': {
      bgcolor: asParent ? 'transparent' : activeBg,
      color: activeColor,
      fontWeight: 500,
      '&:hover': { bgcolor: asParent ? hoverBg : activeBg, color: activeColor },
      '&:active': { bgcolor: pressedBg }
    }
  };
};

export const menuTextSx = { fontSize: '0.875rem', lineHeight: '20px', fontWeight: 'inherit' };
