'use client';

import { CaretDown as IconCaretDown } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';

// material-ui
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import ClickAwayListener from '@mui/material/ClickAwayListener';
import Popper from '@mui/material/Popper';
import Typography from '@mui/material/Typography';

// project imports
import Transitions from 'ui-component/extended/Transitions';
import AccountPanel from 'ui-component/extended/AccountPanel';
import { ACCOUNT_PANEL } from 'config';
import { useTracker } from 'contexts/TrackerContext';
import { ROLES, RoleId } from 'lib/constants';

// ==============================|| PROFILE MENU - PARADISALAND ||============================== //
// Menampilkan anggota keluarga aktif (Suami / Istri / Anak), switch Light/Dark Mode, serta Pengaturan Awal Bulan.

const ROLE_INITIALS: Record<RoleId, string> = {
  Suami: 'SU',
  Istri: 'IS',
  Anak: 'AN'
};

const ProfileSection = ({ compact = false }: { compact?: boolean }) => {
  const { activeRole, selectActiveRole, setShowSettingsModal, cycleStartDay } = useTracker();
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<any>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const handleClose = (event: React.MouseEvent<HTMLDivElement> | MouseEvent | TouchEvent) => {
    if (anchorRef.current && anchorRef.current.contains(event.target)) return;
    setOpen(false);
  };

  const handleToggle = () => {
    setOpen((prevOpen) => !prevOpen);
  };

  const prevOpen = useRef(open);
  useEffect(() => {
    if (prevOpen.current === true && open === false) {
      anchorRef.current?.focus();
    }
    prevOpen.current = open;
  }, [open]);

  return (
    <>
      <Chip
        sx={{
          width: compact ? 44 : 'auto',
          height: compact ? 44 : 52,
          alignItems: 'center',
          borderRadius: 'var(--radius-sm)',
          transition: 'all .2s ease-in-out',
          border: 'none',
          bgcolor: 'transparent',
          color: 'var(--color-text-primary)',
          pl: compact ? 1 : '8px',
          pr: compact ? 1 : '12px',
          gap: compact ? 0 : '12px',
          '&[aria-controls="menu-list-grow"], &:hover': {
            bgcolor: compact ? 'transparent !important' : 'var(--color-mahogany-300) !important',
            color: 'var(--color-mahogany-700)',
            '& svg': { stroke: 'currentColor' }
          },
          '& .MuiChip-icon': { m: 0 },
          '& .MuiChip-label': {
            p: 0,
            display: compact ? 'none' : 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '0.875rem',
            lineHeight: '20px'
          }
        }}
        icon={
          <Box component="span" sx={{ position: 'relative', display: 'inline-flex' }}>
            <Avatar
              sx={{
                width: compact ? 32 : 28,
                height: compact ? 32 : 28,
                fontSize: '0.75rem',
                fontWeight: 600,
                bgcolor: compact ? 'var(--color-mahogany-600)' : 'var(--lippo-avatar-bg, var(--color-mahogany-600))',
                color: compact ? 'var(--color-primary-white)' : 'var(--lippo-avatar-text, var(--color-mahogany-300))',
                cursor: 'pointer'
              }}
              alt={activeRole}
            >
              {ROLE_INITIALS[activeRole]}
            </Avatar>
          </Box>
        }
        label={
          <>
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' }, fontWeight: 500 }}>
              {activeRole}
            </Box>
            <IconCaretDown size="16px" color="var(--lippo-account-caret, var(--color-mahogany-700))" />
          </>
        }
        variant="outlined"
        ref={anchorRef}
        aria-label="Buka panel akun dan tema"
        aria-expanded={open}
        aria-controls={open ? 'menu-list-grow' : undefined}
        aria-haspopup="true"
        onClick={handleToggle}
        color="primary"
      />
      <Popper
        placement="bottom-end"
        open={open}
        anchorEl={anchorRef.current}
        role={undefined}
        transition
        disablePortal
        sx={{ zIndex: 1040 }}
        modifiers={[{ name: 'offset', options: { offset: [0, 12] } }]}
      >
        {({ TransitionProps }) => (
          <ClickAwayListener onClickAway={handleClose}>
            <Transitions in={open} {...TransitionProps}>
              <Box>
                {open && (
                  <AccountPanel
                    name={`Anggota: ${activeRole}`}
                    role={`ParadisaLand • Awal Tgl ${cycleStartDay}`}
                    showStatus={ACCOUNT_PANEL.status}
                    showProfile={ACCOUNT_PANEL.profile}
                    showSettings={ACCOUNT_PANEL.settings}
                    showHelp={ACCOUNT_PANEL.help}
                    showExplain={ACCOUNT_PANEL.explain}
                    onSettings={() => {
                      setOpen(false);
                      setShowSettingsModal(true);
                    }}
                    extraContent={
                      <Box>
                        <Typography sx={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--color-text-secondary)', mb: 1 }}>
                          Isi Transaksi Sebagai
                        </Typography>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                          {ROLES.map((r) => {
                            const selected = activeRole === r.id;
                            return (
                              <Box
                                key={r.id}
                                component="button"
                                type="button"
                                onClick={() => selectActiveRole(r.id)}
                                sx={{
                                  height: 32,
                                  borderRadius: '6px',
                                  fontSize: '0.75rem',
                                  fontWeight: selected ? 600 : 500,
                                  cursor: 'pointer',
                                  border: `1px solid ${selected ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                                  bgcolor: selected ? 'var(--lippo-solid-mahogany, var(--color-mahogany-700))' : 'transparent',
                                  color: selected ? 'var(--color-primary-white)' : 'var(--color-text-primary)',
                                  transition: 'all .15s ease'
                                }}
                              >
                                {r.label}
                              </Box>
                            );
                          })}
                        </Box>
                      </Box>
                    }
                  />
                )}
              </Box>
            </Transitions>
          </ClickAwayListener>
        )}
      </Popper>
    </>
  );
};

export default ProfileSection;
