import { NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { getDb } from '@/lib/mongodb';
import {
  CATEGORIES,
  ROLES,
  WALLETS,
  getCycleDateRange,
  normalizeCycleStartDay,
  normalizeRole,
  normalizeWallet
} from '@/lib/constants';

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

function styleHeaderRow(row, fillArgb = 'FF4F46E5') {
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
    const { searchParams } = new URL(request.url);
    const month = normalizeMonth(searchParams.get('month'));
    const rawRangeMode = String(searchParams.get('rangeMode') || 'month').trim();
    const rangeMode = ['month', 'custom', 'all'].includes(rawRangeMode) ? rawRangeMode : 'month';
    let startDate = normalizeDate(searchParams.get('startDate'));
    let endDate = normalizeDate(searchParams.get('endDate'));
    if (startDate && endDate && startDate > endDate) {
      [startDate, endDate] = [endDate, startDate];
    }

    const db = await getDb();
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

    const [txDocs, budgetDoc, goalDocs] = await Promise.all([
      db
        .collection('transactions')
        .find(txFilter)
        .sort({ date: -1, createdAt: -1 })
        .toArray(),
      db.collection('budgets').findOne({ month }),
      db.collection('goals').find({}).sort({ createdAt: -1 }).toArray()
    ]);

    const transactions = txDocs.map((doc) => {
      const role = normalizeRole(doc.role || doc.createdBy, 'Suami');
      return {
        date: doc.date || '',
        type: doc.type === 'income' ? 'income' : 'expense',
        category: doc.category || 'Lainnya',
        role,
        wallet: normalizeWallet(doc.wallet),
        amount: Math.round(Number(doc.amount) || 0),
        note: doc.note || ''
      };
    });

    const budgetLimit = budgetDoc ? Math.round(Number(budgetDoc.limit) || 0) : 0;
    const categoryLimits = (budgetDoc && budgetDoc.categoryLimits) || {};

    let totalIncome = 0;
    let totalExpense = 0;
    const expenseByCat = {};
    const statsByRole = {};
    const statsByWallet = {};

    ROLES.forEach((r) => {
      statsByRole[r.id] = { income: 0, expense: 0, count: 0 };
    });
    WALLETS.forEach((w) => {
      statsByWallet[w] = { income: 0, expense: 0, count: 0 };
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
      } else {
        totalExpense += tx.amount;
        statsByRole[tx.role].expense += tx.amount;
        statsByWallet[tx.wallet].expense += tx.amount;
        expenseByCat[tx.category] = (expenseByCat[tx.category] || 0) + tx.amount;
      }
    });

    const balance = totalIncome - totalExpense;
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Paradisa Tracker';
    workbook.created = new Date();

    /* ==================== SHEET 1: TRANSAKSI ==================== */
    const txSheet = workbook.addWorksheet('Transaksi', {
      views: [{ state: 'frozen', ySplit: 1 }]
    });

    txSheet.columns = [
      { header: 'No', key: 'no', width: 6 },
      { header: 'Tanggal', key: 'date', width: 13 },
      { header: 'Tipe', key: 'typeLabel', width: 14 },
      { header: 'Role', key: 'role', width: 12 },
      { header: 'Dompet', key: 'wallet', width: 18 },
      { header: 'Kategori', key: 'category', width: 22 },
      { header: 'Nominal', key: 'amount', width: 18 },
      { header: 'Catatan', key: 'note', width: 34 }
    ];

    styleHeaderRow(txSheet.getRow(1));
    txSheet.getCell('G1').alignment = { vertical: 'middle', horizontal: 'right' };

    transactions.forEach((tx, index) => {
      const isIncome = tx.type === 'income';
      const row = txSheet.addRow({
        no: index + 1,
        date: tx.date,
        typeLabel: isIncome ? 'Pemasukan' : 'Pengeluaran',
        role: tx.role,
        wallet: tx.wallet,
        category: tx.category,
        amount: tx.amount,
        note: tx.note
      });

      row.height = 20;
      row.getCell('no').alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell('date').alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell('role').alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell('role').font = { bold: true };
      row.getCell('typeLabel').font = {
        bold: true,
        color: { argb: isIncome ? 'FF059669' : 'FFDC2626' }
      };

      const amountCell = row.getCell('amount');
      amountCell.numFmt = RUPIAH_FMT;
      amountCell.alignment = { vertical: 'middle', horizontal: 'right' };
      amountCell.font = {
        bold: true,
        color: { argb: isIncome ? 'FF059669' : 'FFDC2626' }
      };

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
      to: `H${Math.max(transactions.length + 1, 1)}`
    };

    /* ==================== SHEET 2: RINGKASAN ==================== */
    const sumSheet = workbook.addWorksheet('Ringkasan');
    sumSheet.columns = [
      { width: 26 },
      { width: 20 },
      { width: 20 },
      { width: 16 }
    ];

    const titleRow = sumSheet.addRow([`Paradisa Tracker — Laporan Keuangan (${periodTitle})`]);
    titleRow.font = { bold: true, size: 14, color: { argb: 'FF1E1B4B' } };
    titleRow.height = 28;
    sumSheet.mergeCells('A1:D1');
    sumSheet.addRow([]);

    const mainHeader = sumSheet.addRow(['Ringkasan Utama', 'Nominal', 'Keterangan', '']);
    styleHeaderRow(mainHeader);
    mainHeader.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };

    const summaryRows = [
      ['Total Pemasukan', totalIncome, `${transactions.filter((t) => t.type === 'income').length} transaksi`, 'FF059669'],
      ['Total Pengeluaran', totalExpense, `${transactions.filter((t) => t.type === 'expense').length} transaksi`, 'FFDC2626'],
      ['Saldo Bulan Ini', balance, balance >= 0 ? 'Surplus' : 'Defisit', balance >= 0 ? 'FF059669' : 'FFDC2626'],
      ['Target Budget Bulanan', budgetLimit, budgetLimit > 0 ? `${Math.round((totalExpense / budgetLimit) * 100)}% terpakai` : 'Belum diatur', 'FF0F172A']
    ];

    summaryRows.forEach(([label, value, info, color]) => {
      const r = sumSheet.addRow([label, value, info]);
      r.height = 21;
      r.getCell(1).font = { bold: label === 'Saldo Bulan Ini' };
      r.getCell(2).numFmt = RUPIAH_FMT;
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(2).font = { bold: true, color: { argb: color } };
      r.getCell(3).font = { color: { argb: 'FF64748B' } };
    });

    sumSheet.addRow([]);
    const roleHeader = sumSheet.addRow(['Per Anggota Keluarga', 'Pengeluaran', 'Pemasukan', 'Transaksi']);
    styleHeaderRow(roleHeader, 'FF2563EB');
    roleHeader.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
    roleHeader.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
    roleHeader.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };

    ROLES.forEach((roleObj) => {
      const st = statsByRole[roleObj.id];
      const r = sumSheet.addRow([roleObj.label, st.expense, st.income, st.count]);
      r.height = 20;
      r.getCell(1).font = { bold: true };
      r.getCell(2).numFmt = RUPIAH_FMT;
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(3).numFmt = RUPIAH_FMT;
      r.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };
    });

    sumSheet.addRow([]);
    const walletHeader = sumSheet.addRow(['Per Dompet / Metode', 'Pengeluaran', 'Pemasukan', 'Transaksi']);
    styleHeaderRow(walletHeader, 'FF0F766E');
    walletHeader.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
    walletHeader.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
    walletHeader.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };

    WALLETS.forEach((w) => {
      const st = statsByWallet[w];
      const r = sumSheet.addRow([w, st.expense, st.income, st.count]);
      r.height = 20;
      r.getCell(2).numFmt = RUPIAH_FMT;
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(3).numFmt = RUPIAH_FMT;
      r.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(4).alignment = { vertical: 'middle', horizontal: 'center' };
    });

    /* ==================== SHEET 3: BUDGET KATEGORI ==================== */
    const budgetSheet = workbook.addWorksheet('Budget Kategori', {
      views: [{ state: 'frozen', ySplit: 1 }]
    });
    budgetSheet.columns = [
      { header: 'Kategori', width: 24 },
      { header: 'Target Budget', width: 18 },
      { header: 'Terpakai', width: 18 },
      { header: 'Sisa / Lebih', width: 18 },
      { header: 'Terpakai (%)', width: 14 },
      { header: 'Status', width: 16 }
    ];
    styleHeaderRow(budgetSheet.getRow(1));
    ['B1', 'C1', 'D1', 'E1'].forEach((addr) => {
      budgetSheet.getCell(addr).alignment = { vertical: 'middle', horizontal: 'right' };
    });

    const allCats = Array.from(
      new Set([...CATEGORIES.expense, ...Object.keys(expenseByCat), ...Object.keys(categoryLimits)])
    );
    allCats.forEach((cat) => {
      const limit = Math.round(Number(categoryLimits[cat]) || 0);
      const spent = Math.round(Number(expenseByCat[cat]) || 0);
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
        'Content-Disposition': `attachment; filename="paradisa-tracker-${fileSuffix}.xlsx"`,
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
