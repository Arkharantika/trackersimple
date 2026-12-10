export type RoleId = string;
export type StatusPillType = 'info' | 'error' | 'waiting' | 'success' | 'additional' | 'neutral';
export type TransactionTypeDirection = 'out' | 'in';
export type TxType = string;
export type CategoryType = string;
export type WalletType = string;
export type MasterItemGroup = 'wallet_type' | 'saving_category' | 'debt_category' | 'tag' | 'role_preset';
export type DebtType = 'payable' | 'receivable';
export type DebtStatus = 'open' | 'paid';
export type RangeMode = 'month' | 'custom' | 'all';
export type PeriodPreset = 'month' | '7d' | '30d' | 'all' | 'custom';

export interface MasterItem {
  id: string;
  group: MasterItemGroup;
  key: string;
  name: string;
  color: string;
  statusType?: StatusPillType;
  sortOrder: number;
  active: boolean;
}

export interface PresetSettings {
  quickAmounts: number[];
  savingPresets: number[];
  budgetPresets: number[];
}

export interface TransactionTypeItem {
  id: string;
  key: string;
  name: string;
  direction: TransactionTypeDirection;
  includeInDailyAvg: boolean;
  isSaving: boolean;
  color: string;
  sortOrder: number;
  active: boolean;
}

export interface ResolvedTxTypeInfo {
  key: string;
  name: string;
  direction: 'out' | 'in' | 'transfer';
  includeInDailyAvg: boolean;
  isSaving: boolean;
  isTransfer: boolean;
  color: string;
}

export interface AuthUser {
  id: string;
  name: string;
  role: string;
  isAdmin: boolean;
  statusType: StatusPillType;
  active: boolean;
  createdAt?: string;
}

export interface CategoryItem {
  id: string;
  type: CategoryType;
  name: string;
  color: string;
  subCategories: string[];
  sortOrder: number;
  active: boolean;
}

export interface WalletItem {
  id: string;
  name: string;
  type: WalletType;
  initialBalance: number;
  color: string;
  sortOrder: number;
  active: boolean;
}

export interface WalletBalance {
  wallet: string;
  type: WalletType;
  color: string;
  initialBalance: number;
  totalIncome: number;
  totalExpense: number;
  transferIn: number;
  transferOut: number;
  balance: number;
  active: boolean;
}

export interface RoleMeta {
  id: string;
  label: string;
  color: string;
  soft: string;
  border: string;
  statusType: StatusPillType;
}

export interface Transaction {
  id: string;
  date: string;
  month: string;
  type: TxType;
  category: string;
  subCategory: string;
  amount: number;
  note: string;
  tag: string;
  role: string;
  wallet: string;
  toWallet: string;
  userId: string;
  createdBy: string;
  recurringId: string;
  createdAt: string;
}

export interface TrendPoint {
  month: string;
  income: number;
  expense: number;
  operationalExpense?: number;
  bills?: number;
  savings?: number;
  balance: number;
}

export interface RecurringItem {
  id: string;
  title: string;
  type: TxType;
  amount: number;
  category: string;
  subCategory: string;
  wallet: string;
  toWallet: string;
  tag: string;
  note: string;
  role: string;
  userId: string;
  createdBy: string;
  dayOfMonth: number;
}

export interface GoalHistoryItem {
  id: string;
  action: 'deposit' | 'withdraw';
  amount: number;
  wallet: string;
  date: string;
  note: string;
  recordedBy: string;
}

export interface SavingsGoal {
  id: string;
  title: string;
  category: string;
  color: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
  ownerRole: string;
  userId: string;
  createdBy: string;
  note: string;
  history: GoalHistoryItem[];
}

export interface DebtPayment {
  id: string;
  date: string;
  amount: number;
  wallet: string;
  note: string;
  recordedBy: string;
}

export interface DebtItem {
  id: string;
  type: DebtType;
  category: string;
  person: string;
  title: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  status: DebtStatus;
  note: string;
  role: string;
  userId: string;
  createdBy: string;
  payments: DebtPayment[];
  createdAt: string;
}

export const TRANSFER_CATEGORY = 'Transfer Antar Dompet';
export const ADJUSTMENT_CATEGORY = 'Penyesuaian Saldo';

export const SAVING_CATEGORIES: string[] = [
  'Dana Darurat',
  'Liburan & Wisata',
  'Pendidikan',
  'Investasi & Aset',
  'Beli Barang / Impian',
  'Kesehatan',
  'Hari Raya / Acara',
  'Lainnya'
];

export const DEBT_CATEGORIES: string[] = [
  'Cicilan Barang',
  'KPR / Properti',
  'Kartu Kredit / PayLater',
  'Pinjaman Keluarga / Teman',
  'Talangan',
  'Pinjaman Bank / KTA',
  'Lainnya'
];

export const DEFAULT_ROLE_PRESETS_SEED: Array<{ name: string; statusType: StatusPillType; color: string }> = [
  { name: 'Suami', statusType: 'info', color: '#2370AA' },
  { name: 'Istri', statusType: 'error', color: '#602626' },
  { name: 'Anak', statusType: 'waiting', color: '#D97706' },
  { name: 'Orang Tua', statusType: 'success', color: '#2E7D5B' },
  { name: 'Bersama', statusType: 'additional', color: '#0D9488' },
  { name: 'Admin', statusType: 'additional', color: '#8B794F' }
];

export const STATUS_STYLE_MAP: Record<StatusPillType, { color: string; soft: string; border: string; label: string }> = {
  info: {
    color: 'var(--color-status-info-text, #1D4ED8)',
    soft: 'var(--color-accent-blue-background-fill, #EFF4FF)',
    border: 'var(--color-accent-blue-solid, #4294FA)',
    label: 'Biru'
  },
  error: {
    color: 'var(--color-mahogany-700, #602626)',
    soft: 'var(--color-mahogany-300, #F5EBEB)',
    border: 'var(--color-mahogany-500, #987272)',
    label: 'Merah / Mahogany'
  },
  waiting: {
    color: 'var(--color-status-warning-text, #854D0E)',
    soft: 'var(--color-accent-yellow-background-fill, #FDF7E9)',
    border: 'var(--color-accent-yellow-solid, #F0B51D)',
    label: 'Kuning'
  },
  success: {
    color: 'var(--color-status-success-text, #166534)',
    soft: 'var(--color-accent-green-background-fill, #ECFDF3)',
    border: 'var(--color-accent-green-solid, #22BB68)',
    label: 'Hijau'
  },
  additional: {
    color: 'var(--color-brass-700, #8B794F)',
    soft: 'var(--color-brass-200, #F8F5EE)',
    border: 'var(--color-brass-500, #B7A67B)',
    label: 'Emas / Admin'
  },
  neutral: {
    color: 'var(--color-text-secondary, #6C7583)',
    soft: 'var(--color-black-300, #F1F5F9)',
    border: 'var(--color-black-400, #E6E9EC)',
    label: 'Abu-abu'
  }
};

export const ROLES: RoleMeta[] = [
  {
    ...STATUS_STYLE_MAP.info,
    id: 'Suami',
    label: 'Suami',
    statusType: 'info'
  },
  {
    ...STATUS_STYLE_MAP.error,
    id: 'Istri',
    label: 'Istri',
    statusType: 'error'
  },
  {
    ...STATUS_STYLE_MAP.waiting,
    id: 'Anak',
    label: 'Anak',
    statusType: 'waiting'
  }
];

export const WALLETS: string[] = [
  'Cash / Tunai',
  'Transfer Bank',
  'E-Wallet / QRIS',
  'Kartu Kredit'
];

export const WALLET_TYPES: { value: WalletType; label: string }[] = [
  { value: 'cash', label: 'Tunai / Cash' },
  { value: 'bank', label: 'Rekening Bank' },
  { value: 'ewallet', label: 'E-Wallet / QRIS' },
  { value: 'credit', label: 'Kartu Kredit' },
  { value: 'other', label: 'Lainnya' }
];

export const CATEGORIES: Record<CategoryType, string[]> = {
  expense: [
    'Makanan & Minuman',
    'Belanja Bulanan',
    'Transportasi',
    'Tagihan & Utilitas',
    'Anak & Keluarga',
    'Kesehatan',
    'Pendidikan',
    'Hiburan',
    'Tabungan & Cicilan',
    'Lainnya'
  ],
  income: [
    'Gaji',
    'Bonus',
    'Freelance',
    'Usaha / Bisnis',
    'Investasi',
    'Hadiah',
    'Lainnya'
  ]
};

export const CAT_COLORS: string[] = [
  '#602626',
  '#2370AA',
  '#2E7D5B',
  '#8B794F',
  '#F05A44',
  '#7C3AED',
  '#0D9488',
  '#EA580C',
  '#4294FA',
  '#64748B'
];

export const DEFAULT_TRANSACTION_TYPES_SEED: Array<{
  key: string;
  name: string;
  direction: TransactionTypeDirection;
  includeInDailyAvg: boolean;
  isSaving: boolean;
  color: string;
  sortOrder: number;
}> = [
  {
    key: 'expense',
    name: 'Pengeluaran',
    direction: 'out',
    includeInDailyAvg: true,
    isSaving: false,
    color: '#F05A44',
    sortOrder: 1
  },
  {
    key: 'bills',
    name: 'Bills / Tagihan Bulanan',
    direction: 'out',
    includeInDailyAvg: false,
    isSaving: false,
    color: '#D97706',
    sortOrder: 2
  },
  {
    key: 'savings',
    name: 'Savings / Invest',
    direction: 'out',
    includeInDailyAvg: false,
    isSaving: true,
    color: '#2563EB',
    sortOrder: 3
  },
  {
    key: 'income',
    name: 'Pemasukan',
    direction: 'in',
    includeInDailyAvg: false,
    isSaving: false,
    color: '#2E7D5B',
    sortOrder: 4
  }
];

export const DEFAULT_EXTRA_CATEGORIES_SEED: Array<{
  type: CategoryType;
  name: string;
  color: string;
  subCategories: string[];
  sortOrder: number;
}> = [
  {
    type: 'bills',
    name: 'Tagihan Rumah',
    color: '#D97706',
    subCategories: ['Listrik', 'Air / PDAM', 'WiFi & Internet', 'Gas / IPL'],
    sortOrder: 1
  },
  {
    type: 'bills',
    name: 'Cicilan & Kredit',
    color: '#EA580C',
    subCategories: ['Cicilan Barang', 'KPR / Sewa', 'Cicilan Kendaraan'],
    sortOrder: 2
  },
  {
    type: 'bills',
    name: 'Langganan & Asuransi',
    color: '#8B794F',
    subCategories: ['BPJS / Asuransi', 'Streaming & Cloud', 'Pulsa Pascabayar'],
    sortOrder: 3
  },
  {
    type: 'savings',
    name: 'Savings Biasa',
    color: '#2563EB',
    subCategories: ['Dana Darurat', 'Tabungan Rutin', 'Tabungan Kesehatan'],
    sortOrder: 1
  },
  {
    type: 'savings',
    name: 'Financial Goals',
    color: '#7C3AED',
    subCategories: ['Tabungan Nikah', 'DP Rumah', 'Liburan', 'Pendidikan'],
    sortOrder: 2
  },
  {
    type: 'savings',
    name: 'Investasi',
    color: '#0D9488',
    subCategories: ['Reksadana', 'Emas / Logam Mulia', 'Saham / SBN', 'Deposito'],
    sortOrder: 3
  }
];

export function slugifyTypeKey(name: string): string {
  const base = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return base || 'custom_type';
}

export function buildTypeMap(typesList?: TransactionTypeItem[]): Record<string, TransactionTypeItem> {
  const map: Record<string, TransactionTypeItem> = {};
  DEFAULT_TRANSACTION_TYPES_SEED.forEach((t, idx) => {
    map[t.key] = { id: `default-${idx}`, ...t, active: true };
  });
  if (Array.isArray(typesList)) {
    typesList.forEach((t) => {
      if (t?.key) map[t.key] = t;
    });
  }
  return map;
}

export function resolveTxTypeInfo(
  typeKey: string,
  typesOrMap?: TransactionTypeItem[] | Record<string, TransactionTypeItem>
): ResolvedTxTypeInfo {
  const key = String(typeKey || 'expense').trim() || 'expense';
  if (key === 'transfer') {
    return {
      key: 'transfer',
      name: 'Transfer',
      direction: 'transfer',
      includeInDailyAvg: false,
      isSaving: false,
      isTransfer: true,
      color: '#64748B'
    };
  }

  let found: TransactionTypeItem | undefined;
  if (Array.isArray(typesOrMap)) {
    found = typesOrMap.find((t) => t.key === key);
  } else if (typesOrMap && typeof typesOrMap === 'object') {
    found = typesOrMap[key];
  }
  if (!found) {
    const def = DEFAULT_TRANSACTION_TYPES_SEED.find((t) => t.key === key);
    if (def) {
      return { ...def, isTransfer: false };
    }
  }
  if (found) {
    return {
      key: found.key,
      name: found.name,
      direction: found.direction === 'in' ? 'in' : 'out',
      includeInDailyAvg: found.direction === 'in' ? false : Boolean(found.includeInDailyAvg),
      isSaving: found.direction === 'in' ? false : Boolean(found.isSaving),
      isTransfer: false,
      color: found.color || CAT_COLORS[0]
    };
  }

  const isIncomeFallback = key === 'income';
  return {
    key,
    name: isIncomeFallback ? 'Pemasukan' : key,
    direction: isIncomeFallback ? 'in' : 'out',
    includeInDailyAvg: !isIncomeFallback,
    isSaving: false,
    isTransfer: false,
    color: isIncomeFallback ? '#2E7D5B' : '#F05A44'
  };
}

export const DEFAULT_CATEGORIES_SEED: Array<{
  type: CategoryType;
  name: string;
  color: string;
  subCategories: string[];
  sortOrder: number;
}> = [
  { type: 'expense', name: 'Makanan & Minuman', color: '#602626', subCategories: ['Makan Harian', 'Kopi & Jajan', 'Makan Luar'], sortOrder: 1 },
  { type: 'expense', name: 'Belanja Bulanan', color: '#2370AA', subCategories: ['Sembako & Dapur', 'Kebutuhan Rumah', 'Personal Care'], sortOrder: 2 },
  { type: 'expense', name: 'Transportasi', color: '#2E7D5B', subCategories: ['BBM / Parkir', 'Tol', 'Transport Online', 'Servis Kendaraan'], sortOrder: 3 },
  { type: 'expense', name: 'Tagihan & Utilitas', color: '#8B794F', subCategories: ['Listrik', 'Air', 'Internet / WiFi', 'Pulsa & Paket Data'], sortOrder: 4 },
  { type: 'expense', name: 'Anak & Keluarga', color: '#F05A44', subCategories: ['Kebutuhan Anak', 'Orang Tua', 'Sumbangan / Sosial'], sortOrder: 5 },
  { type: 'expense', name: 'Kesehatan', color: '#7C3AED', subCategories: ['Obat & Vitamin', 'Dokter / Klinik', 'Asuransi / BPJS'], sortOrder: 6 },
  { type: 'expense', name: 'Pendidikan', color: '#0D9488', subCategories: ['SPP / Sekolah', 'Kursus / Les', 'Buku & Alat Tulis'], sortOrder: 7 },
  { type: 'expense', name: 'Hiburan', color: '#EA580C', subCategories: ['Liburan / Wisata', 'Langganan Streaming', 'Hobi'], sortOrder: 8 },
  { type: 'expense', name: 'Tabungan & Cicilan', color: '#4294FA', subCategories: ['Dana Darurat', 'Investasi', 'Cicilan'], sortOrder: 9 },
  { type: 'expense', name: 'Lainnya', color: '#64748B', subCategories: [], sortOrder: 10 },
  { type: 'income', name: 'Gaji', color: '#2E7D5B', subCategories: ['Gaji Pokok', 'Tunjangan'], sortOrder: 1 },
  { type: 'income', name: 'Bonus', color: '#0D9488', subCategories: ['THR', 'Insentif / Komisi'], sortOrder: 2 },
  { type: 'income', name: 'Freelance', color: '#2370AA', subCategories: ['Proyek', 'Konsultasi'], sortOrder: 3 },
  { type: 'income', name: 'Usaha / Bisnis', color: '#8B794F', subCategories: ['Penjualan', 'Bagi Hasil'], sortOrder: 4 },
  { type: 'income', name: 'Investasi', color: '#7C3AED', subCategories: ['Dividen / Bunga', 'Profit'], sortOrder: 5 },
  { type: 'income', name: 'Hadiah', color: '#EA580C', subCategories: [], sortOrder: 6 },
  { type: 'income', name: 'Lainnya', color: '#64748B', subCategories: [], sortOrder: 7 }
];

export const DEFAULT_WALLETS_SEED: Array<{
  name: string;
  type: WalletType;
  initialBalance: number;
  color: string;
  sortOrder: number;
}> = [
  { name: 'Cash / Tunai', type: 'cash', initialBalance: 0, color: '#2E7D5B', sortOrder: 1 },
  { name: 'Transfer Bank', type: 'bank', initialBalance: 0, color: '#2370AA', sortOrder: 2 },
  { name: 'E-Wallet / QRIS', type: 'ewallet', initialBalance: 0, color: '#7C3AED', sortOrder: 3 },
  { name: 'Kartu Kredit', type: 'credit', initialBalance: 0, color: '#602626', sortOrder: 4 }
];

export const QUICK_AMOUNTS: number[] = [10000, 20000, 50000, 100000, 250000, 500000];
export const DEFAULT_SAVING_PRESETS: number[] = [50000, 100000, 250000, 500000, 1000000];
export const DEFAULT_BUDGET_PRESETS: number[] = [3_000_000, 5_000_000, 7_500_000, 10_000_000, 15_000_000, 20_000_000];

export const DEFAULT_MASTER_ITEMS_SEED: Array<{
  group: MasterItemGroup;
  key: string;
  name: string;
  color: string;
  statusType?: StatusPillType;
  sortOrder: number;
}> = [
  ...WALLET_TYPES.map((wt, idx) => ({
    group: 'wallet_type' as MasterItemGroup,
    key: wt.value,
    name: wt.label,
    color: CAT_COLORS[idx % CAT_COLORS.length],
    sortOrder: idx + 1
  })),
  ...SAVING_CATEGORIES.map((name, idx) => ({
    group: 'saving_category' as MasterItemGroup,
    key: slugifyTypeKey(name),
    name,
    color: CAT_COLORS[(idx + 2) % CAT_COLORS.length],
    sortOrder: idx + 1
  })),
  ...DEBT_CATEGORIES.map((name, idx) => ({
    group: 'debt_category' as MasterItemGroup,
    key: slugifyTypeKey(name),
    name,
    color: CAT_COLORS[(idx + 4) % CAT_COLORS.length],
    sortOrder: idx + 1
  })),
  ...DEFAULT_ROLE_PRESETS_SEED.map((rp, idx) => ({
    group: 'role_preset' as MasterItemGroup,
    key: slugifyTypeKey(rp.name),
    name: rp.name,
    color: rp.color,
    statusType: rp.statusType,
    sortOrder: idx + 1
  }))
];

export function normalizePresetAmounts(raw: unknown, fallback: number[]): number[] {
  if (!Array.isArray(raw)) return [...fallback];
  const clean = Array.from(
    new Set(
      raw
        .map((v) => Math.round(Number(v) || 0))
        .filter((v) => Number.isFinite(v) && v > 0 && v <= 10_000_000_000)
    )
  )
    .sort((a, b) => a - b)
    .slice(0, 12);
  return clean.length > 0 ? clean : [...fallback];
}

export function resolveWalletTypeLabel(typeKey: string, walletTypeItems?: MasterItem[]): string {
  const clean = String(typeKey || 'other').trim();
  if (Array.isArray(walletTypeItems) && walletTypeItems.length > 0) {
    const matched = walletTypeItems.find(
      (item) => item.key.toLowerCase() === clean.toLowerCase() || item.name.toLowerCase() === clean.toLowerCase()
    );
    if (matched) return matched.name;
  }
  const builtIn = WALLET_TYPES.find((wt) => wt.value === clean);
  if (builtIn) return builtIn.label;
  return clean ? clean.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Lainnya';
}

export function normalizeStatusType(value: unknown, fallback: StatusPillType = 'info'): StatusPillType {
  const raw = String(value || '').trim().toLowerCase();
  if (raw === 'info' || raw === 'error' || raw === 'waiting' || raw === 'success' || raw === 'additional' || raw === 'neutral') {
    return raw;
  }
  return fallback;
}

export function normalizeRole(value: unknown, fallback = 'Anggota'): string {
  const raw = String(value || '').trim();
  if (!raw) return fallback;
  const lower = raw.toLowerCase();
  if (lower === 'suami') return 'Suami';
  if (lower === 'istri') return 'Istri';
  if (lower === 'anak') return 'Anak';
  if (lower === 'admin') return 'Admin';
  return raw.slice(0, 30);
}

export function normalizeWallet(value: unknown, allowedWallets?: string[]): string {
  const str = String(value || '').trim();
  if (!str) return (allowedWallets && allowedWallets[0]) || WALLETS[0];
  if (allowedWallets && allowedWallets.length > 0) {
    return allowedWallets.includes(str) ? str : str.slice(0, 50);
  }
  return str.slice(0, 50);
}

export function getRoleMeta(roleId: unknown, users?: AuthUser[]): RoleMeta {
  const clean = normalizeRole(roleId, 'Anggota');
  if (users && users.length > 0) {
    const matched = users.find((u) => u.role.toLowerCase() === clean.toLowerCase() || u.name.toLowerCase() === clean.toLowerCase());
    if (matched) {
      const st = normalizeStatusType(matched.statusType, matched.isAdmin ? 'additional' : 'info');
      return {
        ...STATUS_STYLE_MAP[st],
        id: clean,
        label: clean,
        statusType: st
      };
    }
  }
  const builtIn = ROLES.find((r) => r.id.toLowerCase() === clean.toLowerCase());
  if (builtIn) return builtIn;
  if (clean.toLowerCase() === 'admin') {
    return { ...STATUS_STYLE_MAP.additional, id: 'Admin', label: 'Admin', statusType: 'additional' };
  }
  return {
    ...STATUS_STYLE_MAP.neutral,
    id: clean,
    label: clean,
    statusType: 'neutral'
  };
}

export function getInitials(name: string): string {
  const parts = String(name || 'PL').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function canUserModifyTransaction(user: AuthUser | null | undefined, tx: Transaction): boolean {
  if (!user) return false;
  if (user.isAdmin) return true;
  if (tx.userId) return tx.userId === user.id;
  return tx.role.toLowerCase() === user.role.toLowerCase();
}

export function getTodayDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayMonth(): string {
  return getTodayDate().slice(0, 7);
}

export function shiftMonth(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getMonthShortLabel(monthStr: string): string {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '';
  const [y, m] = monthStr.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
    month: 'short',
    year: '2-digit'
  });
}

export function getMonthFullLabel(monthStr: string): string {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '';
  const [y, m] = monthStr.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric'
  });
}

export function parseDateParts(dateStr: string): { day: string; monthShort: string; year: string } {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return { day: '--', monthShort: '---', year: '----' };
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return {
    day: String(d).padStart(2, '0'),
    monthShort: dt.toLocaleDateString('id-ID', { month: 'short' }),
    year: String(y)
  };
}

export function getMonthDateRange(monthStr: string): { startDate: string; endDate: string } {
  const safe = /^\d{4}-\d{2}$/.test(String(monthStr || '')) ? monthStr : getTodayMonth();
  const [y, m] = safe.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    startDate: `${safe}-01`,
    endDate: `${safe}-${String(lastDay).padStart(2, '0')}`
  };
}

export function shiftDateDays(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function countDaysInclusive(startStr: string, endStr: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startStr || '') || !/^\d{4}-\d{2}-\d{2}$/.test(endStr || '')) {
    return 1;
  }
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);
  const diffMs = new Date(ey, em - 1, ed).getTime() - new Date(sy, sm - 1, sd).getTime();
  return Math.max(1, Math.round(diffMs / 86400000) + 1);
}

export function diffDaysFromToday(targetDate: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate || '')) return null;
  const today = getTodayDate();
  const [ty, tm, td] = today.split('-').map(Number);
  const [ey, em, ed] = targetDate.split('-').map(Number);
  const diffMs = new Date(ey, em - 1, ed).getTime() - new Date(ty, tm - 1, td).getTime();
  return Math.round(diffMs / 86400000);
}

export function normalizeCycleStartDay(value: unknown): number {
  const num = Math.round(Number(value) || 1);
  return Math.min(31, Math.max(1, num));
}

function clampDateInMonth(monthStr: string, day: number): string {
  const [y, m] = monthStr.split('-').map(Number);
  const maxDay = new Date(y, m, 0).getDate();
  const safeDay = Math.min(Math.max(1, day), maxDay);
  return `${monthStr}-${String(safeDay).padStart(2, '0')}`;
}

export function getCycleDateRange(monthStr: string, cycleStartDay = 1): { startDate: string; endDate: string } {
  const safeMonth = /^\d{4}-\d{2}$/.test(String(monthStr || '')) ? monthStr : getTodayMonth();
  const d = normalizeCycleStartDay(cycleStartDay);

  if (d === 1) {
    return getMonthDateRange(safeMonth);
  }

  if (d <= 14) {
    const startDate = clampDateInMonth(safeMonth, d);
    const nextStart = clampDateInMonth(shiftMonth(safeMonth, 1), d);
    const endDate = shiftDateDays(nextStart, -1);
    return { startDate, endDate };
  }

  const prevMonth = shiftMonth(safeMonth, -1);
  const startDate = clampDateInMonth(prevMonth, d);
  const nextStart = clampDateInMonth(safeMonth, d);
  const endDate = shiftDateDays(nextStart, -1);
  return { startDate, endDate };
}

export function getCycleMonthForDate(dateStr: string, cycleStartDay = 1): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) {
    return getTodayMonth();
  }
  const d = normalizeCycleStartDay(cycleStartDay);
  const calMonth = dateStr.slice(0, 7);
  if (d === 1) return calMonth;

  const candidates = [calMonth, shiftMonth(calMonth, 1), shiftMonth(calMonth, -1)];
  for (const m of candidates) {
    const { startDate, endDate } = getCycleDateRange(m, d);
    if (dateStr >= startDate && dateStr <= endDate) {
      return m;
    }
  }
  return calMonth;
}

export function getCurrentCycleMonth(cycleStartDay = 1): string {
  return getCycleMonthForDate(getTodayDate(), cycleStartDay);
}

export function resolveRecurringDateInCycle(
  monthStr: string,
  dayOfMonth: number,
  cycleStartDay = 1
): string {
  const safeDay = Math.min(28, Math.max(1, Math.round(Number(dayOfMonth) || 1)));
  const { startDate, endDate } = getCycleDateRange(monthStr, cycleStartDay);
  const candidateMonths = Array.from(new Set([startDate.slice(0, 7), monthStr, endDate.slice(0, 7)]));

  for (const m of candidateMonths) {
    const candidate = clampDateInMonth(m, safeDay);
    if (candidate >= startDate && candidate <= endDate) {
      return candidate;
    }
  }
  return startDate;
}

export function formatRupiah(amount: number | string): string {
  const num = Math.round(Number(amount) || 0);
  const sign = num < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(num).toLocaleString('id-ID')}`;
}

export function formatCompactRupiah(amount: number | string): string {
  const num = Math.abs(Math.round(Number(amount) || 0));
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1).replace('.0', '')}M`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace('.0', '')}jt`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}rb`;
  return String(num);
}

export function formatNumericInput(raw: string | number): string {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits ? Number(digits).toLocaleString('id-ID') : '';
}

export function parseNumericInput(raw: string | number): number {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

export function formatDateDisplay(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}
