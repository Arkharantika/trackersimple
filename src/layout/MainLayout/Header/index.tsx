'use client';

import {
  CaretLeft as IconCaretLeft,
  CaretRight as IconCaretRight,
  Gear as IconGear,
  List as IconList,
  ShieldCheck as IconShield,
  SidebarSimple as IconSidebarSimple
} from '@phosphor-icons/react';
import { useTheme } from '@mui/material/styles';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';

// project imports
import LogoSection from '../LogoSection';
import ProfileSection from './ProfileSection';
import StatusPill from 'ui-component/extended/StatusPill';
import { handlerDrawerOpen, useGetMenuMaster } from 'api/menu';
import { useTracker } from 'contexts/TrackerContext';
import { getCurrentCycleMonth, getMonthShortLabel, shiftMonth } from 'lib/constants';
import { ThemeMode } from 'types/config';
import { layoutShell } from 'store/constant';

// ==============================|| MAIN NAVBAR / HEADER - PARADISALAND ||============================== //

const Header = () => {
  const theme = useTheme();
  const downMD = useMediaQuery(`(max-width:${layoutShell.tabletBreakpoint - 0.05}px)`);
  const isPhone = useMediaQuery('(max-width:599.95px)');
  const showRoleBadge = useMediaQuery('(min-width:1100px)');

  const { menuMaster } = useGetMenuMaster();
  const drawerOpen = menuMaster.isDashboardDrawerOpened;

  const { currentUser, month, cycleStartDay, changeMonth, setShowSettingsModal } = useTracker();
  const currentCycleMonth = getCurrentCycleMonth(cycleStartDay);

  return (
    <>
      {/* Logo & Sidebar Collapse Toggle */}
      <Box sx={{ width: 'auto', display: 'flex', alignItems: 'center', gap: { xs: 0.75, sm: 1.25 }, flexShrink: 0 }}>
        {!downMD && (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: 248 }}>
            <LogoSection />
            <Avatar
              component="button"
              type="button"
              variant="rounded"
              aria-label={drawerOpen ? 'Tutup navigasi utama' : 'Buka navigasi utama'}
              aria-expanded={drawerOpen}
              onClick={() => handlerDrawerOpen(!drawerOpen)}
              sx={{
                width: 28,
                height: 28,
                p: 0,
                border: 0,
                borderRadius: 'calc(var(--radius-sm) / 2)',
                bgcolor: 'transparent',
                color: 'var(--color-text-primary)',
                cursor: 'pointer',
                '&:hover': { bgcolor: 'var(--color-mahogany-300)', color: 'var(--color-mahogany-700)' },
                '&:focus-visible': { outline: '2px solid var(--color-mahogany-700)', outlineOffset: 2 }
              }}
            >
              <IconSidebarSimple size={20} aria-hidden />
            </Avatar>
          </Box>
        )}

        {downMD && (
          <IconButton
            aria-label={drawerOpen ? 'Tutup navigasi utama' : 'Buka navigasi utama'}
            aria-expanded={drawerOpen}
            aria-controls={drawerOpen ? 'primary-navigation-drawer' : undefined}
            onClick={() => handlerDrawerOpen(!drawerOpen)}
            sx={{
              width: 38,
              height: 38,
              borderRadius: 'var(--radius-sm)',
              overflow: 'hidden',
              transition: 'all .2s ease-in-out',
              bgcolor: theme.palette.mode === ThemeMode.DARK ? 'dark.main' : 'secondary.light',
              color: theme.palette.mode === ThemeMode.DARK ? 'secondary.main' : 'secondary.dark',
              '&:hover': {
                bgcolor: theme.palette.mode === ThemeMode.DARK ? 'secondary.main' : 'secondary.dark',
                color: 'secondary.light'
              }
            }}
            color="inherit"
          >
            <IconList aria-hidden size={20} />
          </IconButton>
        )}

        {/* Di HP (<600px) tampilkan monogram P ringkas agar Month Picker & Profil punya ruang lega; di tablet tampilkan wordmark lengkap */}
        {downMD && (
          isPhone ? (
            <Box
              aria-label="ParadisaLand"
              sx={{
                width: 30,
                height: 30,
                borderRadius: '7px',
                bgcolor: 'var(--color-mahogany-700)',
                color: '#FFFFFF',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 700,
                fontSize: '0.875rem',
                flexShrink: 0
              }}
            >
              P
            </Box>
          ) : (
            <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 0, maxWidth: 132 }}>
              <LogoSection />
            </Box>
          )
        )}
      </Box>

      <Box sx={{ flexGrow: 1, minWidth: 4 }} />

      {/* Konteks Kerja: Role Aktif + Pemilih Bulan + Pengaturan Awal Bulan */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1.25 }, mr: { xs: 0.25, sm: 1 }, minWidth: 0 }}>
        {showRoleBadge && currentUser && (
          <StatusPill
            label={
              currentUser.isAdmin
                ? currentUser.role.toLowerCase() === 'admin'
                  ? 'Admin'
                  : `${currentUser.role} • Admin`
                : `Role: ${currentUser.role}`
            }
            type={currentUser.statusType || (currentUser.isAdmin ? 'additional' : 'info')}
            icon={currentUser.isAdmin ? <IconShield size={13} /> : undefined}
          />
        )}

        {/* Month Switcher — super ringkas di HP, input month native di tablet/desktop */}
        <Box
          aria-label="Pilih bulan siklus"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            height: 36,
            px: '2px',
            borderRadius: '8px',
            border: '1px solid var(--color-black-400)',
            bgcolor: 'var(--lippo-field-bg, var(--color-background-primary))',
            flexShrink: 0
          }}
        >
          <IconButton
            size="small"
            aria-label="Bulan sebelumnya"
            onClick={() => changeMonth(shiftMonth(month, -1))}
            sx={{ width: 28, height: 28, color: 'var(--color-text-secondary)' }}
          >
            <IconCaretLeft size={14} />
          </IconButton>

          {isPhone ? (
            <Box sx={{ position: 'relative', px: 0.75, minWidth: 68, textAlign: 'center' }}>
              <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-primary)', whiteSpace: 'nowrap' }}>
                {getMonthShortLabel(month)}
              </Typography>
              <Box
                component="input"
                type="month"
                value={month}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => changeMonth(e.target.value)}
                aria-label="Pilih bulan"
                sx={{
                  position: 'absolute',
                  inset: 0,
                  opacity: 0,
                  width: '100%',
                  height: '100%',
                  cursor: 'pointer'
                }}
              />
            </Box>
          ) : (
            <Box
              component="input"
              type="month"
              value={month}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => changeMonth(e.target.value)}
              aria-label="Pilih bulan"
              sx={{
                border: 0,
                outline: 'none',
                bgcolor: 'transparent',
                color: 'var(--color-text-primary)',
                fontSize: '0.8125rem',
                fontWeight: 600,
                width: 136,
                px: '2px',
                cursor: 'pointer'
              }}
            />
          )}

          <IconButton
            size="small"
            aria-label="Bulan berikutnya"
            onClick={() => changeMonth(shiftMonth(month, 1))}
            sx={{ width: 28, height: 28, color: 'var(--color-text-secondary)' }}
          >
            <IconCaretRight size={14} />
          </IconButton>
        </Box>

        {!downMD && month !== currentCycleMonth && (
          <Button
            size="small"
            variant="outlined"
            color="secondary"
            onClick={() => changeMonth(currentCycleMonth)}
            sx={{ minHeight: 36, whiteSpace: 'nowrap' }}
          >
            Bulan Ini
          </Button>
        )}

        {/* Pengaturan Awal Bulan: tampil di tablet/desktop; di HP sudah tersedia di menu Profil agar bar tidak penuh */}
        {!isPhone && (
          <Tooltip title={`Tanggal awal bulan saat ini: Tgl ${cycleStartDay}. Klik untuk mengubah.`}>
            {downMD ? (
              <IconButton
                aria-label={`Pengaturan Awal Bulan (Tgl ${cycleStartDay})`}
                onClick={() => setShowSettingsModal(true)}
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: '8px',
                  border: '1px solid var(--color-black-400)',
                  bgcolor: cycleStartDay > 1 ? 'var(--color-mahogany-200)' : 'var(--color-background-primary)',
                  color: cycleStartDay > 1 ? 'var(--color-mahogany-700)' : 'var(--color-text-primary)'
                }}
              >
                <IconGear size={16} />
              </IconButton>
            ) : (
              <Button
                size="small"
                variant="outlined"
                color={cycleStartDay > 1 ? 'secondary' : 'inherit'}
                startIcon={<IconGear size={15} />}
                onClick={() => setShowSettingsModal(true)}
                sx={{
                  minHeight: 36,
                  whiteSpace: 'nowrap',
                  ...(cycleStartDay > 1 && { bgcolor: 'var(--color-mahogany-200)' })
                }}
              >
                Awal Tgl {cycleStartDay}
              </Button>
            )}
          </Tooltip>
        )}
      </Box>

      {/* Profile / AccountPanel (Info User + Theme Switcher Light/Dark + Pengaturan Awal Bulan + Keluar) */}
      <ProfileSection compact={downMD} />
    </>
  );
};

export default Header;
