'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORIES,
  QUICK_AMOUNTS,
  ROLES,
  WALLETS,
  formatCompactRupiah,
  formatDateDisplay,
  formatNumericInput,
  formatRupiah,
  getRoleMeta,
  getTodayDate,
  getTodayMonth,
  normalizeRole,
  normalizeWallet,
  parseNumericInput,
  shiftMonth
} from '@/lib/constants';
import EditTransactionModal from './components/EditTransactionModal';
import ConfirmModal from './components/ConfirmModal';
import BudgetTargetModal from './components/BudgetTargetModal';
import ChartsView from './components/ChartsView';
import CategoryBudgetView from './components/CategoryBudgetView';
import RecurringAndGoalsView from './components/RecurringAndGoalsView';

const ROLE_STORAGE_KEY = 'paradisa_active_role_v2';
const WALLET_STORAGE_KEY = 'paradisa_active_wallet_v2';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'analytics' | 'budgets' | 'planning'
  const [month, setMonth] = useState(() => getTodayMonth());

  // Data dari MongoDB
  const [transactions, setTransactions] = useState([]);
  const [budgetLimit, setBudgetLimit] = useState(0);
  const [categoryLimits, setCategoryLimits] = useState({});
  const [prevMonthSummary, setPrevMonthSummary] = useState({ income: 0, expense: 0, balance: 0 });
  const [trend, setTrend] = useState([]);
  const [recurring, setRecurring] = useState([]);
  const [goals, setGoals] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dbError, setDbError] = useState('');

  // Role aktif perangkat (Suami / Istri / Anak)
  const [activeRole, setActiveRole] = useState('Suami');

  // Form tambah transaksi
  const [formType, setFormType] = useState('expense');
  const [formRole, setFormRole] = useState('Suami');
  const [wallet, setWallet] = useState(WALLETS[0]);
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState(CATEGORIES.expense[0]);
  const [date, setDate] = useState(() => getTodayDate());
  const [note, setNote] = useState('');

  // Modal Edit, Hapus, & Target Budget
  const [editingTx, setEditingTx] = useState(null);
  const [deletingTx, setDeletingTx] = useState(null);
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Filter riwayat transaksi
  const [filterType, setFilterType] = useState('all');
  const [filterRole, setFilterRole] = useState('all');
  const [filterWallet, setFilterWallet] = useState('all');
  const [filterSearch, setFilterSearch] = useState('');

  // Toast
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, isError = false) => {
    setToast({ message, isError });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  }, []);

  useEffect(() => {
    try {
      const savedRole = localStorage.getItem(ROLE_STORAGE_KEY);
      if (savedRole) {
        const clean = normalizeRole(savedRole, 'Suami');
        setActiveRole(clean);
        setFormRole(clean);
      }
      const savedWallet = localStorage.getItem(WALLET_STORAGE_KEY);
      if (savedWallet) {
        setWallet(normalizeWallet(savedWallet));
      }
    } catch {
      // ignore storage error
    }
  }, []);

  const fetchDashboard = useCallback(async (targetMonth, silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?month=${encodeURIComponent(targetMonth)}`, {
        cache: 'no-store'
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat data.');

      setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
      setBudgetLimit(Number(data.budgetLimit || 0));
      setCategoryLimits(data.categoryLimits || {});
      setPrevMonthSummary(data.prevMonthSummary || { income: 0, expense: 0, balance: 0 });
      setTrend(Array.isArray(data.trend) ? data.trend : []);
      setRecurring(Array.isArray(data.recurring) ? data.recurring : []);
      setGoals(Array.isArray(data.goals) ? data.goals : []);
      setDbError('');
    } catch (err) {
      setDbError(err.message || 'Gagal terhubung ke MongoDB.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard(month);
  }, [month, fetchDashboard]);

  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        fetchDashboard(month, true);
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [month, fetchDashboard]);

  function handleSelectActiveRole(nextRole) {
    setActiveRole(nextRole);
    setFormRole(nextRole);
    try {
      localStorage.setItem(ROLE_STORAGE_KEY, nextRole);
    } catch {
      // ignore
    }
  }

  function handleWalletChange(nextWallet) {
    setWallet(nextWallet);
    try {
      localStorage.setItem(WALLET_STORAGE_KEY, nextWallet);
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

  function handleQuickAmount(addVal) {
    const current = parseNumericInput(amountInput);
    setAmountInput(formatNumericInput(current + addVal));
  }

  function resetAddForm(targetMonth = month) {
    setAmountInput('');
    setNote('');
    const today = getTodayDate();
    setDate(today.slice(0, 7) === targetMonth ? today : `${targetMonth}-01`);
  }

  function handleMonthChange(nextMonth) {
    if (!nextMonth) return;
    setMonth(nextMonth);
    const today = getTodayDate();
    setDate(today.slice(0, 7) === nextMonth ? today : `${nextMonth}-01`);
  }

  async function handleAddTransaction(e) {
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
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: formType,
          amount,
          category,
          date,
          note: note.trim(),
          role: formRole,
          createdBy: formRole,
          wallet
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan transaksi.');

      const txMonth = date.slice(0, 7);
      resetAddForm(month);
      await fetchDashboard(month, true);
      if (txMonth !== month) {
        showToast(`Tersimpan di bulan ${txMonth} (${formRole}).`);
      } else {
        showToast(`Transaksi (${formRole}) berhasil disimpan.`);
      }
    } catch (err) {
      showToast(err.message || 'Gagal menyimpan transaksi.', true);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(id, payload) {
    const res = await fetch(`/api/transactions/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memperbarui transaksi.');
    }
    setEditingTx(null);
    await fetchDashboard(month, true);
    showToast('Transaksi berhasil diperbarui.');
  }

  async function confirmDeleteTx() {
    if (!deletingTx) return;
    const res = await fetch(`/api/transactions/${deletingTx.id}`, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.error || 'Gagal menghapus transaksi.', true);
      throw new Error(data.error || 'Gagal menghapus transaksi.');
    }
    await fetchDashboard(month, true);
    showToast('Transaksi berhasil dihapus.');
  }

  async function handleSaveBudgetLimit(limit) {
    const res = await fetch('/api/budget', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ month, limit, updatedBy: activeRole })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menyimpan target budget.');
    setBudgetLimit(limit);
    showToast(limit > 0 ? 'Target bulanan disimpan.' : 'Target bulanan dihapus.');
  }

  async function handleExportExcel() {
    if (exporting) return;
    if (!transactions.length && !goals.length) {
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
      showToast('Laporan Excel (4 sheet) berhasil diunduh.');
    } catch (err) {
      showToast(err.message || 'Gagal export Excel.', true);
    } finally {
      setExporting(false);
    }
  }

  /* ==================== COMPUTED METRICS ==================== */

  const metrics = useMemo(() => {
    let income = 0;
    let expense = 0;
    const byCat = {};
    const byRole = {};
    ROLES.forEach((r) => {
      byRole[r.id] = { ...r, income: 0, expense: 0, count: 0 };
    });

    transactions.forEach((tx) => {
      const rKey = byRole[tx.role] ? tx.role : 'Suami';
      byRole[rKey].count += 1;
      if (tx.type === 'income') {
        income += tx.amount;
        byRole[rKey].income += tx.amount;
      } else {
        expense += tx.amount;
        byRole[rKey].expense += tx.amount;
        byCat[tx.category] = (byCat[tx.category] || 0) + tx.amount;
      }
    });

    const [y, m] = month.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const isCurrentMonth = month === getTodayMonth();
    const elapsedDays = isCurrentMonth ? Math.max(1, new Date().getDate()) : daysInMonth;
    const remainingDays = isCurrentMonth ? Math.max(1, daysInMonth - elapsedDays + 1) : 0;

    const avgDailyExpense = Math.round(expense / elapsedDays);
    const projectedExpense = isCurrentMonth ? avgDailyExpense * daysInMonth : expense;

    const overBudgetCats = Object.entries(categoryLimits)
      .filter(([cat, lim]) => lim > 0 && (byCat[cat] || 0) > lim)
      .map(([cat]) => cat);

    const loggedRecSet = new Set(transactions.map((t) => t.recurringId).filter(Boolean));
    const pendingRecurringCount = recurring.filter((r) => !loggedRecSet.has(r.id)).length;

    return {
      income,
      expense,
      balance: income - expense,
      roleSummary: Object.values(byRole),
      avgDailyExpense,
      projectedExpense,
      isCurrentMonth,
      remainingDays,
      overBudgetCats,
      pendingRecurringCount
    };
  }, [transactions, month, categoryLimits, recurring]);

  const filteredTransactions = useMemo(() => {
    const kw = filterSearch.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (filterRole !== 'all' && tx.role !== filterRole) return false;
      if (filterWallet !== 'all' && tx.wallet !== filterWallet) return false;
      if (kw) {
        const hay = `${tx.category} ${tx.note || ''} ${tx.date} ${tx.role} ${tx.wallet}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [transactions, filterType, filterRole, filterWallet, filterSearch]);

  const budgetPct = budgetLimit > 0 ? Math.round((metrics.expense / budgetLimit) * 100) : 0;
  const budgetRemaining = budgetLimit - metrics.expense;
  const safeDailyBudget =
    metrics.isCurrentMonth && budgetLimit > 0 && budgetRemaining > 0
      ? Math.floor(budgetRemaining / metrics.remainingDays)
      : 0;

  function renderDelta(current, previous, invertColor = false) {
    if (!previous) return null;
    const diff = current - previous;
    if (diff === 0) return <span className="delta-pill">Sama dgn bln lalu</span>;
    const pct = Math.round((Math.abs(diff) / Math.abs(previous)) * 100);
    const isUp = diff > 0;
    const isGood = invertColor ? !isUp : isUp;
    return (
      <span className={`delta-pill ${isGood ? 'good' : 'bad'}`}>
        {isUp ? '▲' : '▼'} {pct}% vs bln lalu
      </span>
    );
  }

  return (
    <>
      {loading && <div className="sync-bar" aria-label="Memuat data" />}

      {dbError && (
        <div className="error-banner" role="alert">
          <strong>Koneksi Database:</strong> {dbError}
        </div>
      )}

      {/* Header */}
      <header className="topbar">
        <div className="container topbar-inner">
          <div className="brand-inline">
            <div className="brand-badge">Rp</div>
            <div>
              <div className="title-row">
                <h1 className="app-title">Paradisa Tracker</h1>
                {!dbError && !loading && <span className="db-pill">MongoDB</span>}
              </div>
              <span className="muted small-text">Keuangan Keluarga Bersama</span>
            </div>
          </div>

          <div className="topbar-actions">
            {/* Switcher Role Aktif (Suami / Istri / Anak) */}
            <div className="header-role-switch" role="group" aria-label="Role aktif di perangkat ini">
              {ROLES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={`header-role-btn ${activeRole === r.id ? 'active' : ''}`}
                  style={
                    activeRole === r.id
                      ? { background: r.soft, color: r.color, borderColor: r.color }
                      : undefined
                  }
                  onClick={() => handleSelectActiveRole(r.id)}
                  title={`Isi otomatis sebagai ${r.label}`}
                >
                  {r.label}
                </button>
              ))}
            </div>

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

        {/* Tab Navigasi */}
        <nav className="container nav-tabs" aria-label="Menu utama">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            Ringkasan & Input
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'analytics' ? 'active' : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            Analitik & Grafik
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'budgets' ? 'active' : ''}`}
            onClick={() => setActiveTab('budgets')}
          >
            Budget Kategori
            {metrics.overBudgetCats.length > 0 && (
              <span className="nav-badge danger">{metrics.overBudgetCats.length}</span>
            )}
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'planning' ? 'active' : ''}`}
            onClick={() => setActiveTab('planning')}
          >
            Rutin & Tabungan
            {metrics.pendingRecurringCount > 0 && (
              <span className="nav-badge">{metrics.pendingRecurringCount}</span>
            )}
          </button>
        </nav>
      </header>

      <main className="container main-content">
        {/* ==================== TAB 1: RINGKASAN & INPUT ==================== */}
        {activeTab === 'overview' && (
          <>
            {/* Peringatan kategori over budget */}
            {metrics.overBudgetCats.length > 0 && (
              <div className="alert-strip">
                <span>
                  <strong>Perhatian Budget:</strong> Kategori{' '}
                  <strong>{metrics.overBudgetCats.join(', ')}</strong> sudah melebihi batas bulan ini.
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={() => setActiveTab('budgets')}
                >
                  Lihat Detail
                </button>
              </div>
            )}

            {/* 4 Kartu KPI */}
            <section className="kpi-grid" aria-label="Ringkasan keuangan">
              <article className="card summary-card">
                <span className="card-label">Saldo Bulan Ini</span>
                <strong
                  className={`summary-value ${
                    metrics.balance < 0 ? 'text-expense' : metrics.balance > 0 ? 'text-income' : ''
                  }`}
                >
                  {formatRupiah(metrics.balance)}
                </strong>
                <div className="kpi-foot">
                  <span className="muted small-text">{transactions.length} transaksi</span>
                  {renderDelta(metrics.balance, prevMonthSummary.balance, false)}
                </div>
              </article>

              <article className="card summary-card">
                <span className="card-label">Total Pemasukan</span>
                <strong className="summary-value text-income">{formatRupiah(metrics.income)}</strong>
                <div className="kpi-foot">
                  <span className="muted small-text">Bulan lalu: {formatCompactRupiah(prevMonthSummary.income)}</span>
                  {renderDelta(metrics.income, prevMonthSummary.income, false)}
                </div>
              </article>

              <article className="card summary-card">
                <span className="card-label">Total Pengeluaran</span>
                <strong className="summary-value text-expense">{formatRupiah(metrics.expense)}</strong>
                <div className="kpi-foot">
                  <span className="muted small-text">Bulan lalu: {formatCompactRupiah(prevMonthSummary.expense)}</span>
                  {renderDelta(metrics.expense, prevMonthSummary.expense, true)}
                </div>
              </article>

              <article className="card summary-card">
                <span className="card-label">Rata-rata / Hari</span>
                <strong className="summary-value">{formatRupiah(metrics.avgDailyExpense)}</strong>
                <span className="muted small-text">
                  {metrics.isCurrentMonth
                    ? `Estimasi akhir bln: ${formatCompactRupiah(metrics.projectedExpense)}`
                    : `Total ${month}`}
                </span>
              </article>
            </section>

            {/* Target Budget Bulanan */}
            <section className="card">
              <div className="card-header">
                <div>
                  <h2>Target Pengeluaran Bulanan</h2>
                  <p className="muted small-text">
                    {budgetLimit > 0
                      ? `${formatRupiah(metrics.expense)} dari target ${formatRupiah(budgetLimit)}`
                      : 'Atur target bulanan agar aplikasi bisa menghitung batas belanja harian yang aman.'}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowBudgetModal(true)}
                >
                  Atur Target
                </button>
              </div>

              {budgetLimit > 0 && (
                <div className="progress-wrap">
                  <div className="progress-track">
                    <div
                      className={`progress-bar ${
                        budgetPct >= 100 ? 'danger' : budgetPct >= 75 ? 'warning' : ''
                      }`}
                      style={{ width: `${Math.min(budgetPct, 100)}%` }}
                    />
                  </div>
                  <div className="progress-meta">
                    <span>{budgetPct}% terpakai</span>
                    <span>
                      {budgetRemaining >= 0
                        ? `Sisa ${formatRupiah(budgetRemaining)}${
                            safeDailyBudget > 0
                              ? ` • Aman ${formatRupiah(safeDailyBudget)}/hari (${metrics.remainingDays} hr)`
                              : ''
                          }`
                        : `Melebihi ${formatRupiah(Math.abs(budgetRemaining))}`}
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* 2 Kolom: Form Input + Role Ringkas | Riwayat Transaksi */}
            <div className="dashboard-grid">
              <div className="stack-md">
                {/* Form Tambah Transaksi */}
                <section className="card">
                  <div className="card-header">
                    <h2>Tambah Transaksi</h2>
                    <span className="muted small-text">Cepat & real-time</span>
                  </div>

                  <form className="stack-sm" onSubmit={handleAddTransaction}>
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
                      <label>Diisi oleh (Role)</label>
                      <div className="role-selector" role="group" aria-label="Pilih role penginput">
                        {ROLES.map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            className={`role-chip ${formRole === r.id ? 'active' : ''}`}
                            style={
                              formRole === r.id
                                ? { background: r.soft, borderColor: r.color, color: r.color }
                                : undefined
                            }
                            onClick={() => setFormRole(r.id)}
                          >
                            {r.label}
                          </button>
                        ))}
                      </div>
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
                      <div className="quick-amounts" aria-label="Tambah nominal cepat">
                        {QUICK_AMOUNTS.map((val) => (
                          <button
                            key={val}
                            type="button"
                            className="quick-chip"
                            onClick={() => handleQuickAmount(val)}
                          >
                            +{formatCompactRupiah(val)}
                          </button>
                        ))}
                        {amountInput && (
                          <button
                            type="button"
                            className="quick-chip clear"
                            onClick={() => setAmountInput('')}
                          >
                            Reset
                          </button>
                        )}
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
                        <label htmlFor="tx-wallet">Dompet / Metode</label>
                        <select
                          id="tx-wallet"
                          value={wallet}
                          onChange={(e) => handleWalletChange(e.target.value)}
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
                        <label htmlFor="tx-date">Tanggal</label>
                        <input
                          id="tx-date"
                          type="date"
                          value={date}
                          onChange={(e) => setDate(e.target.value)}
                          required
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="tx-note">Catatan</label>
                        <input
                          id="tx-note"
                          type="text"
                          maxLength={140}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="Contoh: Sayur, Bensin, Jajan..."
                        />
                      </div>
                    </div>

                    <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
                      {saving ? 'Menyimpan...' : `Simpan sebagai ${formRole}`}
                    </button>
                  </form>
                </section>

                {/* Ringkas per Anggota Keluarga */}
                <section className="card">
                  <div className="card-header">
                    <h2>Pengeluaran per Anggota</h2>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => setActiveTab('analytics')}
                    >
                      Detail Grafik &rsaquo;
                    </button>
                  </div>
                  <div className="category-list">
                    {metrics.roleSummary.map((r) => {
                      const pct =
                        metrics.expense > 0 ? Math.round((r.expense / metrics.expense) * 100) : 0;
                      return (
                        <div className="cat-item" key={r.id}>
                          <div className="cat-row">
                            <span className="tx-top">
                              <span
                                className="role-pill tiny"
                                style={{
                                  background: r.soft,
                                  color: r.color,
                                  borderColor: r.border
                                }}
                              >
                                {r.label}
                              </span>
                              <span className="muted small-text">{r.count}x</span>
                            </span>
                            <span className="cat-name">
                              {formatRupiah(r.expense)} ({pct}%)
                            </span>
                          </div>
                          <div className="cat-track">
                            <div
                              className="cat-bar"
                              style={{ width: `${pct}%`, background: r.color }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* Riwayat Transaksi */}
              <section className="card">
                <div className="card-header">
                  <div>
                    <h2>Riwayat Transaksi</h2>
                    <span className="muted small-text">
                      Menampilkan {filteredTransactions.length} dari {transactions.length} transaksi
                    </span>
                  </div>
                  <div className="history-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => fetchDashboard(month)}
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

                {/* Filter Multi-Dimensi */}
                <div className="filter-grid">
                  <select
                    value={filterRole}
                    onChange={(e) => setFilterRole(e.target.value)}
                    aria-label="Filter role anggota"
                  >
                    <option value="all">Semua Role</option>
                    {ROLES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>

                  <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                    aria-label="Filter tipe transaksi"
                  >
                    <option value="all">Semua Tipe</option>
                    <option value="expense">Pengeluaran</option>
                    <option value="income">Pemasukan</option>
                  </select>

                  <select
                    value={filterWallet}
                    onChange={(e) => setFilterWallet(e.target.value)}
                    aria-label="Filter dompet"
                  >
                    <option value="all">Semua Dompet</option>
                    {WALLETS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>

                  <input
                    type="search"
                    value={filterSearch}
                    onChange={(e) => setFilterSearch(e.target.value)}
                    placeholder="Cari catatan / kategori..."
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
                    {filteredTransactions.map((tx) => {
                      const roleMeta = getRoleMeta(tx.role);
                      return (
                        <li className="tx-item" key={tx.id}>
                          <div className="tx-main">
                            <div className="tx-top">
                              <span
                                className="role-pill tiny"
                                style={{
                                  background: roleMeta.soft,
                                  color: roleMeta.color,
                                  borderColor: roleMeta.border
                                }}
                              >
                                {roleMeta.label}
                              </span>
                              <span className={`tx-badge ${tx.type}`}>{tx.category}</span>
                              <span className="tx-note">
                                {tx.note || (tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran')}
                              </span>
                            </div>
                            <div className="tx-meta">
                              <span>{formatDateDisplay(tx.date)}</span>
                              <span>•</span>
                              <span>{tx.wallet}</span>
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
                                className="tx-action-btn edit"
                                onClick={() => setEditingTx(tx)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="tx-action-btn delete"
                                onClick={() => setDeletingTx(tx)}
                              >
                                Hapus
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}

        {/* ==================== TAB 2: ANALITIK & GRAFIK ==================== */}
        {activeTab === 'analytics' && (
          <ChartsView month={month} transactions={transactions} trend={trend} />
        )}

        {/* ==================== TAB 3: BUDGET KATEGORI ==================== */}
        {activeTab === 'budgets' && (
          <CategoryBudgetView
            month={month}
            transactions={transactions}
            budgetLimit={budgetLimit}
            categoryLimits={categoryLimits}
            activeRole={activeRole}
            onSaved={() => fetchDashboard(month, true)}
            showToast={showToast}
          />
        )}

        {/* ==================== TAB 4: RUTIN & TABUNGAN ==================== */}
        {activeTab === 'planning' && (
          <RecurringAndGoalsView
            month={month}
            transactions={transactions}
            recurring={recurring}
            goals={goals}
            activeRole={activeRole}
            onChanged={() => fetchDashboard(month, true)}
            showToast={showToast}
          />
        )}
      </main>

      {/* Modal Edit Transaksi */}
      {editingTx && (
        <EditTransactionModal
          transaction={editingTx}
          onClose={() => setEditingTx(null)}
          onSave={handleSaveEdit}
        />
      )}

      {/* Modal Konfirmasi Hapus Transaksi */}
      {deletingTx && (
        <ConfirmModal
          title="Hapus Transaksi?"
          description="Transaksi yang dihapus akan langsung hilang dari database bersama dan tidak bisa dikembalikan."
          details={[
            { label: 'Role', value: deletingTx.role },
            { label: 'Kategori', value: deletingTx.category },
            { label: 'Catatan', value: deletingTx.note || '-' },
            { label: 'Tanggal & Dompet', value: `${formatDateDisplay(deletingTx.date)} • ${deletingTx.wallet}` },
            {
              label: 'Nominal',
              value: `${deletingTx.type === 'income' ? '+' : '-'} ${formatRupiah(deletingTx.amount)}`,
              className: deletingTx.type === 'income' ? 'text-income' : 'text-expense'
            }
          ]}
          confirmLabel="Ya, Hapus"
          onConfirm={confirmDeleteTx}
          onClose={() => setDeletingTx(null)}
        />
      )}

      {/* Modal Target Budget Bulanan */}
      {showBudgetModal && (
        <BudgetTargetModal
          month={month}
          currentLimit={budgetLimit}
          onSave={handleSaveBudgetLimit}
          onClose={() => setShowBudgetModal(false)}
        />
      )}

      {/* Toast Notifikasi Modern */}
      {toast && (
        <div className={`toast ${toast.isError ? 'error' : 'success'}`} role="status" aria-live="polite">
          <span className="toast-icon" aria-hidden="true">
            {toast.isError ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </span>
          <span className="toast-msg">{toast.message}</span>
          <button
            type="button"
            className="toast-close"
            aria-label="Tutup notifikasi"
            onClick={() => setToast(null)}
          >
            &times;
          </button>
        </div>
      )}
    </>
  );
}
