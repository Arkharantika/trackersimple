import { NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { requireAuth } from '@/lib/auth';
import {
  CATEGORIES,
  buildTypeMap,
  getCycleDateRange,
  normalizeCycleStartDay,
  normalizeRole,
  resolveTxTypeInfo,
  resolveWalletTypeLabel
} from '@/lib/constants';
import {
  computeWalletBalances,
  mapTransaction,
  serializeDebt,
  serializeGoal,
  serializeMasterItem,
  serializeTransactionType
} from '@/lib/serializers';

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

    const [txDocs, cycleDocs, budgetDoc, goalDocs, debtDocs, typeDocs, catDocs, walletDocs, walletAggRows, walletTypeDocs] = await Promise.all([
      db.collection('transactions').find(txFilter).sort({ date: -1, createdAt: -1 }).toArray(),
      rangeMode === 'month'
        ? Promise.resolve(null)
        : db
            .collection('transactions')
            .find({ date: { $gte: cycleRange.startDate, $lte: cycleRange.endDate } })
            .toArray(),
      db.collection('budgets').findOne({ month }),
      db.collection('goals').find({}).sort({ createdAt: -1 }).toArray(),
      db.collection('debts').find({}).sort({ status: 1, dueDate: 1 }).toArray(),
      db.collection('transaction_types').find({}).sort({ sortOrder: 1, name: 1 }).toArray(),
      db.collection('categories').find({}).sort({ sortOrder: 1, name: 1 }).toArray(),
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
        .toArray(),
      db.collection('master_items').find({ group: 'wallet_type' }).sort({ sortOrder: 1, name: 1 }).toArray()
    ]);

    const transactionTypes = typeDocs.map(serializeTransactionType);
    const walletTypeItems = walletTypeDocs.map(serializeMasterItem);
    const typeMap = buildTypeMap(transactionTypes);

    const transactions = txDocs.map((d) => mapTransaction(d, month));
    const cycleTransactions = rangeMode === 'month' ? transactions : (cycleDocs || []).map((d) => mapTransaction(d, month));
    const walletBalances = computeWalletBalances(walletDocs, walletAggRows, transactionTypes);
    const goals = goalDocs.map(serializeGoal);
    const debts = debtDocs.map(serializeDebt);

    const budgetLimit = budgetDoc ? Math.round(Number(budgetDoc.limit) || 0) : 0;
    const categoryLimits = (budgetDoc && budgetDoc.categoryLimits) || {};

    let totalIncome = 0;
    let totalOperational = 0;
    let totalBills = 0;
    let totalSavings = 0;
    let totalTransfer = 0;
    let cycleExpense = 0;
    const expenseByCatCycle = {};
    const statsByRole = {};

    transactions.forEach((tx) => {
      const tInfo = resolveTxTypeInfo(tx.type, typeMap);
      if (!statsByRole[tx.role]) statsByRole[tx.role] = { income: 0, expense: 0, count: 0 };
      statsByRole[tx.role].count += 1;

      if (tInfo.isTransfer) {
        totalTransfer += tx.amount;
      } else if (tInfo.direction === 'in') {
        totalIncome += tx.amount;
        statsByRole[tx.role].income += tx.amount;
      } else if (tInfo.isSaving) {
        totalSavings += tx.amount;
      } else {
        if (tInfo.includeInDailyAvg) totalOperational += tx.amount;
        else totalBills += tx.amount;
        statsByRole[tx.role].expense += tx.amount;
      }
    });

    const totalExpense = totalOperational + totalBills;

    cycleTransactions.forEach((tx) => {
      const tInfo = resolveTxTypeInfo(tx.type, typeMap);
      if (!tInfo.isTransfer && tInfo.direction === 'out' && !tInfo.isSaving) {
        cycleExpense += tx.amount;
        expenseByCatCycle[tx.category] = (expenseByCatCycle[tx.category] || 0) + tx.amount;
      }
    });

    const totalWalletBal = walletBalances.filter((w) => w.active).reduce((s, w) => s + w.balance, 0);
    const totalSavingBal = goals.reduce((s, g) => s + g.currentAmount, 0);
    const totalReceivableOpen = debts
      .filter((d) => d.type === 'receivable' && d.status === 'open')
      .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
    const totalPayableOpen = debts
      .filter((d) => d.type === 'payable' && d.status === 'open')
      .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
    const netWorth = totalWalletBal + totalSavingBal + totalReceivableOpen - totalPayableOpen;

    const balance = totalIncome - (totalExpense + totalSavings);
    const savingRate = totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : 0;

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
      { header: 'Tipe', key: 'typeLabel', width: 13 },
      { header: 'Role', key: 'role', width: 13 },
      { header: 'Dompet', key: 'wallet', width: 24 },
      { header: 'Kategori', key: 'category', width: 22 },
      { header: 'Sub-Kategori', key: 'subCategory', width: 18 },
      { header: 'Tag / Event', key: 'tag', width: 16 },
      { header: 'Nominal', key: 'amount', width: 18 },
      { header: 'Catatan', key: 'note', width: 32 }
    ];

    styleHeaderRow(txSheet.getRow(1));
    txSheet.getCell('I1').alignment = { vertical: 'middle', horizontal: 'right' };

    transactions.forEach((tx, index) => {
      const tInfo = resolveTxTypeInfo(tx.type, typeMap);
      const isTransfer = tInfo.isTransfer;
      const typeLabel = tInfo.name;
      const colorArgb =
        tInfo.direction === 'in'
          ? 'FF059669'
          : isTransfer || tInfo.isSaving
            ? 'FF2563EB'
            : !tInfo.includeInDailyAvg
              ? 'FFD97706'
              : 'FFDC2626';
      const walletDisplay = isTransfer && tx.toWallet ? `${tx.wallet} → ${tx.toWallet}` : tx.wallet;

      const row = txSheet.addRow({
        no: index + 1,
        date: tx.date,
        typeLabel,
        role: tx.role,
        wallet: walletDisplay,
        category: tx.category,
        subCategory: tx.subCategory || '-',
        tag: tx.tag ? `#${tx.tag}` : '-',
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
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        });
      }
    });

    txSheet.autoFilter = { from: 'A1', to: `J${Math.max(transactions.length + 1, 1)}` };

    /* ==================== SHEET 2: RINGKASAN & NET WORTH ==================== */
    const sumSheet = workbook.addWorksheet('Ringkasan & Net Worth');
    sumSheet.columns = [
      { width: 30 },
      { width: 20 },
      { width: 22 },
      { width: 16 }
    ];

    const titleRow = sumSheet.addRow([`ParadisaLand — Laporan Keuangan (${periodTitle})`]);
    titleRow.font = { bold: true, size: 14, color: { argb: 'FF602626' } };
    titleRow.height = 28;
    sumSheet.mergeCells('A1:D1');
    sumSheet.addRow([]);

    const mainHeader = sumSheet.addRow(['Arus Kas Periode', 'Nominal', 'Keterangan', '']);
    styleHeaderRow(mainHeader);
    mainHeader.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };

    const summaryRows = [
      ['Total Pemasukan', totalIncome, `${transactions.filter((t) => resolveTxTypeInfo(t.type, typeMap).direction === 'in').length} transaksi`, 'FF059669'],
      ['Pengeluaran Operasional (Harian)', totalOperational, 'Masuk hitungan rata-rata harian', 'FFDC2626'],
      ['Bills / Tagihan Bulanan', totalBills, 'Kewajiban tetap / non-operasional', 'FFD97706'],
      ['Savings / Invest / Goals', totalSavings, 'Alokasi tabungan & investasi', 'FF2563EB'],
      ['Sisa Kas Bebas Periode', balance, `Saving Rate: ${savingRate}%`, balance >= 0 ? 'FF059669' : 'FFDC2626'],
      ['Total Transfer Antar Dompet', totalTransfer, `${transactions.filter((t) => t.type === 'transfer').length} transaksi`, 'FF64748B'],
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
      r.getCell(1).font = { bold: label === 'Saldo Arus Kas Periode' };
      r.getCell(2).numFmt = RUPIAH_FMT;
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(2).font = { bold: true, color: { argb: color } };
      r.getCell(3).font = { color: { argb: 'FF64748B' } };
    });

    sumSheet.addRow([]);
    const nwHeader = sumSheet.addRow(['Posisi Kekayaan Bersih (Net Worth)', 'Nominal', 'Keterangan', '']);
    styleHeaderRow(nwHeader, 'FF0F766E');
    nwHeader.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };

    [
      ['Total Saldo Dompet Aktif', totalWalletBal, `${walletBalances.filter((w) => w.active).length} dompet aktif`, 'FF0F172A'],
      ['Total Dana Saving / Tabungan', totalSavingBal, `${goals.length} kantong tabungan`, 'FF059669'],
      ['Total Piutang (Belum Diterima)', totalReceivableOpen, 'Aset tagihan ke pihak lain', 'FF2563EB'],
      ['Total Hutang (Belum Lunas)', -totalPayableOpen, 'Kewajiban yang harus dibayar', 'FFDC2626'],
      ['Estimasi Kekayaan Bersih (Net Worth)', netWorth, 'Dompet + Saving + Piutang - Hutang', netWorth >= 0 ? 'FF059669' : 'FFDC2626']
    ].forEach(([label, value, info, color]) => {
      const r = sumSheet.addRow([label, value, info]);
      r.height = 21;
      r.getCell(1).font = { bold: String(label).includes('Net Worth') };
      r.getCell(2).numFmt = RUPIAH_FMT;
      r.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
      r.getCell(2).font = { bold: true, color: { argb: color } };
      r.getCell(3).font = { color: { argb: 'FF64748B' } };
    });

    sumSheet.addRow([]);
    const roleHeader = sumSheet.addRow(['Per Anggota / Role', 'Pengeluaran', 'Pemasukan', 'Transaksi']);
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

    /* ==================== SHEET 3: SALDO DOMPET ==================== */
    const walletSheet = workbook.addWorksheet('Saldo Dompet', {
      views: [{ state: 'frozen', ySplit: 1 }]
    });
    walletSheet.columns = [
      { header: 'Nama Dompet', width: 24 },
      { header: 'Tipe', width: 18 },
      { header: 'Saldo Awal', width: 18 },
      { header: 'Total Masuk', width: 18 },
      { header: 'Total Keluar', width: 18 },
      { header: 'Transfer Masuk', width: 18 },
      { header: 'Transfer Keluar', width: 18 },
      { header: 'Saldo Aktual', width: 20 }
    ];
    styleHeaderRow(walletSheet.getRow(1), 'FF2370AA');
    ['C1', 'D1', 'E1', 'F1', 'G1', 'H1'].forEach((addr) => {
      walletSheet.getCell(addr).alignment = { vertical: 'middle', horizontal: 'right' };
    });

    walletBalances.forEach((wb) => {
      const r = walletSheet.addRow([
        wb.wallet,
        resolveWalletTypeLabel(wb.type, walletTypeItems),
        wb.initialBalance,
        wb.totalIncome,
        wb.totalExpense,
        wb.transferIn,
        wb.transferOut,
        wb.balance
      ]);
      r.height = 20;
      [3, 4, 5, 6, 7, 8].forEach((c) => {
        r.getCell(c).numFmt = RUPIAH_FMT;
        r.getCell(c).alignment = { vertical: 'middle', horizontal: 'right' };
      });
      r.getCell(8).font = { bold: true, color: { argb: wb.balance < 0 ? 'FFDC2626' : 'FF059669' } };
    });

    /* ==================== SHEET 4: BUDGET KATEGORI ==================== */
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
      if (status === 'Melebihi') r.getCell(6).font = { bold: true, color: { argb: 'FFDC2626' } };
      else if (status === 'Aman') r.getCell(6).font = { bold: true, color: { argb: 'FF059669' } };
    });

    /* ==================== SHEET 5: SAVING & TABUNGAN ==================== */
    const goalsSheet = workbook.addWorksheet('Saving & Tabungan', {
      views: [{ state: 'frozen', ySplit: 1 }]
    });
    goalsSheet.columns = [
      { header: 'Nama Kantong', width: 24 },
      { header: 'Kategori', width: 18 },
      { header: 'Dibuat Oleh', width: 14 },
      { header: 'Target', width: 18 },
      { header: 'Terkumpul', width: 18 },
      { header: 'Kurang', width: 18 },
      { header: 'Progres', width: 12 },
      { header: 'Tenggat', width: 14 }
    ];
    styleHeaderRow(goalsSheet.getRow(1), 'FF059669');
    ['D1', 'E1', 'F1', 'G1'].forEach((addr) => {
      goalsSheet.getCell(addr).alignment = { vertical: 'middle', horizontal: 'right' };
    });

    goals.forEach((g) => {
      const remain = Math.max(0, g.targetAmount - g.currentAmount);
      const pct = g.targetAmount > 0 ? Math.min(1, g.currentAmount / g.targetAmount) : 0;
      const r = goalsSheet.addRow([
        g.title,
        g.category,
        normalizeRole(g.ownerRole, 'Anggota'),
        g.targetAmount,
        g.currentAmount,
        remain,
        pct,
        g.deadline || '-'
      ]);
      r.height = 20;
      [4, 5, 6].forEach((c) => {
        r.getCell(c).numFmt = RUPIAH_FMT;
        r.getCell(c).alignment = { vertical: 'middle', horizontal: 'right' };
      });
      r.getCell(7).numFmt = '0%';
      r.getCell(7).alignment = { vertical: 'middle', horizontal: 'right' };
    });

    /* ==================== SHEET 6: HUTANG & PIUTANG ==================== */
    const debtSheet = workbook.addWorksheet('Hutang & Piutang', {
      views: [{ state: 'frozen', ySplit: 1 }]
    });
    debtSheet.columns = [
      { header: 'Jenis', width: 14 },
      { header: 'Kategori', width: 20 },
      { header: 'Pihak / Orang', width: 20 },
      { header: 'Keterangan', width: 26 },
      { header: 'Total', width: 18 },
      { header: 'Terbayar', width: 18 },
      { header: 'Sisa', width: 18 },
      { header: 'Jatuh Tempo', width: 14 },
      { header: 'Status', width: 14 }
    ];
    styleHeaderRow(debtSheet.getRow(1), 'FF8B794F');
    ['E1', 'F1', 'G1'].forEach((addr) => {
      debtSheet.getCell(addr).alignment = { vertical: 'middle', horizontal: 'right' };
    });

    debts.forEach((d) => {
      const remain = Math.max(0, d.totalAmount - d.paidAmount);
      const r = debtSheet.addRow([
        d.type === 'receivable' ? 'Piutang' : 'Hutang',
        d.category || '-',
        d.person,
        d.title,
        d.totalAmount,
        d.paidAmount,
        remain,
        d.dueDate || '-',
        d.status === 'paid' ? 'Lunas' : 'Belum Lunas'
      ]);
      r.height = 20;
      [5, 6, 7].forEach((c) => {
        r.getCell(c).numFmt = RUPIAH_FMT;
        r.getCell(c).alignment = { vertical: 'middle', horizontal: 'right' };
      });
      r.getCell(9).font = {
        bold: true,
        color: { argb: d.status === 'paid' ? 'FF059669' : 'FFDC2626' }
      };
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
