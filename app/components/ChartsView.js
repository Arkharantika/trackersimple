'use client';

import { useMemo } from 'react';
import {
  CAT_COLORS,
  ROLES,
  WALLETS,
  formatCompactRupiah,
  formatRupiah,
  getMonthShortLabel
} from '@/lib/constants';

export default function ChartsView({ month, transactions, trend }) {
  const { roleStats, walletStats, categoryBreakdown, totalExpense, dailyBars, maxDaily } = useMemo(() => {
    const rMap = {};
    ROLES.forEach((r) => {
      rMap[r.id] = { ...r, income: 0, expense: 0, count: 0 };
    });

    const wMap = {};
    WALLETS.forEach((w) => {
      wMap[w] = { name: w, income: 0, expense: 0, count: 0 };
    });

    const byCat = {};
    const dailyMap = {};
    let totExp = 0;

    transactions.forEach((tx) => {
      const rKey = rMap[tx.role] ? tx.role : 'Suami';
      const wKey = wMap[tx.wallet] ? tx.wallet : WALLETS[0];

      rMap[rKey].count += 1;
      wMap[wKey].count += 1;

      if (tx.type === 'income') {
        rMap[rKey].income += tx.amount;
        wMap[wKey].income += tx.amount;
      } else {
        totExp += tx.amount;
        rMap[rKey].expense += tx.amount;
        wMap[wKey].expense += tx.amount;
        byCat[tx.category] = (byCat[tx.category] || 0) + tx.amount;

        const dayNum = Number(String(tx.date || '').slice(8, 10));
        if (dayNum >= 1 && dayNum <= 31) {
          dailyMap[dayNum] = (dailyMap[dayNum] || 0) + tx.amount;
        }
      }
    });

    const [y, m] = month.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const days = [];
    let maxD = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const val = dailyMap[d] || 0;
      if (val > maxD) maxD = val;
      days.push({ day: d, value: val });
    }

    return {
      roleStats: Object.values(rMap),
      walletStats: Object.values(wMap),
      categoryBreakdown: Object.entries(byCat)
        .map(([name, total]) => ({ name, total }))
        .sort((a, b) => b.total - a.total),
      totalExpense: totExp,
      dailyBars: days,
      maxDaily: maxD
    };
  }, [month, transactions]);

  const maxTrendValue = useMemo(() => {
    let max = 0;
    (trend || []).forEach((t) => {
      if (t.income > max) max = t.income;
      if (t.expense > max) max = t.expense;
    });
    return max;
  }, [trend]);

  return (
    <div className="stack-md">
      {/* Breakdown per Anggota Keluarga */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2>Ringkasan per Anggota Keluarga</h2>
            <p className="muted small-text">Perbandingan pengeluaran & pemasukan Suami, Istri, dan Anak bulan ini.</p>
          </div>
        </div>
        <div className="role-cards-grid">
          {roleStats.map((item) => {
            const share = totalExpense > 0 ? Math.round((item.expense / totalExpense) * 100) : 0;
            return (
              <article
                key={item.id}
                className="role-stat-card"
                style={{ borderTop: `3px solid ${item.color}` }}
              >
                <div className="role-stat-top">
                  <span
                    className="role-pill"
                    style={{ background: item.soft, color: item.color, borderColor: item.border }}
                  >
                    {item.label}
                  </span>
                  <span className="muted small-text">{item.count} transaksi</span>
                </div>
                <div className="role-stat-row">
                  <span className="muted small-text">Pengeluaran</span>
                  <strong className="text-expense">{formatRupiah(item.expense)}</strong>
                </div>
                <div className="role-stat-row">
                  <span className="muted small-text">Pemasukan</span>
                  <strong className="text-income">{formatRupiah(item.income)}</strong>
                </div>
                <div className="cat-track">
                  <div
                    className="cat-bar"
                    style={{ width: `${share}%`, background: item.color }}
                  />
                </div>
                <span className="muted small-text">{share}% dari total pengeluaran keluarga</span>
              </article>
            );
          })}
        </div>
      </section>

      {/* Tren 6 Bulan Terakhir */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2>Tren Keuangan 6 Bulan Terakhir</h2>
            <p className="muted small-text">Perbandingan Pemasukan (hijau) vs Pengeluaran (merah).</p>
          </div>
          <div className="chart-legend">
            <span><i className="dot income" /> Pemasukan</span>
            <span><i className="dot expense" /> Pengeluaran</span>
          </div>
        </div>

        {maxTrendValue === 0 ? (
          <p className="empty-text">Belum ada data transaksi dalam 6 bulan terakhir.</p>
        ) : (
          <div className="trend-chart">
            {(trend || []).map((item) => {
              const incH = Math.max(item.income > 0 ? 6 : 0, Math.round((item.income / maxTrendValue) * 150));
              const expH = Math.max(item.expense > 0 ? 6 : 0, Math.round((item.expense / maxTrendValue) * 150));
              const isSelected = item.month === month;
              return (
                <div className={`trend-col ${isSelected ? 'selected' : ''}`} key={item.month}>
                  <div className="trend-bars">
                    <div
                      className="trend-bar income"
                      style={{ height: `${incH}px` }}
                      title={`Pemasukan ${item.month}: ${formatRupiah(item.income)}`}
                    >
                      {item.income > 0 && <span>{formatCompactRupiah(item.income)}</span>}
                    </div>
                    <div
                      className="trend-bar expense"
                      style={{ height: `${expH}px` }}
                      title={`Pengeluaran ${item.month}: ${formatRupiah(item.expense)}`}
                    >
                      {item.expense > 0 && <span>{formatCompactRupiah(item.expense)}</span>}
                    </div>
                  </div>
                  <span className="trend-label">{getMonthShortLabel(item.month)}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Grafik Harian */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2>Pengeluaran Harian ({month})</h2>
            <p className="muted small-text">Arahkan kursor / ketuk batang untuk melihat pengeluaran per tanggal.</p>
          </div>
          <span className="muted small-text">Puncak: {formatRupiah(maxDaily)}</span>
        </div>

        {maxDaily === 0 ? (
          <p className="empty-text">Belum ada pengeluaran di bulan ini.</p>
        ) : (
          <div className="daily-chart-scroll">
            <div className="daily-chart">
              {dailyBars.map((d) => {
                const h = d.value > 0 ? Math.max(8, Math.round((d.value / maxDaily) * 120)) : 2;
                return (
                  <div
                    className="daily-col"
                    key={d.day}
                    title={`Tgl ${d.day}: ${formatRupiah(d.value)}`}
                  >
                    <div
                      className={`daily-bar ${d.value > 0 ? 'has-val' : ''}`}
                      style={{ height: `${h}px` }}
                    />
                    <span className="daily-label">{d.day}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 2 Kolom: Dompet & Kategori */}
      <div className="two-col-equal">
        <section className="card">
          <div className="card-header">
            <h2>Arus per Dompet / Metode</h2>
          </div>
          <div className="category-list">
            {walletStats.map((w) => {
              const pct = totalExpense > 0 ? Math.round((w.expense / totalExpense) * 100) : 0;
              return (
                <div className="cat-item" key={w.name}>
                  <div className="cat-row">
                    <span className="cat-name">{w.name}</span>
                    <span className="muted">
                      Keluar {formatRupiah(w.expense)} • Masuk {formatRupiah(w.income)}
                    </span>
                  </div>
                  <div className="cat-track">
                    <div className="cat-bar" style={{ width: `${pct}%`, background: '#0f766e' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Top Pengeluaran per Kategori</h2>
            <span className="muted small-text">{formatRupiah(totalExpense)}</span>
          </div>
          <div className="category-list">
            {categoryBreakdown.length === 0 ? (
              <p className="empty-text">Belum ada pengeluaran di bulan ini.</p>
            ) : (
              categoryBreakdown.map((item, idx) => {
                const pct = totalExpense > 0 ? Math.round((item.total / totalExpense) * 100) : 0;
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
    </div>
  );
}
