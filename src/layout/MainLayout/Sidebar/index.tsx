'use client';

import { SidebarSimple as IconSidebarSimple } from '@phosphor-icons/react';
import { memo, useMemo } from 'react';
import { useRouter } from 'next/navigation';

// material-ui
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import Stack from '@mui/material/Stack';
import useMediaQuery from '@mui/material/useMediaQuery';

// third-party
import PerfectScrollbar from 'react-perfect-scrollbar';

// project imports
import MenuList from '../MenuList';
import LogoSection from '../LogoSection';
import MiniDrawerStyled from './MiniDrawerStyled';
import NoticeCard from './NoticeCard';

import useConfig from 'hooks/useConfig';
import { drawerWidth, layoutShell } from 'store/constant';
import { SIDEBAR_NOTICE, SIDEBAR_NOTICE_CONTENT, SIDEBAR_VARIANT } from 'config';
import { handlerDrawerOpen, useGetMenuMaster } from 'api/menu';
import { MenuOrientation } from 'types/config';

// ==============================|| SIDEBAR DRAWER - PARADISALAND ||============================== //

const Sidebar = () => {
  const router = useRouter();
  const downMD = useMediaQuery(`(max-width:${layoutShell.tabletBreakpoint - 0.05}px)`);

  const { menuMaster } = useGetMenuMaster();
  const drawerOpen = menuMaster.isDashboardDrawerOpened;

  const { menuOrientation, miniDrawer } = useConfig();

  const logo = useMemo(
    () => (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: drawerOpen || downMD ? 'space-between' : 'center',
          gap: 2,
          px: 2,
          height: layoutShell.sidebarLogo,
          flexShrink: 0
        }}
      >
        {(drawerOpen || downMD) && <LogoSection inverse={SIDEBAR_VARIANT === 'brand'} />}
        {!downMD && (
          <Avatar
            variant="rounded"
            onClick={() => handlerDrawerOpen(!drawerOpen)}
            sx={{
              width: 28,
              height: 28,
              borderRadius: 'calc(var(--radius-sm) / 2)',
              bgcolor: 'transparent',
              color: SIDEBAR_VARIANT === 'brand' ? 'var(--color-mahogany-300)' : 'var(--color-text-primary)',
              cursor: 'pointer',
              '&:hover':
                SIDEBAR_VARIANT === 'brand'
                  ? { bgcolor: 'rgb(245 235 235 / 10%)' }
                  : { bgcolor: 'var(--color-mahogany-300)', color: 'var(--color-mahogany-700)' }
            }}
          >
            <IconSidebarSimple size={20} />
          </Avatar>
        )}
      </Box>
    ),
    [downMD, drawerOpen]
  );

  const drawer = useMemo(() => {
    const isVerticalOpen = menuOrientation === MenuOrientation.VERTICAL && drawerOpen;
    const isVerticalCollapsed = menuOrientation === MenuOrientation.VERTICAL && !drawerOpen && !downMD;
    const drawerContent = (
      <Stack sx={{ pb: 2, mt: 'auto' }}>
        {SIDEBAR_NOTICE && SIDEBAR_NOTICE_CONTENT && (isVerticalOpen || isVerticalCollapsed) ? (
          <NoticeCard
            collapsed={!drawerOpen}
            title={SIDEBAR_NOTICE_CONTENT.title}
            message={SIDEBAR_NOTICE_CONTENT.message}
            buttonLabel={SIDEBAR_NOTICE_CONTENT.buttonLabel}
            onClick={SIDEBAR_NOTICE_CONTENT.href ? () => router.push(SIDEBAR_NOTICE_CONTENT?.href ?? '/') : undefined}
          />
        ) : null}
      </Stack>
    );

    const drawerSX = { paddingLeft: '16px', paddingRight: '16px', marginTop: '0px' };

    return (
      <>
        {downMD ? (
          <Box sx={drawerSX}>
            <MenuList />
            {isVerticalOpen && drawerContent}
          </Box>
        ) : (
          <PerfectScrollbar style={{ height: `calc(100vh - ${layoutShell.headerDesktop}px)`, ...drawerSX }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: `calc(100vh - ${layoutShell.headerDesktop}px)` }}>
              <MenuList />
              {(isVerticalOpen || isVerticalCollapsed) && drawerContent}
            </Box>
          </PerfectScrollbar>
        )}
      </>
    );
  }, [downMD, drawerOpen, menuOrientation, router]);

  return (
    <Box
      component="nav"
      sx={{
        flexShrink: 0,
        width: 'auto',
        [`@media (min-width:${layoutShell.tabletBreakpoint}px)`]: { width: drawerWidth }
      }}
      aria-label="Navigasi Utama"
    >
      {downMD || (miniDrawer && drawerOpen) ? (
        <Drawer
          id="primary-navigation-drawer"
          variant={downMD ? 'temporary' : 'persistent'}
          anchor="left"
          open={drawerOpen}
          onClose={() => handlerDrawerOpen(!drawerOpen)}
          sx={{
            '& .MuiDrawer-paper': {
              mt: downMD ? 0 : `${layoutShell.headerDesktop}px`,
              ...(!downMD && { height: `calc(100% - ${layoutShell.headerDesktop}px)` }),
              zIndex: 990,
              width: drawerWidth,
              bgcolor: SIDEBAR_VARIANT === 'brand' ? 'var(--color-mahogany-700)' : 'var(--lippo-header-bg, var(--color-background-primary))',
              color: 'text.primary',
              borderRight:
                SIDEBAR_VARIANT === 'brand'
                  ? '1px solid var(--color-mahogany-500)'
                  : '1px solid var(--lippo-header-border, var(--color-border-primary))'
            }
          }}
          ModalProps={{ keepMounted: true }}
          color="inherit"
        >
          {downMD && logo}
          {drawer}
        </Drawer>
      ) : (
        <MiniDrawerStyled variant="permanent" open={drawerOpen}>
          {drawer}
        </MiniDrawerStyled>
      )}
    </Box>
  );
};

export default memo(Sidebar);
