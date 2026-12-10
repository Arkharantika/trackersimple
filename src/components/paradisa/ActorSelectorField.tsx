'use client';

import React, { useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Field from 'ui-component/extended/Field';
import QuickMasterModal, { InlineCustomizeButton } from 'components/paradisa/QuickMasterModal';
import { useTracker } from 'contexts/TrackerContext';
import { AuthUser } from 'lib/constants';

export function parseActorValue(value: string): { asUserId: string; asRole: string } {
  const clean = String(value || '').trim();
  if (clean.startsWith('user:')) {
    return { asUserId: clean.slice(5), asRole: '' };
  }
  if (clean.startsWith('role:')) {
    return { asUserId: '', asRole: clean.slice(5) };
  }
  return { asUserId: '', asRole: clean };
}

export function buildActorValue(
  userId?: string,
  role?: string,
  currentUser?: AuthUser | null,
  users: AuthUser[] = []
): string {
  const uid = String(userId || '').trim();
  if (uid && users.some((u) => u.id === uid)) {
    return `user:${uid}`;
  }
  const cleanRole = String(role || '').trim();
  if (cleanRole) {
    const matched = users.filter(
      (u) => u.active !== false && u.role.toLowerCase() === cleanRole.toLowerCase()
    );
    if (matched.length === 1) {
      return `user:${matched[0].id}`;
    }
    return `role:${cleanRole}`;
  }
  if (currentUser?.id) return `user:${currentUser.id}`;
  return 'role:Anggota';
}

interface ActorSelectorFieldProps {
  label?: string;
  size?: 'small' | 'large';
  value: string;
  onChange: (nextVal: string) => void;
  allowAddRole?: boolean;
}

/**
 * Pemilih "Dicatat Sebagai / Atas Nama" khusus privilege Admin.
 * Untuk akun User biasa (non-Admin), komponen ini tidak ditampilkan sama sekali
 * karena pencatatan otomatis terkunci pada akun yang sedang login.
 */
export default function ActorSelectorField({
  label = 'Dicatat Sebagai (Privilege Admin)',
  size = 'small',
  value,
  onChange,
  allowAddRole = true
}: ActorSelectorFieldProps) {
  const { currentUser, users, rolePresets } = useTracker();
  const [quickRoleOpen, setQuickRoleOpen] = useState(false);

  const options = useMemo(() => {
    const list: { value: string; label: string }[] = [];
    const activeUsers = users.filter((u) => u.active !== false);
    const usedRoles = new Set<string>();

    // 1. Akun terdaftar aktif
    activeUsers.forEach((u) => {
      const sameRoleAsName = u.name.trim().toLowerCase() === u.role.trim().toLowerCase();
      list.push({
        value: `user:${u.id}`,
        label: sameRoleAsName ? `${u.name}${u.isAdmin ? ' (Admin)' : ''}` : `${u.name} (${u.role})`
      });
      usedRoles.add(u.role.trim().toLowerCase());
    });

    // 2. Role kustom / preset dari Master Data yang belum dimiliki akun aktif (mis. Bersama, Anak, dll.)
    rolePresets.forEach((rp) => {
      const lower = rp.name.trim().toLowerCase();
      if (!lower || usedRoles.has(lower)) return;
      usedRoles.add(lower);
      list.push({
        value: `role:${rp.name}`,
        label: `${rp.name} (Role)`
      });
    });

    // 3. Pastikan nilai terpilih saat ini selalu ada di options
    if (value && !list.some((o) => o.value === value)) {
      if (value.startsWith('user:')) {
        const u = users.find((x) => x.id === value.slice(5));
        list.unshift({
          value,
          label: u ? `${u.name} (${u.role})` : 'Akun Terpilih'
        });
      } else if (value.startsWith('role:')) {
        list.unshift({
          value,
          label: `${value.slice(5)} (Role)`
        });
      }
    }

    return list;
  }, [users, rolePresets, value]);

  if (!currentUser?.isAdmin) return null;

  return (
    <>
      <Box>
        {allowAddRole && (
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.25 }}>
            <Typography sx={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
              {label}
            </Typography>
            <InlineCustomizeButton label="Role Baru" onClick={() => setQuickRoleOpen(true)} />
          </Stack>
        )}
        <Field
          type="select"
          size={size}
          label={allowAddRole ? undefined : label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          options={options}
        />
      </Box>

      <QuickMasterModal
        mode={quickRoleOpen ? 'role_preset' : null}
        onClose={() => setQuickRoleOpen(false)}
        onCreated={({ name }) => onChange(`role:${name}`)}
      />
    </>
  );
}
