// material-ui
import { styled, Theme, CSSObject } from '@mui/material/styles';
import Drawer from '@mui/material/Drawer';

// project import
import { drawerWidth, drawerWidthCollapsed, layoutShell } from 'store/constant';
import { SIDEBAR_VARIANT } from 'config';


// Figma Side Bar (1966:99298): sidebar mulai di bawah header (logo + tombol collapse ada di header)
const belowHeader: CSSObject = { top: layoutShell.headerDesktop, height: `calc(100% - ${layoutShell.headerDesktop}px)` };

const openedMixin = (theme: Theme): CSSObject => ({
  width: drawerWidth,
  borderRight: SIDEBAR_VARIANT === 'brand' ? '1px solid var(--color-mahogany-500)' : '1px solid var(--lippo-header-border, var(--color-border-primary))',
  zIndex: 990,
  // token mengikuti mode lewat <html data-theme> (lippoland-dark.css)
  background: SIDEBAR_VARIANT === 'brand' ? 'var(--color-mahogany-700)' : 'var(--lippo-header-bg, var(--color-background-primary))',
  overflowX: 'hidden',
  boxShadow: '0 2px 24px rgba(96, 38, 38, 0.04)', // v2.0 Side Menu 2285:31816
  transition: theme.transitions.create('width', {
    easing: theme.transitions.easing.easeInOut, // Layout Specs - Collapsed Sidebar: transition width 200ms ease-in-out
    duration: 200
  })
});

const closedMixin = (theme: Theme): CSSObject => ({
  borderRight: SIDEBAR_VARIANT === 'brand' ? '1px solid var(--color-mahogany-500)' : '1px solid var(--lippo-header-border, var(--color-border-primary))',
  zIndex: 990,
  // token mengikuti mode lewat <html data-theme> (lippoland-dark.css)
  background: SIDEBAR_VARIANT === 'brand' ? 'var(--color-mahogany-700)' : 'var(--lippo-header-bg, var(--color-background-primary))',
  overflowX: 'hidden',
  boxShadow: '0 2px 24px rgba(96, 38, 38, 0.04)',
  width: drawerWidthCollapsed,
  transition: theme.transitions.create('width', {
    easing: theme.transitions.easing.easeInOut,
    duration: 200
  })
});

// ==============================|| DRAWER - MINI STYLED ||============================== //

const MiniDrawerStyled = styled(Drawer, { shouldForwardProp: (prop) => prop !== 'open' })(({ theme, open }) => ({
  width: drawerWidth,
  borderRight: '0px',
  flexShrink: 0,
  whiteSpace: 'nowrap',
  boxSizing: 'border-box',
  ...(open && {
    ...openedMixin(theme),
    '& .MuiDrawer-paper': { ...openedMixin(theme), ...belowHeader }
  }),
  ...(!open && {
    ...closedMixin(theme),
    '& .MuiDrawer-paper': { ...closedMixin(theme), ...belowHeader }
  })
}));

export default MiniDrawerStyled;
