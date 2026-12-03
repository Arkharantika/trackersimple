'use client';

import { useEffect, useState } from 'react';
import { formatCompactRupiah, formatNumericInput, parseNumericInput } from '@/lib/constants';

const BUDGET_PRESETS = [2000000, 3000000, 5000000, 7500000, 10000000];

export default function BudgetTargetModal({ month, currentLimit, onSave, onClose }) {
  const [input, setInput] = useState(currentLimit > 0 ? formatNumericInput(currentLimit) : '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape' && !saving) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  async function submitLimit(limitValue) {
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      await onSave(limitValue);
      onClose();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan target bulanan.');
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="budget-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="modal-card modal-sm">
        <div className="confirm-head">
          <div className="modal-icon-circle primary">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <circle cx="12" cy="12" r="6" />
              <circle cx="12" cy="12" r="2" />
            </svg>
          </div>
          <div className="confirm-copy">
            <h2 id="budget-modal-title">Target Budget ({month})</h2>
            <p className="muted small-text">Tentukan batas pengeluaran keluarga bulan ini.</p>
          </div>
          <button
            type="button"
            className="icon-btn modal-close-btn"
            aria-label="Tutup dialog"
            onClick={onClose}
            disabled={saving}
          >
            &times;
          </button>
        </div>

        <form
          className="stack-sm modal-body-form"
          onSubmit={(e) => {
            e.preventDefault();
            submitLimit(parseNumericInput(input));
          }}
        >
          <div className="field">
            <label htmlFor="budget-modal-input">Nominal Target Bulanan</label>
            <div className="input-prefix">
              <span>Rp</span>
              <input
                id="budget-modal-input"
                type="text"
                inputMode="numeric"
                value={input}
                onChange={(e) => setInput(formatNumericInput(e.target.value))}
                placeholder="Contoh: 5.000.000"
                autoFocus
              />
            </div>
            <div className="quick-amounts">
              {BUDGET_PRESETS.map((val) => (
                <button
                  key={val}
                  type="button"
                  className="quick-chip"
                  onClick={() => setInput(formatNumericInput(val))}
                >
                  Rp {formatCompactRupiah(val)}
                </button>
              ))}
            </div>
          </div>

          {error && <p className="inline-error">{error}</p>}

          <div className="modal-footer split">
            {currentLimit > 0 ? (
              <button
                type="button"
                className="btn btn-ghost-danger btn-sm"
                onClick={() => submitLimit(0)}
                disabled={saving}
              >
                Hapus Target
              </button>
            ) : (
              <span />
            )}
            <div className="budget-form-actions">
              <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
                Batal
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan Target'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
