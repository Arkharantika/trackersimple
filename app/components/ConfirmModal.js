'use client';

import { useEffect, useState } from 'react';

export default function ConfirmModal({
  title = 'Konfirmasi Hapus',
  description = 'Tindakan ini tidak dapat dibatalkan.',
  details = [],
  confirmLabel = 'Ya, Hapus',
  cancelLabel = 'Batal',
  tone = 'danger', // 'danger' | 'primary'
  onConfirm,
  onClose
}) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape' && !busy) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, busy]);

  async function handleConfirm() {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } catch {
      setBusy(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="modal-card modal-sm">
        <div className="confirm-head">
          <div className={`modal-icon-circle ${tone}`}>
            {tone === 'danger' ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 6h18" />
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                <line x1="10" y1="11" x2="10" y2="17" />
                <line x1="14" y1="11" x2="14" y2="17" />
              </svg>
            ) : (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            )}
          </div>
          <div className="confirm-copy">
            <h2 id="confirm-modal-title">{title}</h2>
            <p className="muted small-text">{description}</p>
          </div>
          <button
            type="button"
            className="icon-btn modal-close-btn"
            aria-label="Tutup dialog"
            onClick={onClose}
            disabled={busy}
          >
            &times;
          </button>
        </div>

        {details.length > 0 && (
          <div className="confirm-detail-box">
            {details.map((item) => (
              <div className="confirm-detail-row" key={item.label}>
                <span className="muted small-text">{item.label}</span>
                <strong className={item.className || ''}>{item.value}</strong>
              </div>
            ))}
          </div>
        )}

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
            onClick={handleConfirm}
            disabled={busy}
          >
            {busy ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
