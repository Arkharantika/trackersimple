import { getRoleMeta } from '@/lib/constants';

/**
 * Generates a URL-safe slug from a canonical member key:
 * - 'user:65f...' -> 'user_65f...'
 * - 'role:suami'  -> 'role_suami'
 */
export function toMemberSlug(key) {
  const str = String(key || '').trim();
  if (str.startsWith('user:')) return `user_${str.slice(5)}`;
  if (str.startsWith('role:')) return `role_${encodeURIComponent(str.slice(5))}`;
  return encodeURIComponent(str);
}

/**
 * Builds canonical member identity resolver shared by /api/analytics and /api/personal/*.
 * Handles active PIN users, inactive users with historical transactions, and legacy role-only records.
 */
export function buildMemberResolver(users) {
  const byId = new Map();
  const byRole = new Map();

  users.forEach((u) => {
    byId.set(u.id, u);
    const rk = String(u.role || 'Anggota').trim().toLowerCase();
    if (!byRole.has(rk)) byRole.set(rk, []);
    byRole.get(rk).push(u);
  });

  const membersMap = new Map();

  const registerUser = (u) => {
    const key = `user:${u.id}`;
    if (!membersMap.has(key)) {
      membersMap.set(key, {
        key,
        slug: toMemberSlug(key),
        userId: u.id,
        label: u.name,
        role: u.role,
        isAdmin: Boolean(u.isAdmin),
        active: u.active !== false,
        statusType: u.statusType
      });
    }
    return membersMap.get(key);
  };

  users.filter((u) => u.active !== false).forEach(registerUser);

  function resolveRecordMember(record) {
    const uid = String(record?.userId || '').trim();
    if (uid && byId.has(uid)) {
      return registerUser(byId.get(uid));
    }

    const rawRole = String(record?.role || record?.ownerRole || record?.createdBy || 'Anggota').trim();
    const rk = rawRole.toLowerCase();
    const roleMatches = byRole.get(rk) || [];
    if (!uid && roleMatches.length === 1) {
      return registerUser(roleMatches[0]);
    }

    const fallbackKey = `role:${rk}`;
    if (!membersMap.has(fallbackKey)) {
      const meta = getRoleMeta(rawRole, users);
      membersMap.set(fallbackKey, {
        key: fallbackKey,
        slug: toMemberSlug(fallbackKey),
        userId: '',
        label: meta.label,
        role: meta.label,
        isAdmin: false,
        active: true,
        statusType: meta.statusType
      });
    }
    return membersMap.get(fallbackKey);
  }

  function findMemberByParam(rawParam) {
    const decoded = decodeURIComponent(String(rawParam || '').trim());
    if (!decoded) return null;

    if (membersMap.has(decoded)) return membersMap.get(decoded);

    if (decoded.startsWith('user_')) {
      const candidate = `user:${decoded.slice(5)}`;
      if (membersMap.has(candidate)) return membersMap.get(candidate);
    }
    if (decoded.startsWith('role_')) {
      const candidate = `role:${decoded.slice(5).toLowerCase()}`;
      if (membersMap.has(candidate)) return membersMap.get(candidate);
    }

    const lower = decoded.toLowerCase();
    for (const m of membersMap.values()) {
      if (
        m.slug.toLowerCase() === lower ||
        m.key.toLowerCase() === lower ||
        (m.userId && m.userId === decoded) ||
        m.role.toLowerCase() === lower ||
        m.label.toLowerCase() === lower
      ) {
        return m;
      }
    }
    return null;
  }

  return {
    resolveRecordMember,
    findMemberByParam,
    membersMap
  };
}

export function getJakartaToday() {
  const now = new Date();
  return new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function normalizeMonthParam(value) {
  const str = String(value || '').trim();
  return /^\d{4}-\d{2}$/.test(str) ? str : '';
}

export function normalizeDateParam(value) {
  const str = String(value || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : '';
}

export function getDayOfWeek(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) return 0;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}
