import {
  CAT_COLORS,
  DEBT_CATEGORIES,
  SAVING_CATEGORIES,
  TRANSFER_CATEGORY,
  buildTypeMap,
  normalizeRole,
  normalizeStatusType,
  normalizeWallet,
  resolveTxTypeInfo
} from '@/lib/constants';

export const VALID_WALLET_TYPES = ['cash', 'bank', 'ewallet', 'credit', 'other'];
export const VALID_MASTER_GROUPS = ['wallet_type', 'saving_category', 'debt_category', 'tag', 'role_preset'];

export function serializeMasterItem(doc) {
  return {
    id: doc._id.toString(),
    group: String(doc.group || '').trim(),
    key: String(doc.key || '').trim(),
    name: String(doc.name || '').trim(),
    color: String(doc.color || CAT_COLORS[0]),
    ...(doc.statusType ? { statusType: normalizeStatusType(doc.statusType, 'info') } : {}),
    sortOrder: Number(doc.sortOrder) || 0,
    active: doc.active !== false
  };
}

export function serializeTransactionType(doc) {
  const direction = doc.direction === 'in' ? 'in' : 'out';
  return {
    id: doc._id.toString(),
    key: String(doc.key || 'expense').trim() || 'expense',
    name: String(doc.name || 'Pengeluaran').trim(),
    direction,
    includeInDailyAvg: direction === 'in' ? false : Boolean(doc.includeInDailyAvg),
    isSaving: direction === 'in' ? false : Boolean(doc.isSaving),
    color: String(doc.color || CAT_COLORS[0]),
    sortOrder: Number(doc.sortOrder) || 0,
    active: doc.active !== false
  };
}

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
    type: String(doc.type || 'expense').trim() || 'expense',
    name: String(doc.name || ''),
    color: String(doc.color || CAT_COLORS[0]),
    subCategories: Array.isArray(doc.subCategories) ? doc.subCategories.filter(Boolean) : [],
    sortOrder: Number(doc.sortOrder) || 0,
    active: doc.active !== false
  };
}

export function serializeWallet(doc) {
  const rawType = String(doc.type || 'other').trim().slice(0, 40) || 'other';
  return {
    id: doc._id.toString(),
    name: String(doc.name || ''),
    type: rawType,
    initialBalance: Math.round(Number(doc.initialBalance) || 0),
    color: String(doc.color || CAT_COLORS[1]),
    sortOrder: Number(doc.sortOrder) || 0,
    active: doc.active !== false
  };
}

export function serializeGoal(doc) {
  const history = Array.isArray(doc.history)
    ? doc.history.map((h, idx) => ({
        id: String(h.id || `${doc._id}-${idx}`),
        action: h.action === 'withdraw' ? 'withdraw' : 'deposit',
        amount: Math.round(Number(h.amount) || 0),
        wallet: String(h.wallet || ''),
        date: String(h.date || ''),
        note: String(h.note || ''),
        recordedBy: String(h.recordedBy || '')
      }))
    : [];

  return {
    id: doc._id.toString(),
    title: String(doc.title || ''),
    category: String(doc.category || SAVING_CATEGORIES[0]),
    color: String(doc.color || '#2E7D5B'),
    targetAmount: Math.round(Number(doc.targetAmount) || 0),
    currentAmount: Math.round(Number(doc.currentAmount) || 0),
    deadline: String(doc.deadline || ''),
    ownerRole: normalizeRole(doc.ownerRole, 'Anggota'),
    userId: String(doc.userId || ''),
    createdBy: String(doc.createdBy || doc.ownerRole || 'Anggota'),
    note: String(doc.note || ''),
    history: history.slice().reverse()
  };
}

export function serializeDebt(doc) {
  const totalAmount = Math.round(Number(doc.totalAmount) || 0);
  const paidAmount = Math.max(0, Math.round(Number(doc.paidAmount) || 0));
  const status = doc.status === 'paid' || (totalAmount > 0 && paidAmount >= totalAmount) ? 'paid' : 'open';
  const payments = Array.isArray(doc.payments)
    ? doc.payments.map((p, idx) => ({
        id: String(p.id || `${doc._id}-p-${idx}`),
        date: String(p.date || ''),
        amount: Math.round(Number(p.amount) || 0),
        wallet: String(p.wallet || ''),
        note: String(p.note || ''),
        recordedBy: String(p.recordedBy || '')
      }))
    : [];

  return {
    id: doc._id.toString(),
    type: doc.type === 'receivable' ? 'receivable' : 'payable',
    category: String(doc.category || DEBT_CATEGORIES[0]),
    person: String(doc.person || ''),
    title: String(doc.title || ''),
    totalAmount,
    paidAmount,
    dueDate: String(doc.dueDate || ''),
    status,
    note: String(doc.note || ''),
    role: normalizeRole(doc.role, 'Anggota'),
    userId: String(doc.userId || ''),
    createdBy: String(doc.createdBy || ''),
    payments: payments.slice().reverse(),
    createdAt: String(doc.createdAt || '')
  };
}

export function serializeRecurring(doc) {
  const type = String(doc.type || 'expense').trim() || 'expense';
  return {
    id: doc._id.toString(),
    title: String(doc.title || ''),
    type,
    amount: Math.round(Number(doc.amount) || 0),
    category: type === 'transfer' ? TRANSFER_CATEGORY : String(doc.category || 'Lainnya'),
    subCategory: type === 'transfer' ? '' : String(doc.subCategory || ''),
    wallet: normalizeWallet(doc.wallet),
    toWallet: type === 'transfer' ? normalizeWallet(doc.toWallet) : '',
    tag: String(doc.tag ?? 'Rutin').trim().replace(/^#+/, ''),
    note: String(doc.note || ''),
    role: normalizeRole(doc.role, 'Anggota'),
    userId: String(doc.userId || ''),
    createdBy: String(doc.createdBy || doc.role || 'Anggota'),
    dayOfMonth: Math.min(28, Math.max(1, Number(doc.dayOfMonth) || 1))
  };
}

export function mapTransaction(doc, fallbackMonth = '') {
  const role = normalizeRole(doc.role || doc.createdBy, 'Anggota');
  const type = String(doc.type || 'expense').trim() || 'expense';
  return {
    id: doc._id.toString(),
    date: doc.date || '',
    month: doc.month || (doc.date ? String(doc.date).slice(0, 7) : fallbackMonth),
    type,
    category: type === 'transfer' ? TRANSFER_CATEGORY : doc.category || 'Lainnya',
    subCategory: type === 'transfer' ? '' : String(doc.subCategory || ''),
    amount: Math.round(Number(doc.amount) || 0),
    note: doc.note || '',
    tag: String(doc.tag || ''),
    role,
    wallet: normalizeWallet(doc.wallet),
    toWallet: type === 'transfer' ? normalizeWallet(doc.toWallet) : '',
    userId: String(doc.userId || ''),
    createdBy: doc.createdBy || role,
    recurringId: doc.recurringId || '',
    createdAt: doc.createdAt || ''
  };
}

export function computeWalletBalances(walletDocs, aggRows, transactionTypes = []) {
  const typeMap = buildTypeMap(transactionTypes);
  const map = new Map();
  walletDocs.forEach((w) => {
    map.set(w.name, {
      wallet: w.name,
      type: String(w.type || 'other').trim() || 'other',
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
    const info = resolveTxTypeInfo(row._id?.type, typeMap);
    const wName = normalizeWallet(row._id?.wallet);
    const toName = row._id?.toWallet ? normalizeWallet(row._id.toWallet) : '';
    const total = Math.round(Number(row.total) || 0);
    const src = ensureEntry(wName);

    if (info.isTransfer) {
      if (src) src.transferOut += total;
      const dst = ensureEntry(toName);
      if (dst) dst.transferIn += total;
    } else if (info.direction === 'in' && src) {
      src.totalIncome += total;
    } else if (src) {
      src.totalExpense += total;
    }
  });

  return Array.from(map.values()).map((item) => ({
    ...item,
    balance: item.initialBalance + item.totalIncome - item.totalExpense + item.transferIn - item.transferOut
  }));
}
