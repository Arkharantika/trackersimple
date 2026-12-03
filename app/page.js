'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORIES,
  QUICK_AMOUNTS,
  ROLES,
  WALLETS,
  countDaysInclusive,
  formatCompactRupiah,
  formatDateDisplay,
  formatNumericInput,
  formatRupiah,
  getCurrentCycleMonth,
  getCycleDateRange,
  getMonthDateRange,
  getMonthFullLabel,
  getRoleMeta,
  getTodayDate,
  getTodayMonth,
  normalizeCycleStartDay,
  normalizeRole,
  normalizeWallet,
  parseDateParts,
  parseNumericInput,
  shiftDateDays,
  shiftMonth
} from '@/lib/constants';
import EditTransactionModal from './components/EditTransactionModal';
import ConfirmModal from './components/ConfirmModal';
import BudgetTargetModal from './components/BudgetTargetModal';
import SettingsModal from './components/SettingsModal';
import ChartsView from './components/ChartsView';
import CategoryBudgetView from './components/CategoryBudgetView';
import RecurringAndGoalsView from './components/RecurringAndGoalsView';

const ROLE_STORAGE_KEY = 'paradisa_active_role_v2';
const WALLET_STORAGE_KEY = 'paradisa_active_wallet_v2';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'analytics' | 'budgets' | 'planning'
  const [month, setMonth] = useState(() => getTodayMonth());
  const [cycleStartDay, setCycleStartDay] = useState(1);
  const [rangeMode, setRangeMode] = useState('month'); // 'month' | 'custom' | 'all'
  const [activePreset, setActivePreset] = useState('month'); // 'month' | '7d' | '30d' | 'all' | 'custom'
  const [rangeStart, setRangeStart] = useState(() => getMonthDateRange(getTodayMonth()).startDate);
  const [rangeEnd, setRangeEnd] = useState(() => getMonthDateRange(getTodayMonth()).endDate);
  const hasUserPickedMonthRef = useRef(false);

  // Data dari MongoDB
  const [transactions, setTransactions] = useState([]); // sesuai periode ringkasan (bulan / rentang tanggal / semua)
  const [monthTransactions, setMonthTransactions] = useState([]); // khusus bulan terpilih (untuk budget kategori & rutin)
  const [feedTransactions, setFeedTransactions] = useState([]); // lintas bulan untuk scroll fleksibel
  const [feedTotal, setFeedTotal] = useState(0);
  const [feedHasMore, setFeedHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [historyScope, setHistoryScope] = useState('all'); // 'all' (scroll lintas bulan) | 'month' (hanya bulan terpilih)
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

  // Modal Edit, Hapus, Target Budget, & Pengaturan Awal Bulan
  const [editingTx, setEditingTx] = useState(null);
  const [deletingTx, setDeletingTx] = useState(null);
  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Filter riwayat transaksi
  const [filterType, setFilterType] = useState('all');
  const [filterRole, setFilterRole] = useState('all');
  const [filterWallet, setFilterWallet] = useState('all');
  const [filterSearch, setFilterSearch] = useState('');

  // Toast & Refs
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const feedScrollRef = useRef(null);
  const loadMoreRef = useRef(null);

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

  const fetchDashboard = useCallback(
    async (
      opts = {},
      silent = false
    ) => {
      const targetMonth = opts.month ?? month;
      const targetMode = opts.rangeMode ?? rangeMode;
      const targetStart = opts.startDate ?? rangeStart;
      const targetEnd = opts.endDate ?? rangeEnd;

      const params = new URLSearchParams({
        rangeMode: targetMode
      });
      if (hasUserPickedMonthRef.current || opts.month) {
        params.set('month', targetMonth);
      }
      if (targetMode === 'custom' && targetStart && targetEnd) {
        params.set('startDate', targetStart);
        params.set('endDate', targetEnd);
      }

      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/dashboard?${params.toString()}`, {
          cache: 'no-store'
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Gagal memuat data.');

        const serverCycleDay = normalizeCycleStartDay(data.cycleStartDay);
        setCycleStartDay(serverCycleDay);
        if (data.month && data.month !== month && !hasUserPickedMonthRef.current) {
          setMonth(data.month);
        }
        if (targetMode === 'month' && data.cycleRange) {
          setRangeStart(data.cycleRange.startDate);
          setRangeEnd(data.cycleRange.endDate);
        }

        setTransactions(Array.isArray(data.transactions) ? data.transactions : []);
        setMonthTransactions(
          Array.isArray(data.monthTransactions)
            ? data.monthTransactions
            : Array.isArray(data.transactions)
              ? data.transactions
              : []
        );
        setFeedTransactions(Array.isArray(data.feedTransactions) ? data.feedTransactions : []);
        setFeedTotal(Number(data.feedTotal || 0));
        setFeedHasMore(Boolean(data.feedHasMore));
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
    },
    [month, rangeMode, rangeStart, rangeEnd]
  );

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        fetchDashboard({}, true);
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [fetchDashboard]);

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
    hasUserPickedMonthRef.current = true;
    setMonth(nextMonth);
    setRangeMode('month');
    setActivePreset('month');
    const cr = getCycleDateRange(nextMonth, cycleStartDay);
    setRangeStart(cr.startDate);
    setRangeEnd(cr.endDate);
    const today = getTodayDate();
    setDate(today >= cr.startDate && today <= cr.endDate ? today : cr.startDate);
  }

  async function handleSaveCycleStartDay(newDay) {
    const cleanDay = normalizeCycleStartDay(newDay);
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cycleStartDay: cleanDay, updatedBy: activeRole })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal menyimpan pengaturan awal bulan.');

    const nextActiveMonth = getCurrentCycleMonth(cleanDay);
    const nextRange = getCycleDateRange(nextActiveMonth, cleanDay);
    hasUserPickedMonthRef.current = true;
    setCycleStartDay(cleanDay);
    setMonth(nextActiveMonth);
    setRangeMode('month');
    setActivePreset('month');
    setRangeStart(nextRange.startDate);
    setRangeEnd(nextRange.endDate);
    await fetchDashboard(
      { month: nextActiveMonth, rangeMode: 'month', startDate: nextRange.startDate, endDate: nextRange.endDate },
      true
    );
    showToast(`Awal bulan diatur ke tanggal ${cleanDay} (${formatDateDisplay(nextRange.startDate)} – ${formatDateDisplay(nextRange.endDate)}).`);
  }

  function handleSelectPeriodPreset(preset) {
    setActivePreset(preset);
    const today = getTodayDate();
    if (preset === 'month') {
      const cr = getCycleDateRange(month, cycleStartDay);
      setRangeMode('month');
      setRangeStart(cr.startDate);
      setRangeEnd(cr.endDate);
      return;
    }
    if (preset === '7d') {
      setRangeMode('custom');
      setRangeStart(shiftDateDays(today, -6));
      setRangeEnd(today);
      return;
    }
    if (preset === '30d') {
      setRangeMode('custom');
      setRangeStart(shiftDateDays(today, -29));
      setRangeEnd(today);
      return;
    }
    if (preset === 'all') {
      setRangeMode('all');
    }
  }

  function handleRangeStartChange(val) {
    if (!val) return;
    setRangeMode('custom');
    setActivePreset('custom');
    setRangeStart(val);
    if (rangeEnd && val > rangeEnd) {
      setRangeEnd(val);
    }
  }

  function handleRangeEndChange(val) {
    if (!val) return;
    setRangeMode('custom');
    setActivePreset('custom');
    setRangeEnd(val);
    if (rangeStart && val < rangeStart) {
      setRangeStart(val);
    }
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
      await fetchDashboard({}, true);
      if (rangeMode === 'month' && txMonth !== month) {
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
    await fetchDashboard({}, true);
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
    await fetchDashboard({}, true);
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
      const params = new URLSearchParams({ month, rangeMode });
      let fileSuffix = month;
      if (rangeMode === 'all') {
        fileSuffix = 'semua-waktu';
      } else if (rangeMode === 'custom' && rangeStart && rangeEnd) {
        params.set('startDate', rangeStart);
        params.set('endDate', rangeEnd);
        fileSuffix = `${rangeStart}_sd_${rangeEnd}`;
      }

      const res = await fetch(`/api/export?${params.toString()}`, {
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
      a.download = `paradisa-tracker-${fileSuffix}.xlsx`;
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

  const cycleRange = useMemo(
    () => getCycleDateRange(month, cycleStartDay),
    [month, cycleStartDay]
  );

  const periodLabel = useMemo(() => {
    if (rangeMode === 'all') return 'Semua Waktu';
    if (rangeMode === 'custom' && rangeStart && rangeEnd) {
      return `${formatDateDisplay(rangeStart)} – ${formatDateDisplay(rangeEnd)}`;
    }
    if (cycleStartDay > 1) {
      return `${getMonthFullLabel(month)} (${formatDateDisplay(cycleRange.startDate)} – ${formatDateDisplay(cycleRange.endDate)})`;
    }
    return getMonthFullLabel(month);
  }, [rangeMode, rangeStart, rangeEnd, month, cycleStartDay, cycleRange]);

  const metrics = useMemo(() => {
    let income = 0;
    let expense = 0;
    const byCatMonth = {};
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
      }
    });

    monthTransactions.forEach((tx) => {
      if (tx.type === 'expense') {
        byCatMonth[tx.category] = (byCatMonth[tx.category] || 0) + tx.amount;
      }
    });

    const todayStr = getTodayDate();
    const isCurrentMonth =
      rangeMode === 'month' && todayStr >= cycleRange.startDate && todayStr <= cycleRange.endDate;

    let totalRangeDays = countDaysInclusive(cycleRange.startDate, cycleRange.endDate);
    let elapsedDays = totalRangeDays;
    let remainingDays = 0;

    if (rangeMode === 'month') {
      elapsedDays = isCurrentMonth
        ? countDaysInclusive(cycleRange.startDate, todayStr)
        : totalRangeDays;
      remainingDays = isCurrentMonth
        ? countDaysInclusive(todayStr, cycleRange.endDate)
        : 0;
    } else if (rangeMode === 'custom' && rangeStart && rangeEnd) {
      totalRangeDays = countDaysInclusive(rangeStart, rangeEnd);
      const effectiveEnd = rangeEnd > todayStr && rangeStart <= todayStr ? todayStr : rangeEnd;
      elapsedDays = countDaysInclusive(rangeStart, effectiveEnd);
      remainingDays = rangeEnd >= todayStr ? countDaysInclusive(todayStr, rangeEnd) : 0;
    } else if (rangeMode === 'all') {
      const dates = transactions.map((t) => t.date).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
      elapsedDays = dates.length >= 2 ? countDaysInclusive(dates[0], dates[dates.length - 1]) : 1;
      totalRangeDays = elapsedDays;
    }

    const avgDailyExpense = Math.round(expense / Math.max(1, elapsedDays));
    const projectedExpense = isCurrentMonth ? avgDailyExpense * totalRangeDays : expense;

    const overBudgetCats = Object.entries(categoryLimits)
      .filter(([cat, lim]) => lim > 0 && (byCatMonth[cat] || 0) > lim)
      .map(([cat]) => cat);

    const loggedRecSet = new Set(monthTransactions.map((t) => t.recurringId).filter(Boolean));
    const pendingRecurringCount = recurring.filter((r) => !loggedRecSet.has(r.id)).length;

    return {
      income,
      expense,
      balance: income - expense,
      roleSummary: Object.values(byRole),
      avgDailyExpense,
      projectedExpense,
      elapsedDays,
      totalRangeDays,
      isCurrentMonth,
      remainingDays,
      overBudgetCats,
      pendingRecurringCount
    };
  }, [transactions, monthTransactions, month, rangeMode, rangeStart, rangeEnd, cycleRange, categoryLimits, recurring]);

  const loadMoreFeed = useCallback(async () => {
    if (loadingMore || !feedHasMore || historyScope !== 'all') return;
    setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/transactions?scope=all&skip=${feedTransactions.length}&limit=80`,
        { cache: 'no-store' }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal memuat transaksi lainnya.');
      const nextItems = Array.isArray(data.transactions) ? data.transactions : [];
      setFeedTransactions((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        const merged = [...prev];
        nextItems.forEach((item) => {
          if (!seen.has(item.id)) merged.push(item);
        });
        return merged;
      });
      setFeedTotal(Number(data.total || 0));
      setFeedHasMore(Boolean(data.hasMore));
    } catch (err) {
      showToast(err.message || 'Gagal memuat transaksi lebih lama.', true);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, feedHasMore, historyScope, feedTransactions.length, showToast]);

  // Auto-load saat scroll mendekati bagian bawah daftar lintas bulan
  useEffect(() => {
    const sentinel = loadMoreRef.current;
    if (!sentinel || historyScope !== 'all' || !feedHasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0] && entries[0].isIntersecting) {
          loadMoreFeed();
        }
      },
      { root: feedScrollRef.current, rootMargin: '120px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [historyScope, feedHasMore, loadMoreFeed]);

  const historySource = historyScope === 'all' ? feedTransactions : transactions;

  const filteredTransactions = useMemo(() => {
    const kw = filterSearch.trim().toLowerCase();
    return historySource.filter((tx) => {
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (filterRole !== 'all' && tx.role !== filterRole) return false;
      if (filterWallet !== 'all' && tx.wallet !== filterWallet) return false;
      if (kw) {
        const hay = `${tx.category} ${tx.note || ''} ${tx.date} ${tx.role} ${tx.wallet} ${getMonthFullLabel(tx.month)}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }, [historySource, filterType, filterRole, filterWallet, filterSearch]);

  const groupedHistory = useMemo(() => {
    const groups = [];
    const byMonth = new Map();
    filteredTransactions.forEach((tx) => {
      const mKey = tx.month || (tx.date ? tx.date.slice(0, 7) : 'Lainnya');
      if (!byMonth.has(mKey)) {
        const g = { month: mKey, label: getMonthFullLabel(mKey), items: [], income: 0, expense: 0 };
        byMonth.set(mKey, g);
        groups.push(g);
      }
      const g = byMonth.get(mKey);
      g.items.push(tx);
      if (tx.type === 'income') g.income += tx.amount;
      else g.expense += tx.amount;
    });
    return groups;
  }, [filteredTransactions]);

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

            {month !== getCurrentCycleMonth(cycleStartDay) && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleMonthChange(getCurrentCycleMonth(cycleStartDay))}
              >
                Bulan Ini
              </button>
            )}

            <button
              type="button"
              className={`btn btn-secondary btn-sm settings-btn ${cycleStartDay > 1 ? 'custom-cycle' : ''}`}
              onClick={() => setShowSettingsModal(true)}
              title="Atur tanggal mulai siklus bulanan (mis. tanggal gajian)"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              <span>Awal Tgl {cycleStartDay}</span>
            </button>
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

            {/* Filter Periode & Rentang Tanggal untuk Ringkasan */}
            <section className="card period-card" aria-label="Filter periode ringkasan">
              <div className="period-row">
                <div className="period-presets" role="group" aria-label="Preset periode">
                  <button
                    type="button"
                    className={`period-chip ${activePreset === 'month' ? 'active' : ''}`}
                    onClick={() => handleSelectPeriodPreset('month')}
                  >
                    {getMonthFullLabel(month)}
                    {cycleStartDay > 1 ? ` (Tgl ${cycleStartDay})` : ''}
                  </button>
                  <button
                    type="button"
                    className={`period-chip ${activePreset === '7d' ? 'active' : ''}`}
                    onClick={() => handleSelectPeriodPreset('7d')}
                  >
                    7 Hari
                  </button>
                  <button
                    type="button"
                    className={`period-chip ${activePreset === '30d' ? 'active' : ''}`}
                    onClick={() => handleSelectPeriodPreset('30d')}
                  >
                    30 Hari
                  </button>
                  <button
                    type="button"
                    className={`period-chip ${activePreset === 'all' ? 'active' : ''}`}
                    onClick={() => handleSelectPeriodPreset('all')}
                  >
                    Semua Waktu
                  </button>
                </div>

                <div className="period-dates">
                  <label className="period-date-field">
                    <span>Dari</span>
                    <input
                      type="date"
                      value={rangeMode === 'all' ? '' : rangeStart}
                      onChange={(e) => handleRangeStartChange(e.target.value)}
                      aria-label="Dari tanggal"
                    />
                  </label>
                  <span className="muted small-text">s/d</span>
                  <label className="period-date-field">
                    <span>Sampai</span>
                    <input
                      type="date"
                      value={rangeMode === 'all' ? '' : rangeEnd}
                      onChange={(e) => handleRangeEndChange(e.target.value)}
                      aria-label="Sampai tanggal"
                    />
                  </label>
                </div>
              </div>
            </section>

            {/* 4 Kartu KPI */}
            <section className="kpi-grid" aria-label="Ringkasan keuangan">
              <article className="card summary-card">
                <span className="card-label">
                  {rangeMode === 'month'
                    ? 'Saldo Bulan Ini'
                    : rangeMode === 'all'
                      ? 'Total Saldo Keseluruhan'
                      : 'Saldo Periode'}
                </span>
                <strong
                  className={`summary-value ${
                    metrics.balance < 0 ? 'text-expense' : metrics.balance > 0 ? 'text-income' : ''
                  }`}
                >
                  {formatRupiah(metrics.balance)}
                </strong>
                <div className="kpi-foot">
                  <span className="muted small-text">{transactions.length} transaksi</span>
                  {rangeMode !== 'all' && renderDelta(metrics.balance, prevMonthSummary.balance, false)}
                </div>
              </article>

              <article className="card summary-card">
                <span className="card-label">Total Pemasukan</span>
                <strong className="summary-value text-income">{formatRupiah(metrics.income)}</strong>
                <div className="kpi-foot">
                  <span className="muted small-text">
                    {rangeMode === 'all'
                      ? 'Akumulasi semua waktu'
                      : `${rangeMode === 'month' ? 'Bulan lalu' : 'Periode lalu'}: ${formatCompactRupiah(prevMonthSummary.income)}`}
                  </span>
                  {rangeMode !== 'all' && renderDelta(metrics.income, prevMonthSummary.income, false)}
                </div>
              </article>

              <article className="card summary-card">
                <span className="card-label">Total Pengeluaran</span>
                <strong className="summary-value text-expense">{formatRupiah(metrics.expense)}</strong>
                <div className="kpi-foot">
                  <span className="muted small-text">
                    {rangeMode === 'all'
                      ? 'Akumulasi semua waktu'
                      : `${rangeMode === 'month' ? 'Bulan lalu' : 'Periode lalu'}: ${formatCompactRupiah(prevMonthSummary.expense)}`}
                  </span>
                  {rangeMode !== 'all' && renderDelta(metrics.expense, prevMonthSummary.expense, true)}
                </div>
              </article>

              <article className="card summary-card">
                <span className="card-label">Rata-rata / Hari</span>
                <strong className="summary-value">{formatRupiah(metrics.avgDailyExpense)}</strong>
                <span className="muted small-text">
                  {metrics.isCurrentMonth
                    ? `Estimasi akhir bln: ${formatCompactRupiah(metrics.projectedExpense)}`
                    : `Rentang ${metrics.elapsedDays} hari (${periodLabel})`}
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

              {/* Riwayat Transaksi (Scroll Fleksibel Lintas Bulan) */}
              <section className="card history-feed-card">
                <div className="history-card-top">
                  <div className="card-header">
                    <div>
                      <h2>Riwayat Transaksi</h2>
                      <span className="muted small-text">
                        {historyScope === 'all'
                          ? `Semua bulan (${filteredTransactions.length} dari ${feedTotal || feedTransactions.length} transaksi) • scroll ke bawah`
                          : `${periodLabel} (${filteredTransactions.length} dari ${transactions.length} transaksi)`}
                      </span>
                    </div>
                    <div className="history-actions">
                      <div className="scope-switch" role="group" aria-label="Cakupan riwayat transaksi">
                        <button
                          type="button"
                          className={`scope-btn ${historyScope === 'all' ? 'active' : ''}`}
                          onClick={() => setHistoryScope('all')}
                        >
                          Semua Bulan
                        </button>
                        <button
                          type="button"
                          className={`scope-btn ${historyScope === 'month' ? 'active' : ''}`}
                          onClick={() => setHistoryScope('month')}
                        >
                          Sesuai Periode
                        </button>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => fetchDashboard()}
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
                      placeholder="Cari catatan, kategori, bulan..."
                      aria-label="Cari transaksi"
                    />
                  </div>
                </div>

                {groupedHistory.length === 0 ? (
                  <p className="empty-text">
                    {loading
                      ? 'Memuat transaksi...'
                      : historySource.length > 0
                        ? 'Tidak ada transaksi yang cocok dengan filter.'
                        : historyScope === 'all'
                          ? 'Belum ada transaksi tersimpan.'
                          : `Belum ada transaksi di ${getMonthFullLabel(month)}.`}
                  </p>
                ) : (
                  <div className="tx-feed-scroll" ref={feedScrollRef} aria-live="polite">
                    {groupedHistory.map((group) => {
                      const isActiveMonth = group.month === month;
                      return (
                        <div className="month-group" key={group.month}>
                          <div className={`month-section-header ${isActiveMonth ? 'active-month' : ''}`}>
                            <button
                              type="button"
                              className="month-section-title-btn"
                              onClick={() => {
                                if (/^\d{4}-\d{2}$/.test(group.month)) {
                                  handleMonthChange(group.month);
                                }
                              }}
                              title="Klik untuk melihat ringkasan KPI bulan ini di atas"
                            >
                              <span>{group.label}</span>
                              {isActiveMonth && <span className="month-active-dot">Ringkasan Aktif</span>}
                            </button>
                            <div className="month-section-totals">
                              {group.income > 0 && (
                                <span className="text-income">+{formatCompactRupiah(group.income)}</span>
                              )}
                              {group.expense > 0 && (
                                <span className="text-expense">-{formatCompactRupiah(group.expense)}</span>
                              )}
                            </div>
                          </div>

                          <ul className="tx-bank-list">
                            {group.items.map((tx) => {
                              const roleMeta = getRoleMeta(tx.role);
                              const dp = parseDateParts(tx.date);
                              return (
                                <li className="tx-bank-row" key={tx.id}>
                                  <div className="tx-date-col" aria-label={formatDateDisplay(tx.date)}>
                                    <span className="tx-date-day">{dp.day}</span>
                                    <span className="tx-date-month">{dp.monthShort}</span>
                                    <span className="tx-date-year">{dp.year}</span>
                                  </div>

                                  <div className="tx-bank-body">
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
                                    </div>

                                    <div className="tx-bank-title">
                                      {tx.note || (tx.type === 'income' ? 'Pemasukan' : 'Pengeluaran')}
                                    </div>

                                    <div className="tx-bank-sub">{tx.wallet}</div>

                                    <div className="tx-bank-bottom">
                                      <span
                                        className={`tx-bank-amount ${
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
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      );
                    })}

                    {historyScope === 'all' && feedHasMore && (
                      <div className="feed-load-more" ref={loadMoreRef}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={loadMoreFeed}
                          disabled={loadingMore}
                        >
                          {loadingMore ? 'Memuat transaksi lebih lama...' : 'Muat Transaksi Lebih Lama'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          </>
        )}

        {/* ==================== TAB 2: ANALITIK & GRAFIK ==================== */}
        {activeTab === 'analytics' && (
          <ChartsView
            month={month}
            rangeMode={rangeMode}
            startDate={rangeStart}
            endDate={rangeEnd}
            periodLabel={periodLabel}
            transactions={transactions}
            trend={trend}
          />
        )}

        {/* ==================== TAB 3: BUDGET KATEGORI ==================== */}
        {activeTab === 'budgets' && (
          <CategoryBudgetView
            month={month}
            transactions={monthTransactions}
            budgetLimit={budgetLimit}
            categoryLimits={categoryLimits}
            activeRole={activeRole}
            onSaved={() => fetchDashboard({}, true)}
            showToast={showToast}
          />
        )}

        {/* ==================== TAB 4: RUTIN & TABUNGAN ==================== */}
        {activeTab === 'planning' && (
          <RecurringAndGoalsView
            month={month}
            transactions={monthTransactions}
            recurring={recurring}
            goals={goals}
            activeRole={activeRole}
            onChanged={() => fetchDashboard({}, true)}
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

      {/* Modal Pengaturan Awal Bulan / Siklus Gajian */}
      {showSettingsModal && (
        <SettingsModal
          currentStartDay={cycleStartDay}
          onSave={handleSaveCycleStartDay}
          onClose={() => setShowSettingsModal(false)}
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
