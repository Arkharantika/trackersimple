'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const CATEGORIES = {
  expense: [
    'Makanan & Minuman',
    'Belanja Bulanan',
    'Transportasi',
    'Tagihan & Utilitas',
    'Anak & Keluarga',
    'Kesehatan',
    'Hiburan',
    'Lainnya'
  ],
  income: ['Gaji', 'Bonus', 'Freelance', 'Investasi', 'Hadiah', 'Lainnya']
};

const CAT_COLORS = [
  '#4f46e5',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#64748b'
];

const WHO_STORAGE_KEY = 'paradisa_who_name_v1';

function getTodayDate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getTodayMonth() {
  return getTodayDate().slice(0, 7);
}

function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatRupiah(amount) {
  const num = Math.round(Number(amount) || 0);
  const sign = num < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(num).toLocaleString('id-ID')}`;
}

function formatNumericInput(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits ? Number(digits).toLocaleString('id-ID') : '';
}

function parseNumericInput(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function formatDateDisplay(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

export default function HomePage() {
  const [month, setMonth] = useState(() => getTodayMonth());
  const [transactions, setTransactions] = useState([]);
  const [budgetLimit, setBudgetLimit] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dbError, setDbError] = useState('');

  // Nama penginput opsional (tersimpan di masing-masing HP/browser, tanpa login)
  const [who, setWho] = useState('');

  // Form transaksi
  const [editingId, setEditingId] = useState(null);
  const [formType, setFormType] = useState('expense');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState(CATEGORIES.expense[0]);
  const [date, setDate] = useState(() => getTodayDate());
  const [note, setNote] = useState('');

  // Form target budget bulanan
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Filter & pencarian
  const [filterType, setFilterType] = useState('all');
  const [filterSearch, setFilterSearch] = useState('');

  // Toast
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const formRef = useRef(null);

  const showToast = useCallback((message, isError = false) => {
    setToast({ message, isError });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    try {
      const savedWho = localStorage.getItem(WHO_STORAGE_KEY);
      if (savedWho) setWho(savedWho);
    } catch {
      // ignore storage errors
    }
  }, []);

  const fetchMonthData = useCallback(async (targetMonth, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/transactions?month=${encodeURIComponent(targetMonth)}`, {
        cache: 'no-store'
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memuat data.');
      }
      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
      setBudgetLimit(Number(data.budgetLimit || 0));
      setDbError('');
    } catch (err) {
      setDbError(err.message || 'Gagal terhubung ke MongoDB.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMonthData(month);
  }, [month, fetchMonthData]);

  // Otomatis refresh saat kembali ke tab/HP agar data suami & istri selalu update
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        fetchMonthData(month, true);
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [month, fetchMonthData]);

  function handleWhoChange(val) {
    setWho(val);
    try {
      localStorage.setItem(WHO_STORAGE_KEY, val.trim());
    } catch {
      // ignore
    }
  }

  function handleSelectType(nextType) {
    setFormType(nextType);
    const list = CATEGORIES[nextType];
    if (!list.includes(category)) {
      setCategory(list[0]);
    }
  }

  function resetForm(targetMonth = month) {
    setEditingId(null);
    setFormType('expense');
    setCategory(CATEGORIES.expense[0]);
    setAmountInput('');
    setNote('');
    const today = getTodayDate();
    setDate(today.slice(0, 7) === targetMonth ? today : `${targetMonth}-01`);
  }

  function handleMonthChange(nextMonth) {
    if (!nextMonth) return;
    setMonth(nextMonth);
    if (!editingId) {
      const today = getTodayDate();
      setDate(today.slice(0, 7) === nextMonth ? today : `${nextMonth}-01`);
    }
  }

  async function handleSubmitTx(e) {
    e.preventDefault();
    if (saving) return;

    const amount = parseNumericInput(amountInput);
    if (amount <= 0) {
      showToast('Masukkan nominal lebih dari 0.', true);
      return;
    }
    if (!date) {
      showToast('Pilih tanggal terlebih dahulu.', true);
      return;
    }

    setSaving(true);
    const isEdit = Boolean(editingId);
    const url = isEdit ? `/api/transactions/${editingId}` : '/api/transactions';
    const method = isEdit ? 'PATCH' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: formType,
          amount,
          category,
          date,
          note: note.trim(),
          createdBy: who.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan transaksi.');

      const txMonth = date.slice(0, 7);
      resetForm(month);
      await fetchMonthData(month, true);
      if (txMonth !== month) {
        showToast(`Tersimpan di bulan ${txMonth}.`);
      } else {
        showToast(isEdit ? 'Transaksi diperbarui.' : 'Transaksi disimpan ke MongoDB.');
      }
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan transaksi.', true);
    } finally {
      setSaving(false);
    }
  }

  function handleStartEdit(tx) {
    setEditingId(tx.id);
    setFormType(tx.type);
    const list = CATEGORIES[tx.type] || CATEGORIES.expense;
    setCategory(list.includes(tx.category) ? tx.category : list[0]);
    setAmountInput(formatNumericInput(tx.amount));
    setDate(tx.date);
    setNote(tx.note || '');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function handleDelete(tx) {
    const label = tx.note ? `${tx.category} — ${tx.note}` : tx.category;
    if (!window.confirm(`Hapus transaksi "${label}" (${formatRupiah(tx.amount)})?`)) return;

    try {
      const res = await fetch(`/api/transactions/${tx.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus transaksi.');
      if (editingId === tx.id) resetForm(month);
      await fetchMonthData(month, true);
      showToast('Transaksi dihapus.');
    } catch (err) {
      showToast(err.message || 'Gagal menghapus transaksi.', true);
    }
  }

  async function handleSaveBudget(e) {
    e.preventDefault();
    if (savingBudget) return;

    const limit = parseNumericInput(budgetInput);
    setSavingBudget(true);
    try {
      const res = await fetch('/api/budget', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month, limit, updatedBy: who.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan target budget.');
      setBudgetLimit(limit);
      setShowBudgetForm(false);
      showToast(limit > 0 ? 'Target bulanan disimpan.' : 'Target bulanan dihapus.');
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan target.', true);
    } finally {
      setSavingBudget(false);
    }
  }

  async function handleExportExcel() {
    if (exporting) return;
    if (!transactions.length) {
      showToast('Belum ada data untuk di-export.', true);
      return;
    }

    setExporting(true);
    try {
      const res = await fetch(`/api/export?month=${encodeURIComponent(month)}`, {
        cache: 'no-store'
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Gagal membuat file Excel.');
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `paradisa-tracker-${month}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('File Excel (.xlsx) berhasil diunduh.');
    } catch (err) {
      showToast(err.message || 'Gagal export Excel.', true);
    } finally {
      setExporting(false);
    }
  }

  const { income, expense, balance, categoryBreakdown } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    const byCat = {};
    transactions.forEach((tx) => {
      if (tx.type === 'income') {
        inc += tx.amount;
      } else {
        exp += tx.amount;
        byCat[tx.category] = (byCat[tx.category] || 0) + tx.amount;
      }
    });
    const breakdown = Object.entries(byCat)
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total);
    return { income: inc, expense: exp, balance: inc - exp, categoryBreakdown: breakdown };
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const kw = filterSearch.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (kw) {
        const hay = `${tx.category} ${tx.note || ''} ${tx.date} ${tx.createdBy || ''}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [transactions, filterType, filterSearch]);

  const budgetPct = budgetLimit > 0 ? Math.round((expense / budgetLimit) * 100) : 0;
  const budgetRemaining = budgetLimit - expense;
  const budgetBarClass =
    budgetPct >= 100 ? 'progress-bar danger' : budgetPct >= 75 ? 'progress-bar warning' : 'progress-bar';

  return (
    <>
      {loading && <div className="sync-bar" aria-label="Memuat data" />}

      {dbError && (
        <div className="error-banner" role="alert">
          <strong>Koneksi Database:</strong> {dbError}
        </div>
      )}

      <header className="topbar">
        <div className="container topbar-inner">
          <div className="brand-inline">
            <div className="brand-badge">Rp</div>
            <div>
              <div className="title-row">
                <h1 className="app-title">Paradisa Tracker</h1>
                {!dbError && !loading && <span className="db-pill">MongoDB</span>}
              </div>
              <span className="muted small-text">1 Database Bersama</span>
            </div>
          </div>

          <div className="topbar-actions">
            <input
              type="text"
              className="who-input"
              maxLength={25}
              value={who}
              onChange={(e) => handleWhoChange(e.target.value)}
              placeholder="Nama (opsional)"
              title="Nama penginput (tersimpan di browser ini saja)"
              aria-label="Nama penginput"
            />
            <div className="month-nav" aria-label="Pilih bulan">
              <button
                type="button"
                className="icon-btn"
                title="Bulan sebelumnya"
                aria-label="Bulan sebelumnya"
                onClick={() => handleMonthChange(shiftMonth(month, -1))}
              >
                &lsaquo;
              </button>
              <input
                type="month"
                value={month}
                onChange={(e) => handleMonthChange(e.target.value)}
                aria-label="Pilih bulan"
              />
              <button
                type="button"
                className="icon-btn"
                title="Bulan berikutnya"
                aria-label="Bulan berikutnya"
                onClick={() => handleMonthChange(shiftMonth(month, 1))}
              >
                &rsaquo;
              </button>
            </div>
            {month !== getTodayMonth() && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleMonthChange(getTodayMonth())}
              >
                Bulan Ini
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="container main-content">
        {/* 3 Kartu Ringkasan */}
        <section className="summary-grid" aria-label="Ringkasan bulan ini">
          <article className="card summary-card">
            <span className="card-label">Saldo Bulan Ini</span>
            <strong
              className={`summary-value ${
                balance < 0 ? 'text-expense' : balance > 0 ? 'text-income' : ''
              }`}
            >
              {formatRupiah(balance)}
            </strong>
            <span className="muted small-text">{transactions.length} transaksi</span>
          </article>
          <article className="card summary-card">
            <span className="card-label">Total Pemasukan</span>
            <strong className="summary-value text-income">{formatRupiah(income)}</strong>
            <span className="muted small-text">Uang masuk bersama</span>
          </article>
          <article className="card summary-card">
            <span className="card-label">Total Pengeluaran</span>
            <strong className="summary-value text-expense">{formatRupiah(expense)}</strong>
            <span className="muted small-text">Uang keluar bersama</span>
          </article>
        </section>

        {/* Target Budget Bulanan */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2>Target Pengeluaran Bulanan</h2>
              <p className="muted small-text">
                {budgetLimit > 0
                  ? `${formatRupiah(expense)} dari target ${formatRupiah(budgetLimit)}`
                  : 'Belum ada target pengeluaran bulan ini.'}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setBudgetInput(budgetLimit > 0 ? formatNumericInput(budgetLimit) : '');
                setShowBudgetForm(true);
              }}
            >
              Atur Target
            </button>
          </div>

          {showBudgetForm && (
            <form className="budget-form" onSubmit={handleSaveBudget}>
              <div className="input-prefix">
                <span>Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(formatNumericInput(e.target.value))}
                  placeholder="Contoh: 5.000.000"
                  aria-label="Nominal target bulanan"
                  autoFocus
                />
              </div>
              <div className="budget-form-actions">
                <button type="submit" className="btn btn-primary btn-sm" disabled={savingBudget}>
                  {savingBudget ? 'Menyimpan...' : 'Simpan'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowBudgetForm(false)}
                >
                  Batal
                </button>
              </div>
            </form>
          )}

          {budgetLimit > 0 && (
            <div className="progress-wrap">
              <div className="progress-track">
                <div className={budgetBarClass} style={{ width: `${Math.min(budgetPct, 100)}%` }} />
              </div>
              <div className="progress-meta">
                <span>{budgetPct}% terpakai</span>
                <span>
                  {budgetRemaining >= 0
                    ? `Sisa ${formatRupiah(budgetRemaining)}`
                    : `Melebihi ${formatRupiah(Math.abs(budgetRemaining))}`}
                </span>
              </div>
            </div>
          )}
        </section>

        {/* 2 Kolom Utama */}
        <div className="dashboard-grid">
          <div className="stack-md">
            {/* Form Tambah/Edit */}
            <section className="card" ref={formRef}>
              <div className="card-header">
                <h2>{editingId ? 'Edit Transaksi' : 'Tambah Transaksi'}</h2>
                {editingId && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => resetForm(month)}
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <form className="stack-sm" onSubmit={handleSubmitTx}>
                <div className="type-toggle" role="group" aria-label="Tipe transaksi">
                  <button
                    type="button"
                    className={`type-btn expense ${formType === 'expense' ? 'active' : ''}`}
                    onClick={() => handleSelectType('expense')}
                  >
                    Pengeluaran
                  </button>
                  <button
                    type="button"
                    className={`type-btn income ${formType === 'income' ? 'active' : ''}`}
                    onClick={() => handleSelectType('income')}
                  >
                    Pemasukan
                  </button>
                </div>

                <div className="field">
                  <label htmlFor="tx-amount">Nominal (Rp)</label>
                  <div className="input-prefix">
                    <span>Rp</span>
                    <input
                      id="tx-amount"
                      type="text"
                      inputMode="numeric"
                      required
                      value={amountInput}
                      onChange={(e) => setAmountInput(formatNumericInput(e.target.value))}
                      placeholder="50.000"
                      autoComplete="off"
                    />
                  </div>
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="tx-category">Kategori</label>
                    <select
                      id="tx-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      required
                    >
                      {(CATEGORIES[formType] || CATEGORIES.expense).map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="tx-date">Tanggal</label>
                    <input
                      id="tx-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="tx-note">Catatan (opsional)</label>
                  <input
                    id="tx-note"
                    type="text"
                    maxLength={120}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Contoh: Belanja sayur, Bensin, Listrik..."
                  />
                </div>

                <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
                  {saving
                    ? editingId
                      ? 'Memperbarui...'
                      : 'Menyimpan...'
                    : editingId
                      ? 'Update Transaksi'
                      : 'Simpan Transaksi'}
                </button>
              </form>
            </section>

            {/* Pengeluaran per Kategori */}
            <section className="card">
              <div className="card-header">
                <h2>Pengeluaran per Kategori</h2>
                <span className="muted small-text">{expense > 0 ? formatRupiah(expense) : ''}</span>
              </div>
              <div className="category-list">
                {categoryBreakdown.length === 0 ? (
                  <p className="empty-text">Belum ada pengeluaran di bulan ini.</p>
                ) : (
                  categoryBreakdown.map((item, idx) => {
                    const pct = expense > 0 ? Math.round((item.total / expense) * 100) : 0;
                    return (
                      <div className="cat-item" key={item.name}>
                        <div className="cat-row">
                          <span className="cat-name">{item.name}</span>
                          <span className="muted">
                            {formatRupiah(item.total)} ({pct}%)
                          </span>
                        </div>
                        <div className="cat-track">
                          <div
                            className="cat-bar"
                            style={{
                              width: `${pct}%`,
                              background: CAT_COLORS[idx % CAT_COLORS.length]
                            }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>

          {/* Riwayat Transaksi */}
          <section className="card">
            <div className="card-header">
              <h2>Riwayat Transaksi</h2>
              <div className="history-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => fetchMonthData(month)}
                  disabled={loading}
                >
                  Refresh
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleExportExcel}
                  disabled={exporting}
                >
                  {exporting ? 'Menyiapkan...' : 'Export Excel'}
                </button>
              </div>
            </div>

            <div className="filter-bar">
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                aria-label="Filter tipe transaksi"
              >
                <option value="all">Semua Tipe</option>
                <option value="expense">Pengeluaran</option>
                <option value="income">Pemasukan</option>
              </select>
              <input
                type="search"
                value={filterSearch}
                onChange={(e) => setFilterSearch(e.target.value)}
                placeholder="Cari catatan, kategori, atau nama..."
                aria-label="Cari transaksi"
              />
            </div>

            {filteredTransactions.length === 0 ? (
              <p className="empty-text">
                {loading
                  ? 'Memuat transaksi...'
                  : transactions.length > 0
                    ? 'Tidak ada transaksi yang cocok dengan filter.'
                    : 'Belum ada transaksi untuk bulan ini.'}
              </p>
            ) : (
              <ul className="tx-list" aria-live="polite">
                {filteredTransactions.map((tx) => (
                  <li className="tx-item" key={tx.id}>
                    <div className="tx-main">
                      <div className="tx-top">
                        <span className={`tx-badge ${tx.type}`}>{tx.category}</span>
                        <span className="tx-note">
                          {tx.note || (tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran')}
                        </span>
                      </div>
                      <div className="tx-meta">
                        <span>{formatDateDisplay(tx.date)}</span>
                        {tx.createdBy && (
                          <>
                            <span>•</span>
                            <span className="tx-author">oleh {tx.createdBy}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="tx-right">
                      <span
                        className={`tx-amount ${
                          tx.type === 'income' ? 'text-income' : 'text-expense'
                        }`}
                      >
                        {tx.type === 'income' ? '+ ' : '- '}
                        {formatRupiah(tx.amount)}
                      </span>
                      <div className="tx-actions">
                        <button
                          type="button"
                          className="tx-action-btn"
                          onClick={() => handleStartEdit(tx)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="tx-action-btn delete"
                          onClick={() => handleDelete(tx)}
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>

      {toast && (
        <div className={`toast ${toast.isError ? 'error' : ''}`} role="status" aria-live="polite">
          {toast.message}
        </div>
      )}
    </>
  );
}
