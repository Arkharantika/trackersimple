// material-ui
import { styled, Theme } from '@mui/material/styles';

// project-import
import { drawerWidth, drawerWidthCollapsed, layoutShell } from 'store/constant';

// types
import { MenuOrientation } from 'types/config';

interface MainStyleProps {
  theme: Theme;
  open: boolean;
  menuOrientation: MenuOrientation;
  borderRadius: number;
}

// ==============================|| MAIN LAYOUT - STYLED ||============================== //

const MainContentStyled = styled('main', {
  shouldForwardProp: (prop) => prop !== 'open' && prop !== 'borderRadius' && prop !== 'menuOrientation'
})(({ theme, open, menuOrientation }: MainStyleProps) => ({
  backgroundColor: 'var(--color-background-secondary)', // light/dark lewat token (html[data-theme])
  minWidth: 0,
  maxWidth: '100%',
  boxSizing: 'border-box',
  width: '100%',
  minHeight: `calc(100vh - ${layoutShell.headerDesktop}px)`,
  flexGrow: 1,
  padding: `${layoutShell.contentDesktopTop}px ${layoutShell.contentDesktop}px ${layoutShell.contentDesktop}px`,
  marginTop: layoutShell.headerDesktop,
  marginRight: 0,
  borderRadius: 0,
  ...(!open && {
    transition: theme.transitions.create('margin', {
      easing: theme.transitions.easing.easeInOut,
      duration: 200
    }),
    [`@media (min-width:${layoutShell.tabletBreakpoint}px)`]: {
      marginLeft: menuOrientation === MenuOrientation.VERTICAL ? -(drawerWidth - drawerWidthCollapsed) : 0,
      width: `calc(100% - ${drawerWidth}px)`,
      marginTop: menuOrientation === MenuOrientation.HORIZONTAL ? 135 : layoutShell.headerDesktop
    }
  }),
  ...(open && {
    transition: theme.transitions.create('margin', {
      easing: theme.transitions.easing.easeInOut,
      duration: 200
    }),
    marginLeft: menuOrientation === MenuOrientation.HORIZONTAL ? 0 : 0,
    marginTop: menuOrientation === MenuOrientation.HORIZONTAL ? 135 : layoutShell.headerDesktop,
    width: `calc(100% - ${drawerWidth}px)`,
    [`@media (min-width:${layoutShell.tabletBreakpoint}px)`]: {
      marginTop: menuOrientation === MenuOrientation.HORIZONTAL ? 135 : layoutShell.headerDesktop
    }
  }),
  [`@media (max-width:${layoutShell.tabletBreakpoint - 0.05}px)`]: {
    marginLeft: 0,
    padding: layoutShell.contentTablet,
    marginTop: layoutShell.headerMobile,
    width: '100%'
  },
  [`@media (max-width:${layoutShell.mobileBreakpoint - 0.05}px)`]: {
    padding: layoutShell.contentMobile
  },
  [theme.breakpoints.down('sm')]: {
    marginLeft: 0,
    marginRight: 0
  }
}));

export default MainContentStyled;
