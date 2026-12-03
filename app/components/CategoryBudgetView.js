'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CATEGORIES,
  formatNumericInput,
  formatRupiah,
  parseNumericInput
} from '@/lib/constants';

export default function CategoryBudgetView({
  month,
  transactions,
  budgetLimit,
  categoryLimits,
  activeRole,
  onSaved,
  showToast
}) {
  const [draftLimits, setDraftLimits] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const initial = {};
    CATEGORIES.expense.forEach((cat) => {
      const val = Number((categoryLimits && categoryLimits[cat]) || 0);
      initial[cat] = val > 0 ? formatNumericInput(val) : '';
    });
    setDraftLimits(initial);
  }, [categoryLimits, month]);

  const spentByCategory = useMemo(() => {
    const map = {};
    transactions.forEach((tx) => {
      if (tx.type === 'expense') {
        map[tx.category] = (map[tx.category] || 0) + tx.amount;
      }
    });
    return map;
  }, [transactions]);

  const totalAllocated = useMemo(() => {
    return Object.values(draftLimits).reduce((acc, v) => acc + parseNumericInput(v), 0);
  }, [draftLimits]);

  async function handleSaveAll(e) {
    e.preventDefault();
    if (saving) return;

    const cleanMap = {};
    Object.entries(draftLimits).forEach(([cat, raw]) => {
      const num = parseNumericInput(raw);
      if (num > 0) cleanMap[cat] = num;
    });

    setSaving(true);
    try {
      const res = await fetch('/api/budget', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          month,
          categoryLimits: cleanMap,
          updatedBy: activeRole
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan budget kategori.');
      await onSaved();
      showToast('Budget per kategori berhasil disimpan.');
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan budget kategori.', true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <h2>Budget Amplop per Kategori ({month})</h2>
          <p className="muted small-text">
            Atur batas pengeluaran tiap kategori agar belanja keluarga lebih terkontrol.
          </p>
        </div>
        <div className="budget-alloc-summary">
          <span className="muted small-text">Total Alokasi: </span>
          <strong>{formatRupiah(totalAllocated)}</strong>
          {budgetLimit > 0 && (
            <span className="muted small-text"> / Target Total {formatRupiah(budgetLimit)}</span>
          )}
        </div>
      </div>

      <form onSubmit={handleSaveAll} className="stack-md">
        <div className="envelope-grid">
          {CATEGORIES.expense.map((cat) => {
            const limit = parseNumericInput(draftLimits[cat]);
            const spent = spentByCategory[cat] || 0;
            const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
            const remaining = limit - spent;
            const statusClass =
              limit === 0 ? '' : pct >= 100 ? 'danger' : pct >= 75 ? 'warning' : 'safe';

            return (
              <div className="envelope-card" key={cat}>
                <div className="envelope-top">
                  <strong>{cat}</strong>
                  {limit > 0 && (
                    <span className={`status-tag ${statusClass}`}>
                      {pct >= 100 ? 'Over' : pct >= 75 ? 'Waspada' : 'Aman'} ({pct}%)
                    </span>
                  )}
                </div>

                <div className="input-prefix compact">
                  <span>Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={draftLimits[cat] || ''}
                    onChange={(e) =>
                      setDraftLimits((prev) => ({
                        ...prev,
                        [cat]: formatNumericInput(e.target.value)
                      }))
                    }
                    placeholder="Tanpa batas"
                    aria-label={`Target budget ${cat}`}
                  />
                </div>

                <div className="envelope-meta">
                  <span>Terpakai: <strong>{formatRupiah(spent)}</strong></span>
                  {limit > 0 && (
                    <span className={remaining < 0 ? 'text-expense' : 'text-income'}>
                      {remaining >= 0
                        ? `Sisa ${formatRupiah(remaining)}`
                        : `Lebih ${formatRupiah(Math.abs(remaining))}`}
                    </span>
                  )}
                </div>

                {limit > 0 && (
                  <div className="progress-track">
                    <div
                      className={`progress-bar ${pct >= 100 ? 'danger' : pct >= 75 ? 'warning' : ''}`}
                      style={{ width: `${Math.min(pct, 100)}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="form-footer-right">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan Budget Kategori'}
          </button>
        </div>
      </form>
    </section>
  );
}
