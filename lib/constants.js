export const ROLES = [
  { id: 'Suami', label: 'Suami', color: '#2563eb', soft: '#eff6ff', border: '#bfdbfe' },
  { id: 'Istri', label: 'Istri', color: '#db2777', soft: '#fdf2f8', border: '#fbcfe8' },
  { id: 'Anak', label: 'Anak', color: '#d97706', soft: '#fffbeb', border: '#fde68a' }
];

export const ROLE_IDS = ROLES.map((r) => r.id);

export const WALLETS = [
  'Cash / Tunai',
  'Transfer Bank',
  'E-Wallet / QRIS',
  'Kartu Kredit'
];

export const CATEGORIES = {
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

export const CAT_COLORS = [
  '#4f46e5',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#64748b'
];

export const QUICK_AMOUNTS = [10000, 20000, 50000, 100000, 250000, 500000];

export function normalizeRole(value, fallback = 'Suami') {
  const raw = String(value || '').trim().toLowerCase();
  if (raw === 'suami') return 'Suami';
  if (raw === 'istri') return 'Istri';
  if (raw === 'anak') return 'Anak';
  return fallback;
}

export function normalizeWallet(value) {
  const str = String(value || '').trim();
  return WALLETS.includes(str) ? str : WALLETS[0];
}

export function getRoleMeta(roleId) {
  return ROLES.find((r) => r.id === roleId) || ROLES[0];
}

export function getTodayDate() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayMonth() {
  return getTodayDate().slice(0, 7);
}

export function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getMonthShortLabel(monthStr) {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '';
  const [y, m] = monthStr.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
    month: 'short',
    year: '2-digit'
  });
}

export function getMonthFullLabel(monthStr) {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '';
  const [y, m] = monthStr.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric'
  });
}

export function parseDateParts(dateStr) {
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

export function getMonthDateRange(monthStr) {
  const safe = /^\d{4}-\d{2}$/.test(String(monthStr || '')) ? monthStr : getTodayMonth();
  const [y, m] = safe.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    startDate: `${safe}-01`,
    endDate: `${safe}-${String(lastDay).padStart(2, '0')}`
  };
}

export function shiftDateDays(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function countDaysInclusive(startStr, endStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startStr || '') || !/^\d{4}-\d{2}-\d{2}$/.test(endStr || '')) {
    return 1;
  }
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);
  const diffMs = new Date(ey, em - 1, ed) - new Date(sy, sm - 1, sd);
  return Math.max(1, Math.round(diffMs / 86400000) + 1);
}

export function normalizeCycleStartDay(value) {
  const num = Math.round(Number(value) || 1);
  return Math.min(31, Math.max(1, num));
}

function clampDateInMonth(monthStr, day) {
  const [y, m] = monthStr.split('-').map(Number);
  const maxDay = new Date(y, m, 0).getDate();
  const safeDay = Math.min(Math.max(1, day), maxDay);
  return `${monthStr}-${String(safeDay).padStart(2, '0')}`;
}

/**
 * Menghitung rentang tanggal (startDate s/d endDate) untuk suatu bulan siklus (YYYY-MM)
 * berdasarkan tanggal awal bulan (cycleStartDay 1..31).
 * - Tgl 1: kalender normal (1 s/d akhir bulan).
 * - Tgl 2..14: mulai tgl D di bulan M s/d H-1 tgl D di bulan M+1.
 * - Tgl 15..31 (siklus gajian akhir bulan): mulai tgl D di bulan M-1 s/d H-1 tgl D di bulan M.
 * Aman untuk bulan pendek seperti Februari (otomatis menyesuaikan akhir bulan, tanpa gap/overlap).
 */
export function getCycleDateRange(monthStr, cycleStartDay = 1) {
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

export function getCycleMonthForDate(dateStr, cycleStartDay = 1) {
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

export function getCurrentCycleMonth(cycleStartDay = 1) {
  return getCycleMonthForDate(getTodayDate(), cycleStartDay);
}

export function formatRupiah(amount) {
  const num = Math.round(Number(amount) || 0);
  const sign = num < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(num).toLocaleString('id-ID')}`;
}

export function formatCompactRupiah(amount) {
  const num = Math.abs(Math.round(Number(amount) || 0));
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(1).replace('.0', '')}M`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace('.0', '')}jt`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}rb`;
  return String(num);
}

export function formatNumericInput(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits ? Number(digits).toLocaleString('id-ID') : '';
}

export function parseNumericInput(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

export function formatDateDisplay(dateStr) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}
