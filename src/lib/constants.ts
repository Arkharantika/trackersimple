export type RoleId = 'Suami' | 'Istri' | 'Anak';
export type TxType = 'expense' | 'income';
export type RangeMode = 'month' | 'custom' | 'all';
export type PeriodPreset = 'month' | '7d' | '30d' | 'all' | 'custom';

export interface RoleMeta {
  id: RoleId;
  label: string;
  color: string;
  soft: string;
  border: string;
  statusType: 'info' | 'error' | 'waiting';
}

export interface Transaction {
  id: string;
  date: string;
  month: string;
  type: TxType;
  category: string;
  amount: number;
  note: string;
  role: RoleId;
  wallet: string;
  createdBy: string;
  recurringId: string;
  createdAt: string;
}

export interface TrendPoint {
  month: string;
  income: number;
  expense: number;
  balance: number;
}

export interface RecurringItem {
  id: string;
  title: string;
  type: TxType;
  amount: number;
  category: string;
  wallet: string;
  role: RoleId;
  dayOfMonth: number;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
  ownerRole: RoleId;
  note: string;
}

export const ROLES: RoleMeta[] = [
  {
    id: 'Suami',
    label: 'Suami',
    color: 'var(--color-status-info-text, #1D4ED8)',
    soft: 'var(--color-accent-blue-background-fill, #EFF4FF)',
    border: 'var(--color-accent-blue-solid, #4294FA)',
    statusType: 'info'
  },
  {
    id: 'Istri',
    label: 'Istri',
    color: 'var(--color-mahogany-700, #602626)',
    soft: 'var(--color-mahogany-300, #F5EBEB)',
    border: 'var(--color-mahogany-500, #987272)',
    statusType: 'error'
  },
  {
    id: 'Anak',
    label: 'Anak',
    color: 'var(--color-status-warning-text, #854D0E)',
    soft: 'var(--color-accent-yellow-background-fill, #FDF7E9)',
    border: 'var(--color-accent-yellow-solid, #F0B51D)',
    statusType: 'waiting'
  }
];

export const ROLE_IDS: RoleId[] = ROLES.map((r) => r.id);

export const WALLETS: string[] = [
  'Cash / Tunai',
  'Transfer Bank',
  'E-Wallet / QRIS',
  'Kartu Kredit'
];

export const CATEGORIES: Record<TxType, string[]> = {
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

export const QUICK_AMOUNTS: number[] = [10000, 20000, 50000, 100000, 250000, 500000];

export function normalizeRole(value: unknown, fallback: RoleId = 'Suami'): RoleId {
  const raw = String(value || '').trim().toLowerCase();
  if (raw === 'suami') return 'Suami';
  if (raw === 'istri') return 'Istri';
  if (raw === 'anak') return 'Anak';
  return fallback;
}

export function normalizeWallet(value: unknown): string {
  const str = String(value || '').trim();
  return WALLETS.includes(str) ? str : WALLETS[0];
}

export function getRoleMeta(roleId: unknown): RoleMeta {
  return ROLES.find((r) => r.id === roleId) || ROLES[0];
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
