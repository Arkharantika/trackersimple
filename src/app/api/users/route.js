import { NextResponse } from 'next/server';
import {
  computePinLookup,
  hashPin,
  isValidPin,
  requireAdmin,
  serializeUser
} from '@/lib/auth';
import { normalizeRole, normalizeStatusType } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { db, errorResponse } = await requireAdmin();
    if (errorResponse) return errorResponse;

    const docs = await db
      .collection('users')
      .find({})
      .sort({ isAdmin: -1, createdAt: 1 })
      .toArray();

    return NextResponse.json({
      users: docs.map(serializeUser)
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat daftar pengguna.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const { db, errorResponse } = await requireAdmin();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const name = String(body.name || '').trim().slice(0, 40);
    const role = normalizeRole(body.role, name || 'Anggota');
    const isAdmin = Boolean(body.isAdmin);
    const statusType = normalizeStatusType(body.statusType, isAdmin ? 'additional' : 'info');
    const pin = String(body.pin || '').trim();

    if (!name) {
      return NextResponse.json({ error: 'Nama pengguna wajib diisi.' }, { status: 400 });
    }
    if (!role) {
      return NextResponse.json({ error: 'Role anggota wajib diisi.' }, { status: 400 });
    }
    if (!isValidPin(pin)) {
      return NextResponse.json({ error: 'PIN wajib tepat 6 digit angka.' }, { status: 400 });
    }

    const pinLookup = computePinLookup(pin);
    const duplicate = await db.collection('users').findOne({ pinLookup });
    if (duplicate) {
      return NextResponse.json(
        { error: 'PIN 6 digit tersebut sudah dipakai oleh pengguna lain. Gunakan PIN yang berbeda.' },
        { status: 409 }
      );
    }

    const now = new Date().toISOString();
    const doc = {
      name,
      role,
      isAdmin,
      statusType,
      pinHash: hashPin(pin),
      pinLookup,
      active: true,
      createdAt: now,
      updatedAt: now
    };

    const result = await db.collection('users').insertOne(doc);
    return NextResponse.json(
      {
        user: serializeUser({ _id: result.insertedId, ...doc })
      },
      { status: 201 }
    );
  } catch (err) {
    if (err?.code === 11000) {
      return NextResponse.json(
        { error: 'PIN 6 digit tersebut sudah digunakan pengguna lain.' },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: err.message || 'Gagal menambahkan pengguna.' },
      { status: 500 }
    );
  }
}
