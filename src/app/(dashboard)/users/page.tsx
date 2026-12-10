'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  DiceFive as IconDice,
  Eye as IconEye,
  EyeSlash as IconEyeSlash,
  Key as IconKey,
  PencilSimple as IconPencil,
  Plus as IconPlus,
  ShieldCheck as IconShield,
  Trash as IconTrash,
  UsersThree as IconUsers
} from '@phosphor-icons/react';

import PageHeader from 'ui-component/extended/PageHeader';
import { FormRow, FormSection, FormStack } from 'ui-component/extended/FormLayout';
import Field from 'ui-component/extended/Field';
import StatusPill from 'ui-component/extended/StatusPill';
import LippoAlert from 'ui-component/extended/LippoAlert';
import LippoDialog from 'ui-component/extended/LippoDialog';
import LippoAlertDialog from 'ui-component/extended/LippoAlertDialog';
import EmptyState from 'ui-component/extended/EmptyState';
import QuickMasterModal, { InlineCustomizeButton } from 'components/paradisa/QuickMasterModal';

import { useTracker } from 'contexts/TrackerContext';
import {
  AuthUser,
  STATUS_STYLE_MAP,
  StatusPillType,
  getInitials
} from 'lib/constants';

const BADGE_OPTIONS: StatusPillType[] = ['info', 'error', 'waiting', 'success', 'additional', 'neutral'];

function generateRandomPin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export default function UsersPage() {
  const { currentUser, rolePresets, fetchDashboard, notify } = useTracker();
  const [quickRoleOpen, setQuickRoleOpen] = useState(false);

  const [userList, setUserList] = useState<AuthUser[]>([]);
  const [loadingList, setLoadingList] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>('');

  // Modal Tambah / Edit User
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingUser, setEditingUser] = useState<AuthUser | null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState('Suami');
  const [isAdmin, setIsAdmin] = useState(false);
  const [statusType, setStatusType] = useState<StatusPillType>('info');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(true);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Konfirmasi Hapus
  const [deletingUser, setDeletingUser] = useState<AuthUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = useCallback(async () => {
    if (!currentUser?.isAdmin) {
      setLoadingList(false);
      return;
    }
    setLoadingList(true);
    setLoadError('');
    try {
      const res = await fetch('/api/users', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat daftar user.');
      setUserList(Array.isArray(data.users) ? data.users : []);
    } catch (err: any) {
      setLoadError(err?.message || 'Gagal memuat daftar user.');
    } finally {
      setLoadingList(false);
    }
  }, [currentUser?.isAdmin]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  function openCreateModal() {
    setEditingUser(null);
    setName('');
    setRole('Suami');
    setIsAdmin(false);
    setStatusType('info');
    setPin('');
    setShowPin(true);
    setActive(true);
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(u: AuthUser) {
    setEditingUser(u);
    setName(u.name);
    setRole(u.role);
    setIsAdmin(u.isAdmin);
    setStatusType(u.statusType || 'info');
    setPin('');
    setShowPin(true);
    setActive(u.active !== false);
    setFormError('');
    setModalOpen(true);
  }

  async function handleSubmit() {
    if (saving) return;
    const cleanName = name.trim();
    const cleanRole = role.trim();
    const cleanPin = pin.replace(/\D/g, '');

    if (!cleanName) {
      setFormError('Nama pengguna wajib diisi.');
      return;
    }
    if (!cleanRole) {
      setFormError('Role anggota wajib diisi.');
      return;
    }
    if (!editingUser && cleanPin.length !== 6) {
      setFormError('PIN wajib terdiri dari tepat 6 digit angka.');
      return;
    }
    if (editingUser && cleanPin.length > 0 && cleanPin.length !== 6) {
      setFormError('PIN baru harus tepat 6 digit angka (atau kosongkan jika tidak diubah).');
      return;
    }

    setSaving(true);
    setFormError('');
    try {
      if (editingUser) {
        const res = await fetch(`/api/users/${editingUser.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            role: cleanRole,
            isAdmin,
            statusType,
            active,
            ...(cleanPin ? { pin: cleanPin } : {})
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memperbarui user.');
        notify(`Data user "${cleanName}" berhasil diperbarui.`, 'success', 'User Diperbarui');
      } else {
        const res = await fetch('/api/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            role: cleanRole,
            isAdmin,
            statusType,
            pin: cleanPin
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal menambah user.');
        notify(`User "${cleanName}" (${cleanRole}) ditambahkan dengan PIN 6 digit.`, 'success', 'User Ditambahkan');
      }

      setModalOpen(false);
      await Promise.all([loadUsers(), fetchDashboard({}, true)]);
    } catch (err: any) {
      setFormError(err?.message || 'Gagal menyimpan data user.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(u: AuthUser) {
    try {
      const res = await fetch(`/api/users/${u.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !u.active })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mengubah status user.');
      notify(`Akun "${u.name}" kini ${!u.active ? 'aktif' : 'dinonaktifkan'}.`, 'success');
      await Promise.all([loadUsers(), fetchDashboard({}, true)]);
    } catch (err: any) {
      notify(err?.message || 'Gagal mengubah status user.', 'error');
    }
  }

  async function confirmDeleteUser() {
    if (!deletingUser || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/users/${deletingUser.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus user.');
      setDeletingUser(null);
      notify(`User "${deletingUser.name}" berhasil dihapus.`, 'success', 'User Dihapus');
      await Promise.all([loadUsers(), fetchDashboard({}, true)]);
    } catch (err: any) {
      notify(err?.message || 'Gagal menghapus user.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  if (!currentUser?.isAdmin) {
    return (
      <>
        <PageHeader title="Manajemen User" description="Khusus Admin ParadisaLand" />
        <LippoAlert
          severity="error"
          title="Akses Khusus Admin"
          description="Hanya akun dengan hak akses Admin yang dapat mengelola pengguna dan PIN login."
          action={
            <Button component={Link} href="/" size="small" variant="outlined" color="secondary">
              Kembali ke Ringkasan
            </Button>
          }
        />
      </>
    );
  }

  const activeCount = userList.filter((u) => u.active).length;

  return (
    <>
      <PageHeader
        title="Manajemen User"
        description="Kelola akun keluarga, tingkat akses Admin vs User, role anggota (Suami, Istri, Anak, Bersama, custom), dan PIN 6 digit login"
        status={{ label: `${activeCount} Akun Aktif`, type: 'additional' }}
        actions={
          <Button
            size="small"
            variant="contained"
            color="secondary"
            startIcon={<IconPlus size={15} />}
            onClick={openCreateModal}
          >
            Tambah User
          </Button>
        }
      />

      <FormStack>
        <LippoAlert
          severity="info"
          title="Sistem Akses: Admin vs User"
          description="Akun User di-assign ke satu Role anggota (mis. Suami, Istri, Anak, dll.) dan pencatatannya otomatis atas nama dirinya sendiri (hanya bisa edit/hapus transaksi miliknya). Akun Admin memiliki kontrol penuh atas Master Data, Manajemen User, semua transaksi, serta privilege tambahan untuk memilih 'Dicatat Sebagai siapa' saat input atau edit data."
        />

        {loadError && <LippoAlert severity="error" title="Gagal Memuat" description={loadError} />}

        <FormSection
          title="Daftar Akun Pengguna"
          subtitle="PIN disimpan terenkripsi di MongoDB. Admin dapat mereset PIN 6 digit kapan saja jika anggota lupa."
        >
          {loadingList ? (
            <Box sx={{ py: 5, textAlign: 'center' }}>
              <CircularProgress size={26} color="secondary" />
            </Box>
          ) : userList.length === 0 ? (
            <EmptyState
              headingLevel="h3"
              illustration={
                <Box
                  sx={{
                    width: 56,
                    height: 56,
                    borderRadius: '50%',
                    bgcolor: 'var(--color-black-300)',
                    color: 'var(--color-text-secondary)',
                    display: 'grid',
                    placeItems: 'center'
                  }}
                >
                  <IconUsers size={28} />
                </Box>
              }
              title="Belum ada user"
              description="Tambahkan anggota keluarga pertama dengan PIN 6 digit."
            />
          ) : (
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' }
              }}
            >
              {userList.map((u) => {
                const isSelf = u.id === currentUser.id;
                return (
                  <Box
                    key={u.id}
                    sx={{
                      p: 2,
                      borderRadius: '10px',
                      border: '1px solid var(--color-black-400)',
                      bgcolor: u.active ? 'var(--color-background-primary)' : 'var(--color-black-200)',
                      opacity: u.active ? 1 : 0.72,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 1.5
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1.5}>
                      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
                        <Avatar
                          sx={{
                            width: 42,
                            height: 42,
                            fontSize: '0.875rem',
                            fontWeight: 700,
                            bgcolor: u.isAdmin ? 'var(--color-mahogany-700)' : 'var(--color-black-300)',
                            color: u.isAdmin ? '#FFFFFF' : 'var(--color-text-primary)'
                          }}
                        >
                          {getInitials(u.name)}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap">
                            <Typography sx={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                              {u.name}
                            </Typography>
                            {isSelf && <StatusPill label="Anda" type="success" size="small" />}
                          </Stack>
                          <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" sx={{ mt: 0.5 }}>
                            {!(u.isAdmin && u.role.toLowerCase() === 'admin') && (
                              <StatusPill label={u.role} type={u.statusType || 'info'} size="small" />
                            )}
                            <StatusPill
                              label={u.isAdmin ? 'Admin' : 'User'}
                              type={u.isAdmin ? 'additional' : 'neutral'}
                              size="small"
                              icon={u.isAdmin ? <IconShield size={12} /> : undefined}
                            />
                            {!u.active && <StatusPill label="Nonaktif" type="error" size="small" />}
                          </Stack>
                        </Box>
                      </Stack>

                      <Stack direction="row" spacing={0.5} sx={{ flexShrink: 0 }}>
                        <Tooltip title="Edit user / reset PIN">
                          <IconButton
                            size="small"
                            onClick={() => openEditModal(u)}
                            sx={{
                              borderRadius: '6px',
                              color: 'var(--color-text-secondary)',
                              '&:hover': { bgcolor: 'var(--color-mahogany-200)', color: 'var(--color-mahogany-700)' }
                            }}
                          >
                            <IconPencil size={16} />
                          </IconButton>
                        </Tooltip>
                        {!isSelf && (
                          <Tooltip title="Hapus user">
                            <IconButton
                              size="small"
                              onClick={() => setDeletingUser(u)}
                              sx={{
                                borderRadius: '6px',
                                color: 'var(--color-accent-coral-solid)',
                                '&:hover': { bgcolor: 'var(--color-accent-coral-background-fill)' }
                              }}
                            >
                              <IconTrash size={16} />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Stack>
                    </Stack>

                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      sx={{ pt: 1, borderTop: '1px solid var(--color-black-400)' }}
                    >
                      <Stack direction="row" spacing={0.75} alignItems="center">
                        <IconKey size={14} color="var(--color-text-secondary)" />
                        <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                          PIN 6 digit terenkripsi
                        </Typography>
                      </Stack>

                      {!isSelf && (
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                            {u.active ? 'Aktif' : 'Nonaktif'}
                          </Typography>
                          <Switch
                            size="small"
                            color="secondary"
                            checked={u.active}
                            onChange={() => handleToggleActive(u)}
                            inputProps={{ 'aria-label': `Status aktif ${u.name}` }}
                          />
                        </Stack>
                      )}
                    </Stack>
                  </Box>
                );
              })}
            </Box>
          )}
        </FormSection>
      </FormStack>

      {/* Dialog Tambah / Edit User */}
      <LippoDialog
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingUser ? `Edit User: ${editingUser.name}` : 'Tambah User Baru'}
        description={
          editingUser
            ? 'Perbarui nama, role, hak akses, atau reset PIN 6 digit pengguna ini.'
            : 'Buat akun anggota baru dengan PIN 6 digit yang unik untuk langsung masuk.'
        }
        loading={saving}
        actions={
          <>
            <Button variant="outlined" color="secondary" onClick={() => setModalOpen(false)} disabled={saving}>
              Batal
            </Button>
            <Button
              variant="contained"
              color="secondary"
              onClick={handleSubmit}
              disabled={saving}
              startIcon={saving ? <CircularProgress size={14} color="inherit" /> : undefined}
            >
              {saving ? 'Menyimpan...' : editingUser ? 'Simpan Perubahan' : 'Buat User'}
            </Button>
          </>
        }
      >
        <Stack spacing={2}>
          <FormRow cols={2}>
            <Field
              label="Nama Pengguna"
              required
              placeholder="Contoh: Budi, Rina, Anak..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              inputProps={{ maxLength: 40 }}
            />
            <Field
              label="Role / Label Anggota"
              required
              placeholder="Suami, Istri, Anak..."
              value={role}
              onChange={(e) => setRole(e.target.value)}
              inputProps={{ maxLength: 30 }}
            />
          </FormRow>

          {/* Preset Role Cepat (Dinamis dari Master Data) */}
          <Box>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
              <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                Pilihan Role Cepat (dari Master Data):
              </Typography>
              <InlineCustomizeButton label="Preset Baru" onClick={() => setQuickRoleOpen(true)} />
            </Stack>
            <Stack direction="row" flexWrap="wrap" gap={0.75}>
              {rolePresets.map((preset) => (
                <Chip
                  key={preset.id}
                  size="small"
                  label={preset.name}
                  clickable
                  onClick={() => {
                    setRole(preset.name);
                    if (preset.statusType) setStatusType(preset.statusType);
                    if (preset.name.toLowerCase() === 'admin') {
                      setIsAdmin(true);
                    }
                  }}
                  sx={{
                    bgcolor: role.toLowerCase() === preset.name.toLowerCase() ? 'var(--color-mahogany-200)' : 'var(--color-black-300)',
                    color: role.toLowerCase() === preset.name.toLowerCase() ? 'var(--color-mahogany-700)' : 'var(--color-text-primary)',
                    fontWeight: 500,
                    '&:focus, &.Mui-focusVisible': {
                      bgcolor: role.toLowerCase() === preset.name.toLowerCase() ? 'var(--color-mahogany-200)' : 'var(--color-black-300)'
                    }
                  }}
                />
              ))}
            </Stack>
          </Box>

          {/* Tingkat Hak Akses: Admin vs User */}
          <Box>
            <Typography sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)', mb: 0.75 }}>
              Tingkat Hak Akses
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
              {(
                [
                  {
                    admin: false,
                    title: 'User (Anggota)',
                    desc: 'Otomatis catat atas nama role sendiri; hanya edit transaksi miliknya.'
                  },
                  {
                    admin: true,
                    title: 'Admin (Penuh)',
                    desc: 'Kelola Master Data & User + bebas pilih "Dicatat Sebagai siapa" di form.'
                  }
                ] as const
              ).map((opt) => {
                const active = isAdmin === opt.admin;
                return (
                  <Box
                    key={opt.title}
                    component="button"
                    type="button"
                    onClick={() => setIsAdmin(opt.admin)}
                    sx={{
                      p: 1.25,
                      borderRadius: '8px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      border: `1.5px solid ${active ? 'var(--color-mahogany-700)' : 'var(--color-black-400)'}`,
                      bgcolor: active ? 'var(--color-mahogany-200)' : 'var(--color-black-200)',
                      transition: 'all .15s ease'
                    }}
                  >
                    <Typography sx={{ fontSize: '0.8125rem', fontWeight: 700, color: active ? 'var(--color-mahogany-700)' : 'var(--color-text-primary)' }}>
                      {opt.title}
                    </Typography>
                    <Typography sx={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)', mt: 0.25, lineHeight: 1.35 }}>
                      {opt.desc}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          </Box>

          {/* Warna Badge Role */}
          <Box>
            <Typography sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)', mb: 0.75 }}>
              Warna Badge Role
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={0.75}>
              {BADGE_OPTIONS.map((opt) => {
                const selected = statusType === opt;
                return (
                  <Box
                    key={opt}
                    component="button"
                    type="button"
                    onClick={() => setStatusType(opt)}
                    sx={{
                      p: '4px 6px',
                      borderRadius: '8px',
                      border: `1.5px solid ${selected ? 'var(--color-mahogany-700)' : 'transparent'}`,
                      bgcolor: selected ? 'var(--color-mahogany-200)' : 'transparent',
                      cursor: 'pointer'
                    }}
                  >
                    <StatusPill label={STATUS_STYLE_MAP[opt].label} type={opt} size="small" />
                  </Box>
                );
              })}
            </Stack>
          </Box>

          {/* Input PIN 6 Digit */}
          <Box>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
              <Typography sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-primary)' }}>
                {editingUser ? 'Reset PIN 6 Digit (Opsional)' : 'PIN Login 6 Digit *'}
              </Typography>
              <Button
                size="small"
                variant="text"
                color="secondary"
                startIcon={<IconDice size={14} />}
                onClick={() => {
                  setPin(generateRandomPin());
                  setShowPin(true);
                }}
                sx={{ minHeight: 26, py: 0, fontSize: '0.75rem' }}
              >
                Buat PIN Acak
              </Button>
            </Stack>
            <Field
              size="small"
              inputType={showPin ? 'text' : 'password'}
              placeholder={editingUser ? 'Kosongkan jika PIN tetap sama' : 'Contoh: 123456'}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputProps={{ inputMode: 'numeric', maxLength: 6 }}
              helperText={
                editingUser
                  ? 'Isi 6 digit angka hanya jika ingin mengganti PIN user ini.'
                  : 'Wajib 6 digit angka dan tidak boleh sama dengan user lain.'
              }
              suffix={
                <IconButton
                  size="small"
                  onClick={() => setShowPin((s) => !s)}
                  aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                >
                  {showPin ? <IconEyeSlash size={15} /> : <IconEye size={15} />}
                </IconButton>
              }
              interactiveSuffix
            />
          </Box>

          {formError && <LippoAlert severity="error" title="Validasi" description={formError} />}
        </Stack>
      </LippoDialog>

      {/* Konfirmasi Hapus User */}
      <LippoAlertDialog
        open={Boolean(deletingUser)}
        severity="error"
        destructive
        loading={deleting}
        title="Hapus Akun User?"
        description={
          deletingUser
            ? `Akun "${deletingUser.name}" (${deletingUser.role}) akan dihapus permanen dan tidak bisa login lagi. Riwayat transaksi lama yang pernah dicatat tetap aman di database.`
            : ''
        }
        cancelLabel="Batal"
        confirmLabel={deleting ? 'Menghapus...' : 'Ya, Hapus'}
        onClose={() => !deleting && setDeletingUser(null)}
        onCancel={() => !deleting && setDeletingUser(null)}
        onConfirm={confirmDeleteUser}
      />

      <QuickMasterModal
        mode={quickRoleOpen ? 'role_preset' : null}
        onClose={() => setQuickRoleOpen(false)}
        onCreated={({ name: createdRole }) => setRole(createdRole)}
      />
    </>
  );
}
