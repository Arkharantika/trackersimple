'use client';

import { useEffect, useState } from 'react';
import {
  formatDateDisplay,
  getCurrentCycleMonth,
  getCycleDateRange,
  getMonthFullLabel,
  normalizeCycleStartDay,
  shiftMonth
} from '@/lib/constants';

const DAY_PRESETS = [
  { day: 1, label: 'Tgl 1 (Kalender)' },
  { day: 25, label: 'Tgl 25' },
  { day: 28, label: 'Tgl 28' },
  { day: 30, label: 'Tgl 30' }
];

export default function SettingsModal({ currentStartDay, onSave, onClose }) {
  const [selectedDay, setSelectedDay] = useState(normalizeCycleStartDay(currentStartDay));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape' && !saving) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  const activeCycleMonth = getCurrentCycleMonth(selectedDay);
  const activeRange = getCycleDateRange(activeCycleMonth, selectedDay);
  const nextCycleMonth = shiftMonth(activeCycleMonth, 1);
  const nextRange = getCycleDateRange(nextCycleMonth, selectedDay);

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      await onSave(selectedDay);
      onClose();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan pengaturan.');
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="modal-card modal-sm">
        <div className="confirm-head">
          <div className="modal-icon-circle primary">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </div>
          <div className="confirm-copy">
            <h2 id="settings-modal-title">Pengaturan Awal Bulan</h2>
            <p className="muted small-text">
              Atur tanggal mulai siklus bulanan (mis. tanggal gajian). Berlaku otomatis di semua perangkat keluarga.
            </p>
          </div>
          <button
            type="button"
            className="icon-btn modal-close-btn"
            aria-label="Tutup pengaturan"
            onClick={onClose}
            disabled={saving}
          >
            &times;
          </button>
        </div>

        <form className="stack-sm modal-body-form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="cycle-day-select">Tanggal Mulai Setiap Bulan</label>
            <select
              id="cycle-day-select"
              value={selectedDay}
              onChange={(e) => setSelectedDay(normalizeCycleStartDay(e.target.value))}
            >
              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                <option key={day} value={day}>
                  Tanggal {day}{day === 1 ? ' (Bulan Kalender)' : ''}
                </option>
              ))}
            </select>

            <div className="quick-amounts">
              {DAY_PRESETS.map((p) => (
                <button
                  key={p.day}
                  type="button"
                  className={`quick-chip ${selectedDay === p.day ? 'active-chip' : ''}`}
                  onClick={() => setSelectedDay(p.day)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="confirm-detail-box">
            <div className="confirm-detail-row">
              <span className="muted small-text">Periode Aktif ({getMonthFullLabel(activeCycleMonth)})</span>
              <strong>
                {formatDateDisplay(activeRange.startDate)} – {formatDateDisplay(activeRange.endDate)}
              </strong>
            </div>
            <div className="confirm-detail-row">
              <span className="muted small-text">Periode Berikutnya ({getMonthFullLabel(nextCycleMonth)})</span>
              <strong>
                {formatDateDisplay(nextRange.startDate)} – {formatDateDisplay(nextRange.endDate)}
              </strong>
            </div>
          </div>

          {selectedDay >= 29 && (
            <p className="muted small-text">
              Catatan: Pada bulan pendek seperti Februari (28/29 hari), awal siklus otomatis menyesuaikan ke hari terakhir bulan agar tidak ada transaksi terlewat.
            </p>
          )}

          {error && <p className="inline-error">{error}</p>}

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
