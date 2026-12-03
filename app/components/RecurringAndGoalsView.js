'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CATEGORIES,
  ROLES,
  WALLETS,
  formatCompactRupiah,
  formatNumericInput,
  formatRupiah,
  getRoleMeta,
  getTodayDate,
  parseNumericInput
} from '@/lib/constants';
import ConfirmModal from './ConfirmModal';

const DEPOSIT_PRESETS = [50000, 100000, 250000, 500000, 1000000];

export default function RecurringAndGoalsView({
  month,
  transactions,
  recurring,
  goals,
  activeRole,
  onChanged,
  showToast
}) {
  // Form Rutin
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState('expense');
  const [recAmount, setRecAmount] = useState('');
  const [recCategory, setRecCategory] = useState('Tagihan & Utilitas');
  const [recWallet, setRecWallet] = useState(WALLETS[1]);
  const [recRole, setRecRole] = useState(activeRole);
  const [recDay, setRecDay] = useState('1');
  const [savingRec, setSavingRec] = useState(false);
  const [loggingRecId, setLoggingRecId] = useState('');

  // Form Target Tabungan
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('');
  const [goalDeadline, setGoalDeadline] = useState('');
  const [goalOwner, setGoalOwner] = useState(activeRole);
  const [savingGoal, setSavingGoal] = useState(false);

  // Modal Setor Tabungan
  const [depositGoal, setDepositGoal] = useState(null);
  const [depositAmount, setDepositAmount] = useState('');
  const [recordAsExpense, setRecordAsExpense] = useState(true);
  const [depositing, setDepositing] = useState(false);

  // Modal Konfirmasi Hapus (Rutin / Tabungan)
  const [deleteRecTarget, setDeleteRecTarget] = useState(null);
  const [deleteGoalTarget, setDeleteGoalTarget] = useState(null);

  useEffect(() => {
    if (!depositGoal) return;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !depositing) setDepositGoal(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [depositGoal, depositing]);

  const loggedRecurringIds = useMemo(() => {
    const set = new Set();
    transactions.forEach((tx) => {
      if (tx.recurringId) set.add(tx.recurringId);
    });
    return set;
  }, [transactions]);

  function handleRecTypeChange(nextType) {
    setRecType(nextType);
    const list = CATEGORIES[nextType];
    if (!list.includes(recCategory)) setRecCategory(list[0]);
  }

  async function handleAddRecurring(e) {
    e.preventDefault();
    if (savingRec) return;
    const amount = parseNumericInput(recAmount);
    if (!recTitle.trim() || amount <= 0) {
      showToast('Isi nama dan nominal tagihan rutin.', true);
      return;
    }

    setSavingRec(true);
    try {
      const res = await fetch('/api/recurring', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: recTitle.trim(),
          type: recType,
          amount,
          category: recCategory,
          wallet: recWallet,
          role: recRole,
          dayOfMonth: Number(recDay) || 1
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menambah template rutin.');
      setRecTitle('');
      setRecAmount('');
      await onChanged();
      showToast('Template rutin ditambahkan.');
    } catch (err) {
      showToast(err.message || 'Gagal menambah template rutin.', true);
    } finally {
      setSavingRec(false);
    }
  }

  async function handleLogRecurring(item) {
    if (loggingRecId) return;
    setLoggingRecId(item.id);
    const dayPadded = String(item.dayOfMonth || 1).padStart(2, '0');
    const date = `${month}-${dayPadded}`;
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: item.type,
          amount: item.amount,
          category: item.category,
          wallet: item.wallet,
          role: item.role,
          createdBy: item.role,
          date,
          note: `${item.title} (Rutin)`,
          recurringId: item.id
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal mencatat transaksi rutin.');
      await onChanged();
      showToast(`"${item.title}" tercatat untuk bulan ${month}.`);
    } catch (err) {
      showToast(err.message || 'Gagal mencatat transaksi rutin.', true);
    } finally {
      setLoggingRecId('');
    }
  }

  async function confirmDeleteRecurring() {
    if (!deleteRecTarget) return;
    const res = await fetch(`/api/recurring/${deleteRecTarget.id}`, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.error || 'Gagal menghapus template rutin.', true);
      throw new Error(data.error || 'Gagal menghapus.');
    }
    await onChanged();
    showToast('Template rutin dihapus.');
  }

  async function handleAddGoal(e) {
    e.preventDefault();
    if (savingGoal) return;
    const targetAmount = parseNumericInput(goalTarget);
    const currentAmount = parseNumericInput(goalCurrent);
    if (!goalTitle.trim() || targetAmount <= 0) {
      showToast('Isi nama dan target nominal tabungan.', true);
      return;
    }

    setSavingGoal(true);
    try {
      const res = await fetch('/api/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: goalTitle.trim(),
          targetAmount,
          currentAmount,
          deadline: goalDeadline,
          ownerRole: goalOwner
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat target tabungan.');
      setGoalTitle('');
      setGoalTarget('');
      setGoalCurrent('');
      setGoalDeadline('');
      await onChanged();
      showToast('Target tabungan ditambahkan.');
    } catch (err) {
      showToast(err.message || 'Gagal membuat target tabungan.', true);
    } finally {
      setSavingGoal(false);
    }
  }

  async function handleDepositGoal(e) {
    e.preventDefault();
    if (depositing || !depositGoal) return;
    const addAmount = parseNumericInput(depositAmount);
    if (addAmount <= 0) {
      showToast('Masukkan nominal setoran > 0.', true);
      return;
    }

    setDepositing(true);
    try {
      const res = await fetch(`/api/goals/${depositGoal.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addAmount })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menambah tabungan.');

      if (recordAsExpense) {
        await fetch('/api/transactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'expense',
            amount: addAmount,
            category: 'Tabungan & Cicilan',
            wallet: WALLETS[1],
            role: activeRole,
            createdBy: activeRole,
            date: getTodayDate(),
            note: `Setor tabungan: ${depositGoal.title}`
          })
        });
      }

      const title = depositGoal.title;
      setDepositGoal(null);
      setDepositAmount('');
      await onChanged();
      showToast(`Setoran ${formatRupiah(addAmount)} ditambahkan ke "${title}".`);
    } catch (err) {
      showToast(err.message || 'Gagal menyetor tabungan.', true);
    } finally {
      setDepositing(false);
    }
  }

  async function confirmDeleteGoal() {
    if (!deleteGoalTarget) return;
    const res = await fetch(`/api/goals/${deleteGoalTarget.id}`, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.error || 'Gagal menghapus target tabungan.', true);
      throw new Error(data.error || 'Gagal menghapus target.');
    }
    await onChanged();
    showToast('Target tabungan dihapus.');
  }

  return (
    <>
      <div className="two-col-equal">
        {/* Kolom Kiri: Tagihan & Transaksi Rutin */}
        <section className="card stack-md">
          <div>
            <h2>Tagihan & Transaksi Rutin</h2>
            <p className="muted small-text">
              Simpan tagihan bulanan (Listrik, WiFi, SPP Anak, Gaji) lalu catat ke bulan {month} dengan 1 klik.
            </p>
          </div>

          <form className="subform stack-sm" onSubmit={handleAddRecurring}>
            <div className="type-toggle">
              <button
                type="button"
                className={`type-btn expense ${recType === 'expense' ? 'active' : ''}`}
                onClick={() => handleRecTypeChange('expense')}
              >
                Tagihan / Keluar
              </button>
              <button
                type="button"
                className={`type-btn income ${recType === 'income' ? 'active' : ''}`}
                onClick={() => handleRecTypeChange('income')}
              >
                Pemasukan Rutin
              </button>
            </div>

            <div className="field-row">
              <input
                type="text"
                placeholder="Nama (mis. WiFi, Listrik, SPP)"
                value={recTitle}
                onChange={(e) => setRecTitle(e.target.value)}
                required
              />
              <div className="input-prefix">
                <span>Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Nominal"
                  value={recAmount}
                  onChange={(e) => setRecAmount(formatNumericInput(e.target.value))}
                  required
                />
              </div>
            </div>

            <div className="field-row">
              <select value={recCategory} onChange={(e) => setRecCategory(e.target.value)}>
                {CATEGORIES[recType].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select value={recWallet} onChange={(e) => setRecWallet(e.target.value)}>
                {WALLETS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
            </div>

            <div className="field-row">
              <select value={recRole} onChange={(e) => setRecRole(e.target.value)}>
                {ROLES.map((r) => (
                  <option key={r.id} value={r.id}>Role: {r.label}</option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={28}
                value={recDay}
                onChange={(e) => setRecDay(e.target.value)}
                placeholder="Tgl (1-28)"
                title="Tanggal rutin tiap bulan (1-28)"
              />
            </div>

            <button type="submit" className="btn btn-primary btn-sm" disabled={savingRec}>
              {savingRec ? 'Menyimpan...' : '+ Tambah Template Rutin'}
            </button>
          </form>

          <div className="stack-sm">
            {recurring.length === 0 ? (
              <p className="empty-text">Belum ada tagihan atau pemasukan rutin.</p>
            ) : (
              recurring.map((item) => {
                const isLogged = loggedRecurringIds.has(item.id);
                const roleMeta = getRoleMeta(item.role);
                return (
                  <div className="rec-item" key={item.id}>
                    <div className="tx-main">
                      <div className="tx-top">
                        <strong>{item.title}</strong>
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
                      </div>
                      <div className="tx-meta">
                        <span>Tgl {item.dayOfMonth}</span>
                        <span>•</span>
                        <span>{item.category}</span>
                        <span>•</span>
                        <span>{item.wallet}</span>
                      </div>
                    </div>

                    <div className="rec-right">
                      <strong className={item.type === 'income' ? 'text-income' : 'text-expense'}>
                        {item.type === 'income' ? '+' : '-'} {formatRupiah(item.amount)}
                      </strong>
                      <div className="tx-actions">
                        {isLogged ? (
                          <span className="status-tag safe">✓ Tercatat</span>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            disabled={loggingRecId === item.id}
                            onClick={() => handleLogRecurring(item)}
                          >
                            {loggingRecId === item.id ? '...' : 'Catat Bulan Ini'}
                          </button>
                        )}
                        <button
                          type="button"
                          className="tx-action-btn delete"
                          onClick={() => setDeleteRecTarget(item)}
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Kolom Kanan: Target Tabungan Keluarga */}
        <section className="card stack-md">
          <div>
            <h2>Target Tabungan Keluarga</h2>
            <p className="muted small-text">
              Pantau Dana Darurat, Liburan, Pendidikan Anak, atau barang impian bersama.
            </p>
          </div>

          <form className="subform stack-sm" onSubmit={handleAddGoal}>
            <input
              type="text"
              placeholder="Nama target (mis. Dana Darurat, Liburan)"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              required
            />
            <div className="field-row">
              <div className="input-prefix">
                <span>Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Target Nominal"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(formatNumericInput(e.target.value))}
                  required
                />
              </div>
              <div className="input-prefix">
                <span>Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Sudah terkumpul"
                  value={goalCurrent}
                  onChange={(e) => setGoalCurrent(formatNumericInput(e.target.value))}
                />
              </div>
            </div>
            <div className="field-row">
              <select value={goalOwner} onChange={(e) => setGoalOwner(e.target.value)}>
                {ROLES.map((r) => (
                  <option key={r.id} value={r.id}>PJ: {r.label}</option>
                ))}
              </select>
              <input
                type="date"
                value={goalDeadline}
                onChange={(e) => setGoalDeadline(e.target.value)}
                title="Tenggat target (opsional)"
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={savingGoal}>
              {savingGoal ? 'Menyimpan...' : '+ Tambah Target Tabungan'}
            </button>
          </form>

          <div className="stack-sm">
            {goals.length === 0 ? (
              <p className="empty-text">Belum ada target tabungan. Yuk buat target pertama!</p>
            ) : (
              goals.map((goal) => {
                const pct =
                  goal.targetAmount > 0
                    ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
                    : 0;
                const remain = Math.max(0, goal.targetAmount - goal.currentAmount);
                const roleMeta = getRoleMeta(goal.ownerRole);

                return (
                  <div className="goal-card" key={goal.id}>
                    <div className="envelope-top">
                      <div className="tx-top">
                        <strong>{goal.title}</strong>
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
                      </div>
                      <span className={`status-tag ${pct >= 100 ? 'safe' : ''}`}>{pct}%</span>
                    </div>

                    <div className="envelope-meta">
                      <span>
                        <strong>{formatRupiah(goal.currentAmount)}</strong> / {formatRupiah(goal.targetAmount)}
                      </span>
                      <span className="muted">
                        {remain > 0 ? `Kurang ${formatRupiah(remain)}` : 'Tercapai! 🎉'}
                      </span>
                    </div>

                    <div className="progress-track">
                      <div className="progress-bar" style={{ width: `${pct}%` }} />
                    </div>

                    <div className="goal-footer">
                      <span className="muted small-text">
                        {goal.deadline ? `Tenggat: ${goal.deadline}` : 'Tanpa tenggat'}
                      </span>
                      <div className="tx-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={() => {
                            setDepositGoal(goal);
                            setDepositAmount('');
                            setRecordAsExpense(true);
                          }}
                        >
                          + Nabung
                        </button>
                        <button
                          type="button"
                          className="tx-action-btn delete"
                          onClick={() => setDeleteGoalTarget(goal)}
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Modal Setor Tabungan (+ Nabung) */}
      {depositGoal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deposit-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !depositing) setDepositGoal(null);
          }}
        >
          <div className="modal-card modal-sm">
            <div className="confirm-head">
              <div className="modal-icon-circle success">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              </div>
              <div className="confirm-copy">
                <h2 id="deposit-modal-title">Setor Tabungan</h2>
                <p className="muted small-text">{depositGoal.title}</p>
              </div>
              <button
                type="button"
                className="icon-btn modal-close-btn"
                aria-label="Tutup dialog"
                onClick={() => setDepositGoal(null)}
                disabled={depositing}
              >
                &times;
              </button>
            </div>

            <div className="confirm-detail-box">
              <div className="confirm-detail-row">
                <span className="muted small-text">Terkumpul Saat Ini</span>
                <strong>{formatRupiah(depositGoal.currentAmount)}</strong>
              </div>
              <div className="confirm-detail-row">
                <span className="muted small-text">Target</span>
                <strong>{formatRupiah(depositGoal.targetAmount)}</strong>
              </div>
            </div>

            <form className="stack-sm modal-body-form" onSubmit={handleDepositGoal}>
              <div className="field">
                <label htmlFor="deposit-input">Nominal Setoran (Rp)</label>
                <div className="input-prefix">
                  <span>Rp</span>
                  <input
                    id="deposit-input"
                    type="text"
                    inputMode="numeric"
                    placeholder="Contoh: 250.000"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(formatNumericInput(e.target.value))}
                    autoFocus
                    required
                  />
                </div>
                <div className="quick-amounts">
                  {DEPOSIT_PRESETS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      className="quick-chip"
                      onClick={() =>
                        setDepositAmount(formatNumericInput(parseNumericInput(depositAmount) + val))
                      }
                    >
                      +{formatCompactRupiah(val)}
                    </button>
                  ))}
                </div>
              </div>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={recordAsExpense}
                  onChange={(e) => setRecordAsExpense(e.target.checked)}
                />
                <span>Catat juga sebagai transaksi Tabungan ({activeRole}) bulan ini</span>
              </label>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setDepositGoal(null)}
                  disabled={depositing}
                >
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={depositing}>
                  {depositing ? 'Menyimpan...' : 'Simpan Setoran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Template Rutin */}
      {deleteRecTarget && (
        <ConfirmModal
          title="Hapus Template Rutin?"
          description="Template akan dihapus dari daftar rutin. Riwayat transaksi yang sudah tercatat tetap aman."
          details={[
            { label: 'Nama', value: deleteRecTarget.title },
            { label: 'Role', value: deleteRecTarget.role },
            { label: 'Kategori', value: deleteRecTarget.category },
            {
              label: 'Nominal',
              value: formatRupiah(deleteRecTarget.amount),
              className: deleteRecTarget.type === 'income' ? 'text-income' : 'text-expense'
            }
          ]}
          confirmLabel="Ya, Hapus"
          onConfirm={confirmDeleteRecurring}
          onClose={() => setDeleteRecTarget(null)}
        />
      )}

      {/* Modal Konfirmasi Hapus Target Tabungan */}
      {deleteGoalTarget && (
        <ConfirmModal
          title="Hapus Target Tabungan?"
          description="Target tabungan ini akan dihapus dari daftar keluarga."
          details={[
            { label: 'Target', value: deleteGoalTarget.title },
            { label: 'Penanggung Jawab', value: deleteGoalTarget.ownerRole },
            {
              label: 'Progres',
              value: `${formatRupiah(deleteGoalTarget.currentAmount)} / ${formatRupiah(deleteGoalTarget.targetAmount)}`
            }
          ]}
          confirmLabel="Ya, Hapus"
          onConfirm={confirmDeleteGoal}
          onClose={() => setDeleteGoalTarget(null)}
        />
      )}
    </>
  );
}
