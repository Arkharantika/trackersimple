import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { getDb } from '@/lib/mongodb';
import {
  CAT_COLORS,
  DEFAULT_CATEGORIES_SEED,
  DEFAULT_EXTRA_CATEGORIES_SEED,
  DEFAULT_MASTER_ITEMS_SEED,
  DEFAULT_TRANSACTION_TYPES_SEED,
  DEFAULT_WALLETS_SEED,
  normalizeRole,
  normalizeStatusType,
  slugifyTypeKey
} from '@/lib/constants';

export const SESSION_COOKIE_NAME = 'paradisa_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 90; // 90 hari
const DEFAULT_ADMIN_PIN = String(process.env.ADMIN_DEFAULT_PIN || '354313').trim();

function getAuthSecret() {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16) {
    return process.env.AUTH_SECRET;
  }
  const base = process.env.MONGODB_URI || 'paradisa-local-fallback-secret-key';
  return crypto.createHash('sha256').update(`${base}::paradisa_auth_v2`).digest('hex');
}

export function isValidPin(pin) {
  return /^\d{6}$/.test(String(pin || '').trim());
}

export function computePinLookup(pin) {
  const clean = String(pin || '').trim();
  return crypto.createHmac('sha256', getAuthSecret()).update(`pin_lookup:${clean}`).digest('hex');
}

export function hashPin(pin) {
  const clean = String(pin || '').trim();
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(clean, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPinHash(pin, storedHash) {
  try {
    const clean = String(pin || '').trim();
    const [salt, keyHex] = String(storedHash || '').split(':');
    if (!salt || !keyHex) return false;
    const derived = crypto.scryptSync(clean, salt, 32);
    const expected = Buffer.from(keyHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function signSessionToken(userId) {
  const payload = {
    uid: String(userId),
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SECONDS
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getAuthSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
  try {
    const [encoded, sig] = String(token || '').split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', getAuthSecret()).update(encoded).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload?.uid || !payload?.exp) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function setSessionCookie(response, userId) {
  const token = signSessionToken(userId);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS
  });
  return response;
}

export function clearSessionCookie(response) {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0
  });
  return response;
}

export function serializeUser(doc) {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    name: String(doc.name || 'Pengguna'),
    role: normalizeRole(doc.role, 'Suami'),
    isAdmin: Boolean(doc.isAdmin),
    statusType: normalizeStatusType(doc.statusType, doc.isAdmin ? 'additional' : 'info'),
    active: doc.active !== false,
    createdAt: doc.createdAt || ''
  };
}

/**
 * Inisialisasi otomatis data awal (idempoten, aman untuk DB produksi):
 * 1. Pastikan selalu ada minimal 1 akun Admin (default PIN 354313).
 * 2. Jika koleksi categories kosong, isi dengan kategori default ParadisaLand.
 * 3. Jika koleksi wallets kosong, isi dengan 4 dompet default ParadisaLand.
 */
export async function ensureSeedData(db) {
  if (globalThis._paradisaSeedPromise) {
    return globalThis._paradisaSeedPromise;
  }

  globalThis._paradisaSeedPromise = (async () => {
    const now = new Date().toISOString();

    // 1. Seed Admin default jika belum ada admin sama sekali
    const adminExists = await db.collection('users').findOne({ isAdmin: true });
    if (!adminExists) {
      const pin = isValidPin(DEFAULT_ADMIN_PIN) ? DEFAULT_ADMIN_PIN : '354313';
      try {
        await db.collection('users').insertOne({
          name: 'Admin',
          role: 'Admin',
          isAdmin: true,
          statusType: 'additional',
          pinHash: hashPin(pin),
          pinLookup: computePinLookup(pin),
          active: true,
          createdAt: now,
          updatedAt: now
        });
      } catch (err) {
        // Abaikan duplicate key jika terjadi race condition serverless
        if (err?.code !== 11000) throw err;
      }
    }

    // 2. Seed jenis transaksi bawaan jika koleksi transaction_types masih kosong
    const typeCount = await db.collection('transaction_types').countDocuments({});
    if (typeCount === 0) {
      try {
        await db.collection('transaction_types').insertMany(
          DEFAULT_TRANSACTION_TYPES_SEED.map((t) => ({
            ...t,
            active: true,
            createdAt: now,
            updatedAt: now
          })),
          { ordered: false }
        );
      } catch (err) {
        if (err?.code !== 11000) throw err;
      }
    }

    // 3. Seed kategori bawaan jika koleksi categories masih kosong
    const catCount = await db.collection('categories').countDocuments({});
    if (catCount === 0) {
      try {
        await db.collection('categories').insertMany(
          [...DEFAULT_CATEGORIES_SEED, ...DEFAULT_EXTRA_CATEGORIES_SEED].map((c) => ({
            ...c,
            active: true,
            createdAt: now,
            updatedAt: now
          })),
          { ordered: false }
        );
      } catch (err) {
        if (err?.code !== 11000) throw err;
      }
    } else {
      // Idempoten: untuk DB eksisting yang sudah punya kategori expense/income,
      // tambahkan seed awal kategori bills & savings bila belum ada sama sekali (tidak mengubah data lama).
      const extraTypes = ['bills', 'savings'];
      for (const tKey of extraTypes) {
        const exists = await db.collection('categories').countDocuments({ type: tKey });
        if (exists === 0) {
          const batch = DEFAULT_EXTRA_CATEGORIES_SEED.filter((c) => c.type === tKey);
          if (batch.length > 0) {
            try {
              await db.collection('categories').insertMany(
                batch.map((c) => ({
                  ...c,
                  active: true,
                  createdAt: now,
                  updatedAt: now
                })),
                { ordered: false }
              );
            } catch (err) {
              if (err?.code !== 11000) throw err;
            }
          }
        }
      }
    }

    // 4. Seed dompet bawaan jika koleksi wallets masih kosong
    const walletCount = await db.collection('wallets').countDocuments({});
    if (walletCount === 0) {
      try {
        await db.collection('wallets').insertMany(
          DEFAULT_WALLETS_SEED.map((w) => ({
            ...w,
            active: true,
            createdAt: now,
            updatedAt: now
          })),
          { ordered: false }
        );
      } catch (err) {
        if (err?.code !== 11000) throw err;
      }
    }

    // 5. Seed master_items per grup secara non-destruktif (wallet_type, saving_category, debt_category, role_preset)
    const groupsToSeed = ['wallet_type', 'saving_category', 'debt_category', 'role_preset'];
    for (const grp of groupsToSeed) {
      const grpCount = await db.collection('master_items').countDocuments({ group: grp });
      if (grpCount === 0) {
        const seedDocs = DEFAULT_MASTER_ITEMS_SEED.filter((item) => item.group === grp).map((item) => ({
          ...item,
          active: true,
          createdAt: now,
          updatedAt: now
        }));

        // Gabungkan kategori saving/role kustom yang mungkin sudah ada di DB eksisting
        if (grp === 'saving_category') {
          const existingGoalCats = await db.collection('goals').distinct('category', { category: { $nin: ['', null] } });
          const seen = new Set(seedDocs.map((d) => d.name.toLowerCase()));
          let order = seedDocs.length;
          existingGoalCats.forEach((c) => {
            const name = String(c || '').trim().slice(0, 50);
            if (name && !seen.has(name.toLowerCase())) {
              seen.add(name.toLowerCase());
              order += 1;
              seedDocs.push({
                group: 'saving_category',
                key: `${slugifyTypeKey(name)}_${order}`,
                name,
                color: CAT_COLORS[order % CAT_COLORS.length],
                sortOrder: order,
                active: true,
                createdAt: now,
                updatedAt: now
              });
            }
          });
        } else if (grp === 'role_preset') {
          const existingUsers = await db.collection('users').find({}).project({ role: 1, statusType: 1 }).toArray();
          const seen = new Set(seedDocs.map((d) => d.name.toLowerCase()));
          let order = seedDocs.length;
          existingUsers.forEach((u) => {
            const name = String(u.role || '').trim().slice(0, 30);
            if (name && !seen.has(name.toLowerCase())) {
              seen.add(name.toLowerCase());
              order += 1;
              seedDocs.push({
                group: 'role_preset',
                key: `${slugifyTypeKey(name)}_${order}`,
                name,
                color: CAT_COLORS[order % CAT_COLORS.length],
                statusType: normalizeStatusType(u.statusType, 'info'),
                sortOrder: order,
                active: true,
                createdAt: now,
                updatedAt: now
              });
            }
          });
        }

        if (seedDocs.length > 0) {
          try {
            await db.collection('master_items').insertMany(seedDocs, { ordered: false });
          } catch (err) {
            if (err?.code !== 11000) throw err;
          }
        }
      }
    }
  })().catch((err) => {
    globalThis._paradisaSeedPromise = null;
    throw err;
  });

  return globalThis._paradisaSeedPromise;
}

export async function getSessionUser(dbArg) {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = verifySessionToken(token);
  if (!payload || !ObjectId.isValid(payload.uid)) return null;

  const db = dbArg || (await getDb());
  await ensureSeedData(db);

  const userDoc = await db.collection('users').findOne({ _id: new ObjectId(payload.uid) });
  if (!userDoc || userDoc.active === false) return null;

  return serializeUser(userDoc);
}

export async function requireAuth(dbArg) {
  const db = dbArg || (await getDb());
  const user = await getSessionUser(db);
  if (!user) {
    return {
      db,
      user: null,
      errorResponse: NextResponse.json(
        { error: 'Sesi login tidak valid atau telah berakhir. Silakan masuk dengan PIN.' },
        { status: 401 }
      )
    };
  }
  return { db, user, errorResponse: null };
}

export async function requireAdmin(dbArg) {
  const auth = await requireAuth(dbArg);
  if (auth.errorResponse) return auth;
  if (!auth.user.isAdmin) {
    return {
      db: auth.db,
      user: auth.user,
      errorResponse: NextResponse.json(
        { error: 'Akses ditolak. Fitur ini hanya untuk Admin.' },
        { status: 403 }
      )
    };
  }
  return auth;
}

/**
 * Menentukan pemilik/identitas pencatatan (userId, role, createdBy, recordedBy):
 * - User biasa (non-Admin): SELALU terkunci ke akun login sendiri (tidak bisa override).
 * - Admin: memiliki privilege memilih "Sebagai / Atas Nama" user terdaftar (asUserId)
 *   maupun role kustom (asRole) agar laporan Analitik & Data Per Person 100% akurat.
 */
export async function resolveActorAssignment(db, currentUser, body, existingDoc = null) {
  const fallback = existingDoc
    ? {
        userId: String(existingDoc.userId || ''),
        role: normalizeRole(existingDoc.role || existingDoc.ownerRole, currentUser.role),
        createdBy: String(existingDoc.createdBy || existingDoc.role || existingDoc.ownerRole || currentUser.name),
        recordedBy: String(existingDoc.recordedBy || currentUser.name)
      }
    : {
        userId: currentUser.id,
        role: currentUser.role,
        createdBy: currentUser.name,
        recordedBy: currentUser.name
      };

  if (!currentUser?.isAdmin) {
    return fallback;
  }

  const hasExplicitUser = body?.asUserId !== undefined;
  const hasExplicitRole = body?.asRole !== undefined;
  if (!hasExplicitUser && !hasExplicitRole) {
    return fallback;
  }

  const rawUserId = String(body?.asUserId || '').trim();
  const rawRole = String(body?.asRole || '').trim();

  if (rawUserId && ObjectId.isValid(rawUserId)) {
    const targetDoc = await db.collection('users').findOne({ _id: new ObjectId(rawUserId) });
    if (targetDoc) {
      const targetUser = serializeUser(targetDoc);
      return {
        userId: targetUser.id,
        role: targetUser.role,
        createdBy: targetUser.name,
        recordedBy: currentUser.name
      };
    }
  }

  if (rawRole) {
    const cleanRole = normalizeRole(rawRole, currentUser.role);
    // Jika tidak memilih userId spesifik, cek apakah role hanya cocok dengan tepat 1 user aktif jika asUserId tidak sengaja dikosongkan
    if (!hasExplicitUser) {
      const matchedUsers = await db
        .collection('users')
        .find({
          active: { $ne: false },
          role: { $regex: `^${cleanRole.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
        })
        .toArray();
      if (matchedUsers.length === 1) {
        const targetUser = serializeUser(matchedUsers[0]);
        return {
          userId: targetUser.id,
          role: targetUser.role,
          createdBy: targetUser.name,
          recordedBy: currentUser.name
        };
      }
    }
    return {
      userId: '',
      role: cleanRole,
      createdBy: cleanRole,
      recordedBy: currentUser.name
    };
  }

  return fallback;
}

// Rate limiter sederhana in-memory untuk mencegah brute-force PIN
const loginAttempts = globalThis._paradisaLoginAttempts || new Map();
globalThis._paradisaLoginAttempts = loginAttempts;

export function checkLoginRateLimit(ip) {
  const key = String(ip || 'unknown');
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const maxAttempts = 12;

  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    return { allowed: true };
  }
  if (entry.count >= maxAttempts) {
    const retrySec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, retrySec };
  }
  return { allowed: true };
}

export function recordFailedLogin(ip) {
  const key = String(ip || 'unknown');
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const entry = loginAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: now + windowMs });
  } else {
    entry.count += 1;
  }
}

export function resetLoginRateLimit(ip) {
  loginAttempts.delete(String(ip || 'unknown'));
}
