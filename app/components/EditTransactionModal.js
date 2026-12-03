'use client';

import { useEffect, useState } from 'react';
import {
  CATEGORIES,
  ROLES,
  WALLETS,
  formatNumericInput,
  parseNumericInput
} from '@/lib/constants';

export default function EditTransactionModal({ transaction, onClose, onSave }) {
  const [type, setType] = useState(transaction.type || 'expense');
  const [role, setRole] = useState(transaction.role || 'Suami');
  const [wallet, setWallet] = useState(transaction.wallet || WALLETS[0]);
  const [amountInput, setAmountInput] = useState(formatNumericInput(transaction.amount));
  const [category, setCategory] = useState(transaction.category || CATEGORIES.expense[0]);
  const [date, setDate] = useState(transaction.date || '');
  const [note, setNote] = useState(transaction.note || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape' && !saving) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, saving]);

  function handleTypeChange(nextType) {
    setType(nextType);
    const list = CATEGORIES[nextType] || CATEGORIES.expense;
    if (!list.includes(category)) {
      setCategory(list[0]);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (saving) return;

    const amount = parseNumericInput(amountInput);
    if (amount <= 0) {
      setError('Nominal harus lebih dari 0.');
      return;
    }
    if (!date) {
      setError('Tanggal wajib diisi.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      await onSave(transaction.id, {
        type,
        role,
        createdBy: role,
        wallet,
        amount,
        category,
        date,
        note: note.trim()
      });
    } catch (err) {
      setError(err.message || 'Gagal memperbarui transaksi.');
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="modal-card">
        <div className="confirm-head">
          <div className="modal-icon-circle primary">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
          </div>
          <div className="confirm-copy">
            <h2 id="edit-modal-title">Edit Transaksi</h2>
            <p className="muted small-text">Perbarui nominal, role, dompet, kategori, atau catatan.</p>
          </div>
          <button
            type="button"
            className="icon-btn modal-close-btn"
            aria-label="Tutup modal edit"
            onClick={onClose}
            disabled={saving}
          >
            &times;
          </button>
        </div>

        <form className="stack-sm modal-body-form" onSubmit={handleSubmit}>
          <div className="type-toggle" role="group" aria-label="Tipe transaksi">
            <button
              type="button"
              className={`type-btn expense ${type === 'expense' ? 'active' : ''}`}
              onClick={() => handleTypeChange('expense')}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              className={`type-btn income ${type === 'income' ? 'active' : ''}`}
              onClick={() => handleTypeChange('income')}
            >
              Pemasukan
            </button>
          </div>

          <div className="field">
            <label>Siapa yang mengisi (Role)</label>
            <div className="role-selector" role="group" aria-label="Pilih role penginput">
              {ROLES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={`role-chip ${role === r.id ? 'active' : ''}`}
                  style={
                    role === r.id
                      ? { background: r.soft, borderColor: r.color, color: r.color }
                      : undefined
                  }
                  onClick={() => setRole(r.id)}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="edit-amount">Nominal (Rp)</label>
            <div className="input-prefix">
              <span>Rp</span>
              <input
                id="edit-amount"
                type="text"
                inputMode="numeric"
                required
                value={amountInput}
                onChange={(e) => setAmountInput(formatNumericInput(e.target.value))}
                autoComplete="off"
              />
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="edit-category">Kategori</label>
              <select
                id="edit-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
              >
                {(CATEGORIES[type] || CATEGORIES.expense).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="edit-wallet">Dompet / Metode</label>
              <select
                id="edit-wallet"
                value={wallet}
                onChange={(e) => setWallet(e.target.value)}
                required
              >
                {WALLETS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="edit-date">Tanggal</label>
              <input
                id="edit-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="edit-note">Catatan</label>
              <input
                id="edit-note"
                type="text"
                maxLength={140}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Keterangan singkat..."
              />
            </div>
          </div>

          {error && <p className="inline-error">{error}</p>}

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
