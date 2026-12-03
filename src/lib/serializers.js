import {
  CAT_COLORS,
  TRANSFER_CATEGORY,
  normalizeRole,
  normalizeWallet
} from '@/lib/constants';

export const VALID_WALLET_TYPES = ['cash', 'bank', 'ewallet', 'credit', 'other'];

export function cleanSubCategories(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  raw.forEach((item) => {
    const name = String(item || '').trim().slice(0, 60);
    const key = name.toLowerCase();
    if (name && !seen.has(key)) {
      seen.add(key);
      out.push(name);
    }
  });
  return out;
}

export function serializeCategory(doc) {
  return {
    id: doc._id.toString(),
    type: doc.type === 'income' ? 'income' : 'expense',
    name: String(doc.name || ''),
    color: String(doc.color || CAT_COLORS[0]),
    subCategories: Array.isArray(doc.subCategories) ? doc.subCategories.filter(Boolean) : [],
    sortOrder: Number(doc.sortOrder) || 0,
    active: doc.active !== false
  };
}

export function serializeWallet(doc) {
  return {
    id: doc._id.toString(),
    name: String(doc.name || ''),
    type: VALID_WALLET_TYPES.includes(doc.type) ? doc.type : 'other',
    initialBalance: Math.round(Number(doc.initialBalance) || 0),
    color: String(doc.color || CAT_COLORS[1]),
    sortOrder: Number(doc.sortOrder) || 0,
    active: doc.active !== false
  };
}

export function mapTransaction(doc, fallbackMonth = '') {
  const role = normalizeRole(doc.role || doc.createdBy, 'Suami');
  const rawType = String(doc.type || 'expense');
  const type = rawType === 'income' || rawType === 'transfer' ? rawType : 'expense';
  return {
    id: doc._id.toString(),
    date: doc.date || '',
    month: doc.month || (doc.date ? String(doc.date).slice(0, 7) : fallbackMonth),
    type,
    category: type === 'transfer' ? TRANSFER_CATEGORY : doc.category || 'Lainnya',
    subCategory: type === 'transfer' ? '' : String(doc.subCategory || ''),
    amount: Math.round(Number(doc.amount) || 0),
    note: doc.note || '',
    role,
    wallet: normalizeWallet(doc.wallet),
    toWallet: type === 'transfer' ? normalizeWallet(doc.toWallet) : '',
    userId: String(doc.userId || ''),
    createdBy: doc.createdBy || role,
    recurringId: doc.recurringId || '',
    createdAt: doc.createdAt || ''
  };
}

export function computeWalletBalances(walletDocs, aggRows) {
  const map = new Map();
  walletDocs.forEach((w) => {
    map.set(w.name, {
      wallet: w.name,
      type: VALID_WALLET_TYPES.includes(w.type) ? w.type : 'other',
      color: String(w.color || CAT_COLORS[1]),
      initialBalance: Math.round(Number(w.initialBalance) || 0),
      totalIncome: 0,
      totalExpense: 0,
      transferIn: 0,
      transferOut: 0,
      balance: Math.round(Number(w.initialBalance) || 0),
      active: w.active !== false
    });
  });

  const ensureEntry = (name) => {
    if (!name) return null;
    if (!map.has(name)) {
      map.set(name, {
        wallet: name,
        type: 'other',
        color: '#64748B',
        initialBalance: 0,
        totalIncome: 0,
        totalExpense: 0,
        transferIn: 0,
        transferOut: 0,
        balance: 0,
        active: false
      });
    }
    return map.get(name);
  };

  aggRows.forEach((row) => {
    const type = row._id?.type;
    const wName = normalizeWallet(row._id?.wallet);
    const toName = row._id?.toWallet ? normalizeWallet(row._id.toWallet) : '';
    const total = Math.round(Number(row.total) || 0);
    const src = ensureEntry(wName);

    if (type === 'income' && src) {
      src.totalIncome += total;
    } else if (type === 'transfer') {
      if (src) src.transferOut += total;
      const dst = ensureEntry(toName);
      if (dst) dst.transferIn += total;
    } else if (src) {
      src.totalExpense += total;
    }
  });

  return Array.from(map.values()).map((item) => ({
    ...item,
    balance: item.initialBalance + item.totalIncome - item.totalExpense + item.transferIn - item.transferOut
  }));
}
