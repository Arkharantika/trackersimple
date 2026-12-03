'use client';

import { useEffect, useMemo, FC, ReactNode } from 'react';

// material-ui
import { useTheme } from '@mui/material/styles';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import LinearProgress from '@mui/material/LinearProgress';
import Toolbar from '@mui/material/Toolbar';
import useMediaQuery from '@mui/material/useMediaQuery';

// project imports
import Header from './Header';
import Sidebar from './Sidebar';
import MainContentStyled from './MainContentStyled';
import Loader from 'ui-component/Loader';
import Breadcrumbs from 'ui-component/extended/Breadcrumbs';
import LippoAlert from 'ui-component/extended/LippoAlert';
import useConfig from 'hooks/useConfig';
import { useTracker } from 'contexts/TrackerContext';
import { layoutShell } from 'store/constant';
import { handlerDrawerOpen, useGetMenuMaster } from 'api/menu';

interface Props {
  children: ReactNode;
}

// ==============================|| MAIN LAYOUT - PARADISALAND ||============================== //

const MainLayout: FC<Props> = ({ children }) => {
  const theme = useTheme();
  const downMD = useMediaQuery(`(max-width:${layoutShell.tabletBreakpoint - 0.05}px)`);
  const compactDesktop = useMediaQuery(
    `(min-width:${layoutShell.tabletBreakpoint}px) and (max-width:${layoutShell.desktopBreakpoint - 0.05}px)`
  );
  const { menuMaster, menuMasterLoading } = useGetMenuMaster();
  const drawerOpen = menuMaster?.isDashboardDrawerOpened;

  const { borderRadius, container, miniDrawer, menuOrientation } = useConfig();
  const { loading, dbError } = useTracker();

  useEffect(() => {
    handlerDrawerOpen(downMD || compactDesktop ? false : !miniDrawer);
  }, [compactDesktop, downMD, miniDrawer]);

  const menu = useMemo(() => <Sidebar />, []);

  if (menuMasterLoading) return <Loader />;

  return (
    <Box sx={{ display: 'flex', width: '100%', maxWidth: '100%', overflowX: 'clip' }}>
      {/* header */}
      <AppBar
        enableColorOnDark
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{
          bgcolor: 'var(--lippo-header-bg, var(--color-background-primary))',
          boxShadow: 'inset 0 -1px 0 var(--lippo-header-border, var(--color-border-primary))'
        }}
      >
        {loading && (
          <LinearProgress
            color="secondary"
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 2,
              zIndex: 1200,
              bgcolor: 'transparent',
              '& .MuiLinearProgress-bar': {
                bgcolor: 'var(--lippo-progress-fill, var(--color-mahogany-700))'
              }
            }}
          />
        )}
        <Toolbar
          sx={{
            minHeight: { xs: layoutShell.headerMobile, md: layoutShell.headerDesktop },
            py: { xs: 1, md: 2 },
            px: { xs: 1.5, sm: 2, md: 3 },
            gap: { xs: 0.75, sm: 1 }
          }}
        >
          <Header />
        </Toolbar>
      </AppBar>

      {/* menu / drawer */}
      {menu}

      {/* main content */}
      <MainContentStyled {...{ borderRadius, menuOrientation, open: drawerOpen!, theme }}>
        <Container
          maxWidth={container ? 'lg' : false}
          sx={{ px: { xs: 0, sm: container ? 2 : 0 }, maxWidth: '100%', minWidth: 0 }}
        >
          <Breadcrumbs />
          {dbError && (
            <Box sx={{ mb: 2 }}>
              <LippoAlert severity="error" title="Koneksi Database Bermasalah" description={dbError} />
            </Box>
          )}
          {children}
        </Container>
      </MainContentStyled>
    </Box>
  );
};

export default MainLayout;
