'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  Backspace as IconBackspace,
  LockKey as IconLock,
  Moon as IconMoon,
  Sun as IconSun
} from '@phosphor-icons/react';

import Logo from 'ui-component/Logo';
import LippoAlert from 'ui-component/extended/LippoAlert';
import useConfig from 'hooks/useConfig';
import { useTracker } from 'contexts/TrackerContext';
import { ThemeMode } from 'types/config';

const PIN_LENGTH = 6;

function PinLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { mode, onChangeMode } = useConfig();
  const { loginWithPin, notify } = useTracker();

  const [pin, setPin] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const nextPath = searchParams.get('next');
  const safeNext = nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//') && nextPath !== '/login' ? nextPath : '/';

  const submitPin = useCallback(
    async (fullPin: string) => {
      if (submitting || fullPin.length !== PIN_LENGTH) return;
      setSubmitting(true);
      setError('');
      try {
        const user = await loginWithPin(fullPin);
        notify(`Selamat datang, ${user.name} (${user.role}).`, 'success', 'Login Berhasil');
        router.replace(safeNext);
      } catch (err: any) {
        setError(err?.message || 'PIN salah. Silakan coba lagi.');
        setPin('');
        setTimeout(() => inputRef.current?.focus(), 60);
      } finally {
        setSubmitting(false);
      }
    },
    [loginWithPin, notify, router, safeNext, submitting]
  );

  // Jika sudah punya sesi valid di cookie, langsung masuk dashboard
  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.authenticated) {
          router.replace(safeNext);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [router, safeNext]);

  const handlePinUpdate = useCallback(
    (nextPin: string) => {
      if (submitting) return;
      const digits = nextPin.replace(/\D/g, '').slice(0, PIN_LENGTH);
      setError('');
      setPin(digits);
      if (digits.length === PIN_LENGTH) {
        submitPin(digits);
      }
    },
    [submitting, submitPin]
  );

  const handleDigitClick = (digit: string) => {
    if (submitting || pin.length >= PIN_LENGTH) return;
    handlePinUpdate(pin + digit);
  };

  const handleBackspace = () => {
    if (submitting || pin.length === 0) return;
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    if (submitting) return;
    setError('');
    setPin('');
    inputRef.current?.focus();
  };

  // Dukung input keyboard langsung di halaman login
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (submitting) return;
      if (document.activeElement === inputRef.current) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handlePinUpdate(pin + e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setPin((prev) => prev.slice(0, -1));
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setPin('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pin, submitting, handlePinUpdate]);

  const isDark = mode === ThemeMode.DARK;

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        p: { xs: 2, sm: 3 },
        bgcolor: 'var(--color-background-secondary, var(--color-black-200))'
      }}
    >
      <Box
        sx={{
          width: '100%',
          maxWidth: 420,
          borderRadius: '14px',
          bgcolor: 'var(--color-background-primary)',
          border: '1px solid var(--color-black-400)',
          boxShadow: 'var(--shadow-elevation-4)',
          p: { xs: 3, sm: 4 },
          position: 'relative'
        }}
      >
        {/* Tombol Toggle Tema */}
        <Tooltip title={isDark ? 'Ganti ke Light Mode' : 'Ganti ke Dark Mode'}>
          <IconButton
            onClick={() => onChangeMode(isDark ? ThemeMode.LIGHT : ThemeMode.DARK)}
            aria-label="Ganti tema"
            sx={{
              position: 'absolute',
              top: 16,
              right: 16,
              width: 36,
              height: 36,
              borderRadius: '8px',
              border: '1px solid var(--color-black-400)',
              color: 'var(--color-text-secondary)'
            }}
          >
            {isDark ? <IconSun size={18} /> : <IconMoon size={18} />}
          </IconButton>
        </Tooltip>

        <Stack spacing={3} alignItems="center">
          {/* Logo & Judul */}
          <Stack spacing={1.25} alignItems="center" sx={{ textAlign: 'center', pt: 0.5 }}>
            <Logo />
            <Box
              sx={{
                mt: 0.5,
                width: 44,
                height: 44,
                borderRadius: '12px',
                bgcolor: 'var(--color-mahogany-200)',
                color: 'var(--color-mahogany-700)',
                display: 'grid',
                placeItems: 'center'
              }}
            >
              <IconLock size={22} />
            </Box>
            <Typography sx={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
              Masuk dengan PIN
            </Typography>
            <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)', maxWidth: 300 }}>
              Masukkan 6 digit PIN akun Anda untuk mengakses pencatatan keuangan keluarga.
            </Typography>
          </Stack>

          {/* Hidden native input untuk keyboard & paste */}
          <Box
            component="input"
            ref={inputRef}
            type="password"
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Masukkan 6 digit PIN"
            value={pin}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => handlePinUpdate(e.target.value)}
            sx={{
              position: 'absolute',
              opacity: 0,
              pointerEvents: 'none',
              width: 1,
              height: 1
            }}
          />

          {/* 6 Kotak Indikator PIN */}
          <Box
            onClick={() => inputRef.current?.focus()}
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(6, 1fr)',
              gap: { xs: 1, sm: 1.25 },
              width: '100%',
              cursor: 'text'
            }}
          >
            {Array.from({ length: PIN_LENGTH }).map((_, idx) => {
              const filled = idx < pin.length;
              const isCurrent = idx === pin.length && !submitting;
              return (
                <Box
                  key={idx}
                  sx={{
                    height: 52,
                    borderRadius: '10px',
                    border: `1.5px solid ${
                      error
                        ? 'var(--color-accent-coral-solid)'
                        : filled || isCurrent
                          ? 'var(--color-mahogany-700)'
                          : 'var(--color-black-400)'
                    }`,
                    bgcolor: filled ? 'var(--color-mahogany-200)' : 'var(--color-black-200)',
                    display: 'grid',
                    placeItems: 'center',
                    transition: 'all .14s ease'
                  }}
                >
                  {filled && (
                    <Box
                      sx={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        bgcolor: 'var(--color-mahogany-700)'
                      }}
                    />
                  )}
                </Box>
              );
            })}
          </Box>

          {submitting && (
            <Stack direction="row" spacing={1} alignItems="center">
              <CircularProgress size={16} color="secondary" />
              <Typography sx={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                Memverifikasi PIN...
              </Typography>
            </Stack>
          )}

          {error && (
            <Box sx={{ width: '100%' }}>
              <LippoAlert severity="error" title="Gagal Masuk" description={error} />
            </Box>
          )}

          {/* On-screen Numpad Mobile-Banking Style */}
          <Box
            sx={{
              width: '100%',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 1.25
            }}
          >
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <Box
                key={digit}
                component="button"
                type="button"
                disabled={submitting}
                onClick={() => handleDigitClick(digit)}
                sx={{
                  height: 54,
                  borderRadius: '10px',
                  border: '1px solid var(--color-black-400)',
                  bgcolor: 'var(--color-black-200)',
                  color: 'var(--color-text-primary)',
                  fontSize: '1.25rem',
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                  cursor: submitting ? 'default' : 'pointer',
                  transition: 'all .12s ease',
                  '&:hover': {
                    bgcolor: 'var(--color-mahogany-200)',
                    borderColor: 'var(--color-mahogany-500)',
                    color: 'var(--color-mahogany-700)'
                  },
                  '&:active': { transform: 'scale(0.97)' }
                }}
              >
                {digit}
              </Box>
            ))}

            <Box
              component="button"
              type="button"
              disabled={submitting || pin.length === 0}
              onClick={handleClear}
              sx={{
                height: 54,
                borderRadius: '10px',
                border: '1px solid var(--color-black-400)',
                bgcolor: 'transparent',
                color: 'var(--color-text-secondary)',
                fontSize: '0.8125rem',
                fontWeight: 600,
                cursor: submitting || pin.length === 0 ? 'default' : 'pointer',
                opacity: pin.length === 0 ? 0.5 : 1,
                '&:hover': { bgcolor: 'var(--color-black-300)' }
              }}
            >
              Reset
            </Box>

            <Box
              component="button"
              type="button"
              disabled={submitting}
              onClick={() => handleDigitClick('0')}
              sx={{
                height: 54,
                borderRadius: '10px',
                border: '1px solid var(--color-black-400)',
                bgcolor: 'var(--color-black-200)',
                color: 'var(--color-text-primary)',
                fontSize: '1.25rem',
                fontWeight: 600,
                cursor: submitting ? 'default' : 'pointer',
                transition: 'all .12s ease',
                '&:hover': {
                  bgcolor: 'var(--color-mahogany-200)',
                  borderColor: 'var(--color-mahogany-500)',
                  color: 'var(--color-mahogany-700)'
                },
                '&:active': { transform: 'scale(0.97)' }
              }}
            >
              0
            </Box>

            <Box
              component="button"
              type="button"
              disabled={submitting || pin.length === 0}
              onClick={handleBackspace}
              aria-label="Hapus 1 digit"
              sx={{
                height: 54,
                borderRadius: '10px',
                border: '1px solid var(--color-black-400)',
                bgcolor: 'transparent',
                color: 'var(--color-text-primary)',
                display: 'grid',
                placeItems: 'center',
                cursor: submitting || pin.length === 0 ? 'default' : 'pointer',
                opacity: pin.length === 0 ? 0.5 : 1,
                '&:hover': { bgcolor: 'var(--color-black-300)' }
              }}
            >
              <IconBackspace size={22} />
            </Box>
          </Box>

          <Typography sx={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', textAlign: 'center' }}>
            Sesi login disimpan otomatis di perangkat ini selama 90 hari.
          </Typography>
        </Stack>
      </Box>
    </Box>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
          <CircularProgress color="secondary" />
        </Box>
      }
    >
      <PinLoginContent />
    </Suspense>
  );
}
