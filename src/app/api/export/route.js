import { NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { requireAuth } from '@/lib/auth';
import {
  CATEGORIES,
  getCycleDateRange,
  normalizeCycleStartDay,
  normalizeRole
} from '@/lib/constants';
import { computeWalletBalances, mapTransaction } from '@/lib/serializers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RUPIAH_FMT = '"Rp "#,##0;-"Rp "#,##0;"Rp "0';

function getCurrentMonth() {
  const now = new Date();
  const jakarta = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return jakarta.toISOString().slice(0, 7);
}

function normalizeMonth(value) {
  const str = String(value || '').trim();
  return /^\d{4}-\d{2}$/.test(str) ? str : getCurrentMonth();
}

function normalizeDate(value) {
  const str = String(value || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : '';
}

function styleHeaderRow(row, fillArgb = 'FF602626') {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: fillArgb }
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });
}

export async function GET(request) {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const month = normalizeMonth(searchParams.get('month'));
    const rawRangeMode = String(searchParams.get('rangeMode') || 'month').trim();
    const rangeMode = ['month', 'custom', 'all'].includes(rawRangeMode) ? rawRangeMode : 'month';
    let startDate = normalizeDate(searchParams.get('startDate'));
    let endDate = normalizeDate(searchParams.get('endDate'));
    if (startDate && endDate && startDate > endDate) {
      [startDate, endDate] = [endDate, startDate];
    }

    const settingsDoc = await db.collection('settings').findOne({ key: 'app_settings' });
    const cycleStartDay = normalizeCycleStartDay(settingsDoc ? settingsDoc.cycleStartDay : 1);
    const cycleRange = getCycleDateRange(month, cycleStartDay);

    let txFilter = { date: { $gte: cycleRange.startDate, $lte: cycleRange.endDate } };
    let periodTitle =
      cycleStartDay === 1
        ? `Bulan ${month}`
        : `Bulan ${month} (${cycleRange.startDate} s/d ${cycleRange.endDate})`;
    let fileSuffix = month;

    if (rangeMode === 'all') {
      txFilter = {};
      periodTitle = 'Semua Waktu';
      fileSuffix = 'semua-waktu';
    } else if (rangeMode === 'custom' && startDate && endDate) {
      txFilter = { date: { $gte: startDate, $lte: endDate } };
      periodTitle = `${startDate} s/d ${endDate}`;
      fileSuffix = `${startDate}_sd_${endDate}`;
    }

    const [txDocs, cycleDocs, budgetDoc, goalDocs, catDocs, walletDocs, walletAggRows] = await Promise.all([
      db.collection('transactions').find(txFilter).sort({ date: -1, createdAt: -1 }).toArray(),
      rangeMode === 'month'
        ? Promise.resolve(null)
        : db
            .collection('transactions')
            .find({ date: { $gte: cycleRange.startDate, $lte: cycleRange.endDate } })
            .toArray(),
      db.collection('budgets').findOne({ month }),
      db.collection('goals').find({}).sort({ createdAt: -1 }).toArray(),
      db.collection('categories').find({ type: 'expense' }).sort({ sortOrder: 1, name: 1 }).toArray(),
      db.collection('wallets').find({}).sort({ sortOrder: 1, name: 1 }).toArray(),
      db
        .collection('transactions')
        .aggregate([
          {
            $group: {
              _id: { type: '$type', wallet: '$wallet', toWallet: '$toWallet' },
              total: { $sum: '$amount' }
            }
          }
        ])
        .toArray()
    ]);

    const transactions = txDocs.map((d) => mapTransaction(d, month));
    const cycleTransactions = rangeMode === 'month' ? transactions : (cycleDocs || []).map((d) => mapTransaction(d, month));
    const walletBalances = computeWalletBalances(walletDocs, walletAggRows);
    const balanceByWallet = Object.fromEntries(walletBalances.map((wb) => [wb.wallet, wb.balance]));

    const budgetLimit = budgetDoc ? Math.round(Number(budgetDoc.limit) || 0) : 0;
    const categoryLimits = (budgetDoc && budgetDoc.categoryLimits) || {};

    let totalIncome = 0;
    let totalExpense = 0;
    let totalTransfer = 0;
    let cycleExpense = 0;
    const expenseByCatCycle = {};
    const statsByRole = {};
    const statsByWallet = {};

    walletDocs.forEach((w) => {
      statsByWallet[w.name] = { income: 0, expense: 0, count: 0 };
    });

    transactions.forEach((tx) => {
      if (!statsByRole[tx.role]) statsByRole[tx.role] = { income: 0, expense: 0, count: 0 };
      if (!statsByWallet[tx.wallet]) statsByWallet[tx.wallet] = { income: 0, expense: 0, count: 0 };

      statsByRole[tx.role].count += 1;
      statsByWallet[tx.wallet].count += 1;

      if (tx.type === 'income') {
        totalIncome += tx.amount;
        statsByRole[tx.role].income += tx.amount;
        statsByWallet[tx.wallet].income += tx.amount;
      } else if (tx.type === 'transfer') {
        totalTransfer += tx.amount;
        if (tx.toWallet) {
          if (!statsByWallet[tx.toWallet]) statsByWallet[tx.toWallet] = { income: 0, expense: 0, count: 0 };
          statsByWallet[tx.toWallet].count += 1;
        }
      } else {
        totalExpense += tx.amount;
        statsByRole[tx.role].expense += tx.amount;
        statsByWallet[tx.wallet].expense += tx.amount;
      }
    });

    cycleTransactions.forEach((tx) => {
      if (tx.type === 'expense') {
        cycleExpense += tx.amount;
        expenseByCatCycle[tx.category] = (expenseByCatCycle[tx.category] || 0) + tx.amount;
      }
    });

    const balance = totalIncome - totalExpense;
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'ParadisaLand';
    workbook.created = new Date();

    /* ==================== SHEET 1: TRANSAKSI ==================== */
    const txSheet = workbook.addWorksheet('Transaksi', {
      views: [{ state: 'frozen', ySplit: 1 }]
    });

    txSheet.columns = [
      { header: 'No', key: 'no', width: 6 },
      { header: 'Tanggal', key: 'date', width: 13 },
      { header: 'Tipe', key: 'typeLabel', width: 14 },
      { header: 'Role', key: 'role', width: 14 },
      { header: 'Dompet', key: 'wallet', width: 24 },
      { header: 'Kategori', key: 'category', width: 22 },
      { header: 'Sub-Kategori', key: 'subCategory', width: 20 },
      { header: 'Nominal', key: 'amount', width: 18 },
      { header: 'Catatan', key: 'note', width: 34 }
    ];

    styleHeaderRow(txSheet.getRow(1));
    txSheet.getCell('H1').alignment = { vertical: 'middle', horizontal: 'right' };

    transactions.forEach((tx, index) => {
      const isIncome = tx.type === 'income';
      const isTransfer = tx.type === 'transfer';
      const typeLabel = isIncome ? 'Pemasukan' : isTransfer ? 'Transfer' : 'Pengeluaran';
      const colorArgb = isIncome ? 'FF059669' : isTransfer ? 'FF2563EB' : 'FFDC2626';
      const walletDisplay = isTransfer && tx.toWallet ? `${tx.wallet} → ${tx.toWallet}` : tx.wallet;

      const row = txSheet.addRow({
        no: index + 1,
        date: tx.date,
        typeLabel,
        role: tx.role,
        wallet: walletDisplay,
        category: tx.category,
        subCategory: tx.subCategory || '-',
        amount: tx.amount,
        note: tx.note
      });

      row.height = 20;
      row.getCell('no').alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell('date').alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell('role').alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell('role').font = { bold: true };
      row.getCell('typeLabel').font = { bold: true, color: { argb: colorArgb } };

      const amountCell = row.getCell('amount');
      amountCell.numFmt = RUPIAH_FMT;
      amountCell.alignment = { vertical: 'middle', horizontal: 'right' };
      amountCell.font = { bold: true, color: { argb: colorArgb } };

      if (index % 2 === 1) {
        row.eachCell((cell) => {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF8FAFC' }
          };
        });
      }
    });

    txSheet.autoFilter = {
      from: 'A1',
      to: `I${Math.max(transactions.length + 1, 1)}`
    };

    /* ==================== SHEET 2: RINGKASAN ==================== */
    const sumSheet = workbook.addWorksheet('Ringkasan');
    sumSheet.columns = [
      { width: 28 },
      { width: 20 },
      { width: 20 },
      { width: 20 },
      { width: 14 }
    ];

    const titleRow = sumSheet.addRow([`ParadisaLand — Laporan Keuangan (${periodTitle})`]);
    titleRow.font = { bold: true, size: 14, color: { argb: 'FF602626' } };
    titleRow.height = 28;
    sumSheet.mergeCells('A1:E1');
    sumSheet.addRow([]);

    const mainHeader = sumSheet.addRow(['Ringkasan Utama', 'Nominal', 'Keterangan', '', '']);
    styleHeaderRow(mainHeader);
    mainHeader.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };

    const summaryRows = [
      ['Total Pemasukan', totalIncome, `${transactions.filter((t) => t.type === 'income').length} transaksi`, 'FF059669'],
      ['Total Pengeluaran', totalExpense, `${transactions.filter((t) => t.type === 'expense').length} transaksi`, 'FFDC2626'],
      ['Saldo Periode', balance, balance >= 0 ? 'Surplus' : 'Defisit', balance >= 0 ? 'FF059669' : 'FFDC2626'],
      ['Total Transfer Antar Dompet', totalTransfer, `${transactions.filter((t) => t.type === 'transfer').length} transaksi (tidak dihitung keluar/masuk)`, 'FF2563EB'],
      [
        `Target Budget (${month})`,
        budgetLimit,
        budgetLimit > 0 ? `${Math.round((cycleExpense / budgetLimit) * 100)}% terpakai pada siklus ${month}` : 'Belum diatur',
        'FF0F172A'
      ]
    ];

    summaryRows.forEach(([label, value, info, color]) => {
      const r = sumSheet.addRow([label, value, info]);
      r.height = 21;
      r.getCell(1).font = { bold: label === 'Saldo Periode' };
      r.getCell(2).numFmt = RUPIAH_FMT;
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(2).font = { bold: true, color: { argb: color } };
      r.getCell(3).font = { color: { argb: 'FF64748B' } };
    });

    sumSheet.addRow([]);
    const roleHeader = sumSheet.addRow(['Per Anggota / Role', 'Pengeluaran', 'Pemasukan', 'Transaksi', '']);
    styleHeaderRow(roleHeader, 'FF2563EB');
    roleHeader.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
    roleHeader.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
    roleHeader.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };

    Object.entries(statsByRole).forEach(([roleLabel, st]) => {
      const r = sumSheet.addRow([roleLabel, st.expense, st.income, st.count]);
      r.height = 20;
      r.getCell(1).font = { bold: true };
      r.getCell(2).numFmt = RUPIAH_FMT;
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(3).numFmt = RUPIAH_FMT;
      r.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };
    });

    sumSheet.addRow([]);
    const walletHeader = sumSheet.addRow(['Per Dompet / Sumber Dana', 'Pengeluaran', 'Pemasukan', 'Saldo Aktual', 'Transaksi']);
    styleHeaderRow(walletHeader, 'FF0F766E');
    walletHeader.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
    walletHeader.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
    walletHeader.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' };
    walletHeader.getCell(5).alignment = { vertical: 'middle', horizontal: 'center' };

    Object.entries(statsByWallet).forEach(([w, st]) => {
      const actualBal = balanceByWallet[w] ?? 0;
      const r = sumSheet.addRow([w, st.expense, st.income, actualBal, st.count]);
      r.height = 20;
      r.getCell(2).numFmt = RUPIAH_FMT;
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(3).numFmt = RUPIAH_FMT;
      r.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(4).numFmt = RUPIAH_FMT;
      r.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(4).font = { bold: true };
      r.getCell(5).alignment = { vertical: 'middle', horizontal: 'center' };
    });

    /* ==================== SHEET 3: BUDGET KATEGORI ==================== */
    const budgetSheet = workbook.addWorksheet('Budget Kategori', {
      views: [{ state: 'frozen', ySplit: 1 }]
    });
    budgetSheet.columns = [
      { header: 'Kategori', width: 24 },
      { header: 'Target Budget', width: 18 },
      { header: `Terpakai (${month})`, width: 18 },
      { header: 'Sisa / Lebih', width: 18 },
      { header: 'Terpakai (%)', width: 14 },
      { header: 'Status', width: 16 }
    ];
    styleHeaderRow(budgetSheet.getRow(1));
    ['B1', 'C1', 'D1', 'E1'].forEach((addr) => {
      budgetSheet.getCell(addr).alignment = { vertical: 'middle', horizontal: 'right' };
    });

    const masterCatNames = catDocs.length > 0 ? catDocs.map((c) => c.name) : CATEGORIES.expense;
    const allCats = Array.from(
      new Set([...masterCatNames, ...Object.keys(expenseByCatCycle), ...Object.keys(categoryLimits)])
    );
    allCats.forEach((cat) => {
      const limit = Math.round(Number(categoryLimits[cat]) || 0);
      const spent = Math.round(Number(expenseByCatCycle[cat]) || 0);
      if (limit === 0 && spent === 0) return;

      const diff = limit > 0 ? limit - spent : 0;
      const pct = limit > 0 ? spent / limit : 0;
      const status =
        limit === 0
          ? 'Tanpa Batas'
          : spent > limit
            ? 'Melebihi'
            : pct >= 0.75
              ? 'Waspada'
              : 'Aman';

      const r = budgetSheet.addRow([cat, limit, spent, diff, pct, status]);
      r.height = 20;
      r.getCell(2).numFmt = RUPIAH_FMT;
      r.getCell(3).numFmt = RUPIAH_FMT;
      r.getCell(4).numFmt = RUPIAH_FMT;
      r.getCell(5).numFmt = '0%';
      [2, 3, 4, 5].forEach((c) => {
        r.getCell(c).alignment = { vertical: 'middle', horizontal: 'right' };
      });
      if (status === 'Melebihi') {
        r.getCell(6).font = { bold: true, color: { argb: 'FFDC2626' } };
      } else if (status === 'Aman') {
        r.getCell(6).font = { bold: true, color: { argb: 'FF059669' } };
      }
    });

    /* ==================== SHEET 4: TARGET TABUNGAN ==================== */
    const goalsSheet = workbook.addWorksheet('Target Tabungan', {
      views: [{ state: 'frozen', ySplit: 1 }]
    });
    goalsSheet.columns = [
      { header: 'Nama Target', width: 26 },
      { header: 'Penanggung Jawab', width: 18 },
      { header: 'Target', width: 18 },
      { header: 'Terkumpul', width: 18 },
      { header: 'Kurang', width: 18 },
      { header: 'Progres', width: 12 },
      { header: 'Tenggat', width: 14 }
    ];
    styleHeaderRow(goalsSheet.getRow(1), 'FF059669');
    ['C1', 'D1', 'E1', 'F1'].forEach((addr) => {
      goalsSheet.getCell(addr).alignment = { vertical: 'middle', horizontal: 'right' };
    });

    goalDocs.forEach((doc) => {
      const target = Math.round(Number(doc.targetAmount) || 0);
      const current = Math.round(Number(doc.currentAmount) || 0);
      const remain = Math.max(0, target - current);
      const pct = target > 0 ? Math.min(1, current / target) : 0;
      const r = goalsSheet.addRow([
        doc.title || '',
        normalizeRole(doc.ownerRole, 'Suami'),
        target,
        current,
        remain,
        pct,
        doc.deadline || '-'
      ]);
      r.height = 20;
      r.getCell(3).numFmt = RUPIAH_FMT;
      r.getCell(4).numFmt = RUPIAH_FMT;
      r.getCell(5).numFmt = RUPIAH_FMT;
      r.getCell(6).numFmt = '0%';
      [3, 4, 5, 6].forEach((c) => {
        r.getCell(c).alignment = { vertical: 'middle', horizontal: 'right' };
      });
    });

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(arrayBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="paradisaland-keuangan-${fileSuffix}.xlsx"`,
        'Cache-Control': 'no-store'
      }
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal membuat file Excel.' },
      { status: 500 }
    );
  }
}
