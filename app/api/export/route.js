import { NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { getDb } from '@/lib/mongodb';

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

function styleHeaderRow(row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF4F46E5' }
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF3730A3' } }
    };
  });
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const month = normalizeMonth(searchParams.get('month'));

    const db = await getDb();
    const [txDocs, budgetDoc] = await Promise.all([
      db
        .collection('transactions')
        .find({ month })
        .sort({ date: -1, createdAt: -1 })
        .toArray(),
      db.collection('budgets').findOne({ month })
    ]);

    const transactions = txDocs.map((doc) => ({
      date: doc.date || '',
      type: doc.type === 'income' ? 'income' : 'expense',
      category: doc.category || 'Lainnya',
      amount: Math.round(Number(doc.amount) || 0),
      note: doc.note || '',
      createdBy: doc.createdBy || ''
    }));

    const budgetLimit = budgetDoc ? Math.round(Number(budgetDoc.limit) || 0) : 0;

    let totalIncome = 0;
    let totalExpense = 0;
    const expenseByCat = {};

    transactions.forEach((tx) => {
      if (tx.type === 'income') {
        totalIncome += tx.amount;
      } else {
        totalExpense += tx.amount;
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
      { header: 'Tanggal', key: 'date', width: 14 },
      { header: 'Tipe', key: 'typeLabel', width: 15 },
      { header: 'Kategori', key: 'category', width: 22 },
      { header: 'Nominal', key: 'amount', width: 18 },
      { header: 'Catatan', key: 'note', width: 34 },
      { header: 'Penginput', key: 'createdBy', width: 16 }
    ];

    styleHeaderRow(txSheet.getRow(1));
    txSheet.getCell('E1').alignment = { vertical: 'middle', horizontal: 'right' };

    transactions.forEach((tx, index) => {
      const isIncome = tx.type === 'income';
      const row = txSheet.addRow({
        no: index + 1,
        date: tx.date,
        typeLabel: isIncome ? 'Pemasukan' : 'Pengeluaran',
        category: tx.category,
        amount: tx.amount,
        note: tx.note,
        createdBy: tx.createdBy
      });

      row.height = 20;
      row.getCell('no').alignment = { vertical: 'middle', horizontal: 'center' };
      row.getCell('date').alignment = { vertical: 'middle', horizontal: 'center' };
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
      to: `G${Math.max(transactions.length + 1, 1)}`
    };

    /* ==================== SHEET 2: RINGKASAN ==================== */
    const sumSheet = workbook.addWorksheet('Ringkasan');
    sumSheet.columns = [
      { key: 'label', width: 28 },
      { key: 'value', width: 22 },
      { key: 'extra', width: 16 }
    ];

    const titleRow = sumSheet.addRow([`Paradisa Tracker — Ringkasan Bulan ${month}`]);
    titleRow.font = { bold: true, size: 14, color: { argb: 'FF1E1B4B' } };
    titleRow.height = 28;
    sumSheet.mergeCells('A1:C1');

    sumSheet.addRow([]);

    const mainHeader = sumSheet.addRow(['Keterangan', 'Nominal', 'Catatan']);
    styleHeaderRow(mainHeader);
    mainHeader.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };

    const summaryItems = [
      ['Total Pemasukan', totalIncome, `${transactions.filter((t) => t.type === 'income').length} transaksi`, 'FF059669'],
      ['Total Pengeluaran', totalExpense, `${transactions.filter((t) => t.type === 'expense').length} transaksi`, 'FFDC2626'],
      ['Saldo Bulan Ini', balance, balance >= 0 ? 'Surplus' : 'Defisit', balance >= 0 ? 'FF059669' : 'FFDC2626'],
      ['Target Budget Bulanan', budgetLimit, budgetLimit > 0 ? `${Math.round((totalExpense / budgetLimit) * 100)}% terpakai` : 'Belum diatur', 'FF0F172A']
    ];

    if (budgetLimit > 0) {
      const remaining = budgetLimit - totalExpense;
      summaryItems.push([
        remaining >= 0 ? 'Sisa Budget Bulanan' : 'Kelebihan Budget',
        Math.abs(remaining),
        remaining >= 0 ? 'Aman' : 'Melebihi target',
        remaining >= 0 ? 'FF059669' : 'FFDC2626'
      ]);
    }

    summaryItems.forEach(([label, value, note, color]) => {
      const r = sumSheet.addRow([label, value, note]);
      r.height = 21;
      r.getCell(1).font = { bold: label === 'Saldo Bulan Ini' };
      const valCell = r.getCell(2);
      valCell.numFmt = RUPIAH_FMT;
      valCell.alignment = { vertical: 'middle', horizontal: 'right' };
      valCell.font = { bold: true, color: { argb: color } };
      r.getCell(3).font = { color: { argb: 'FF64748B' } };
    });

    sumSheet.addRow([]);
    const catHeader = sumSheet.addRow(['Pengeluaran per Kategori', 'Total', 'Persentase']);
    styleHeaderRow(catHeader);
    catHeader.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
    catHeader.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };

    const catEntries = Object.entries(expenseByCat).sort((a, b) => b[1] - a[1]);
    if (catEntries.length === 0) {
      sumSheet.addRow(['Belum ada pengeluaran', 0, '0%']);
    } else {
      catEntries.forEach(([catName, catTotal]) => {
        const pct = totalExpense > 0 ? catTotal / totalExpense : 0;
        const r = sumSheet.addRow([catName, catTotal, pct]);
        r.height = 20;
        r.getCell(2).numFmt = RUPIAH_FMT;
        r.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
        r.getCell(3).numFmt = '0%';
        r.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
      });
    }

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(arrayBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="paradisa-tracker-${month}.xlsx"`,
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
