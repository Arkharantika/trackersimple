// third party
import localFont from 'next/font/local';

// types
import { ConfigProps, MenuOrientation, ThemeDirection, ThemeMode } from 'types/config';

export const BASE_PATH = '';

export const DASHBOARD_PATH = '/';

export const HORIZONTAL_MAX_ITEM = 6;

// ParadisaLand layout (berbasis LippoLand Design System)
export const SIDEBAR_VARIANT: 'light' | 'brand' = 'light';
export const HEADER_SEARCH = false;
export const HEADER_SEARCH_ICON = false;
export const HEADER_CONTEXT: 'none' | 'company' | 'entity' | 'chip' = 'none';
export const SIDEBAR_ACCOUNT = false;
export const SIDEBAR_NOTICE = false;

export const ACCOUNT_PANEL = {
  status: false,
  profile: false,
  settings: true,
  help: false,
  explain: false
};

export const SIDEBAR_NOTICE_CONTENT: {
  title: string;
  message: string;
  buttonLabel: string;
  href?: string;
} | null = null;

// Font aplikasi: Inter saja (Regular 400 / Medium 500 / Semibold 600) — lokal tanpa Google Fonts
export const inter = localFont({
  src: [
    { path: './assets/fonts/inter/inter-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './assets/fonts/inter/inter-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: './assets/fonts/inter/inter-latin-600-normal.woff2', weight: '600', style: 'normal' }
  ],
  display: 'swap',
  fallback: ['system-ui', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif']
});

const config: ConfigProps = {
  menuOrientation: MenuOrientation.VERTICAL,
  miniDrawer: false,
  fontFamily: inter.style.fontFamily,
  borderRadius: 8,
  outlinedFilled: true,
  mode: ThemeMode.LIGHT,
  presetColor: 'default',
  i18n: 'en',
  themeDirection: ThemeDirection.LTR,
  container: false
};

export default config;
