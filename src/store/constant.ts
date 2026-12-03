// theme constant
export const gridSpacing = 3;
export const drawerWidth = 280;
export const drawerWidthCollapsed = 84; // Figma Layout Specs + Sample › Side Bar 1966:99298 (2026-10-22): expanded 280, collapsed 84 = padding 16 + item 52 + 16 (sebelumnya 96 dari Side Menu 1475:*)
export const appDrawerWidth = 320;

// LippoLand shell dimensions [FIGMA]. Centralized so Header, Sidebar, and content never drift apart.
export const layoutShell = {
  tabletBreakpoint: 1024,
  desktopBreakpoint: 1280,
  headerDesktop: 84,
  headerMobile: 64,
  topNavHeader: 100,
  topNavBand: 175,
  contentDesktop: 24,
  contentDesktopTop: 20, // Figma Layout: breadcrumb y=104 (header 84 + 20), konten y=146 (breadcrumb 22 + 20)
  contentTablet: 24, // Layout & Grid v2.0 (3218:41293): Tablet 768–1023 margin 24
  mobileBreakpoint: 768, // Layout & Grid v2.0: Mobile < 768 margin 16
  contentMobile: 16,
  sidebarLogo: 78
} as const;
