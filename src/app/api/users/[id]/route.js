import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import {
  computePinLookup,
  hashPin,
  isValidPin,
  requireAdmin,
  serializeUser
} from '@/lib/auth';
import { normalizeRole, normalizeStatusType } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    const { db, user: currentUser, errorResponse } = await requireAdmin();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID pengguna tidak valid.' }, { status: 400 });
    }

    const target = await db.collection('users').findOne({ _id: new ObjectId(id) });
    if (!target) {
      return NextResponse.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    }

    const body = await request.json();
    const name = body.name !== undefined ? String(body.name || '').trim().slice(0, 40) : target.name;
    const role = body.role !== undefined ? normalizeRole(body.role, name || 'Anggota') : target.role;
    const isAdmin = body.isAdmin !== undefined ? Boolean(body.isAdmin) : Boolean(target.isAdmin);
    const statusType =
      body.statusType !== undefined
        ? normalizeStatusType(body.statusType, isAdmin ? 'additional' : 'info')
        : target.statusType || 'info';
    const active = body.active !== undefined ? Boolean(body.active) : target.active !== false;

    if (!name) {
      return NextResponse.json({ error: 'Nama pengguna wajib diisi.' }, { status: 400 });
    }

    // Lindungi agar selalu ada minimal 1 Admin aktif
    const wasActiveAdmin = Boolean(target.isAdmin) && target.active !== false;
    const willBeActiveAdmin = isAdmin && active;
    if (wasActiveAdmin && !willBeActiveAdmin) {
      const otherAdmins = await db.collection('users').countDocuments({
        _id: { $ne: target._id },
        isAdmin: true,
        active: { $ne: false }
      });
      if (otherAdmins === 0) {
        return NextResponse.json(
          { error: 'Minimal harus ada 1 akun Admin yang aktif.' },
          { status: 400 }
        );
      }
      if (id === currentUser.id && !active) {
        return NextResponse.json(
          { error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' },
          { status: 400 }
        );
      }
    }

    const updateFields = {
      name,
      role,
      isAdmin,
      statusType,
      active,
      updatedAt: new Date().toISOString()
    };

    const rawPin = body.pin !== undefined ? String(body.pin || '').trim() : '';
    if (rawPin) {
      if (!isValidPin(rawPin)) {
        return NextResponse.json({ error: 'PIN baru wajib tepat 6 digit angka.' }, { status: 400 });
      }
      const pinLookup = computePinLookup(rawPin);
      const duplicate = await db.collection('users').findOne({
        pinLookup,
        _id: { $ne: target._id }
      });
      if (duplicate) {
        return NextResponse.json(
          { error: 'PIN 6 digit tersebut sudah digunakan pengguna lain.' },
          { status: 409 }
        );
      }
      updateFields.pinHash = hashPin(rawPin);
      updateFields.pinLookup = pinLookup;
    }

    await db.collection('users').updateOne({ _id: target._id }, { $set: updateFields });
    const updated = await db.collection('users').findOne({ _id: target._id });

    return NextResponse.json({ ok: true, user: serializeUser(updated) });
  } catch (err) {
    if (err?.code === 11000) {
      return NextResponse.json(
        { error: 'PIN 6 digit tersebut sudah digunakan pengguna lain.' },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: err.message || 'Gagal memperbarui pengguna.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, { params }) {
  try {
    const { db, user: currentUser, errorResponse } = await requireAdmin();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID pengguna tidak valid.' }, { status: 400 });
    }

    if (id === currentUser.id) {
      return NextResponse.json(
        { error: 'Anda tidak dapat menghapus akun yang sedang dipakai login.' },
        { status: 400 }
      );
    }

    const target = await db.collection('users').findOne({ _id: new ObjectId(id) });
    if (!target) {
      return NextResponse.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    }

    if (target.isAdmin) {
      const otherAdmins = await db.collection('users').countDocuments({
        _id: { $ne: target._id },
        isAdmin: true,
        active: { $ne: false }
      });
      if (otherAdmins === 0) {
        return NextResponse.json(
          { error: 'Tidak dapat menghapus satu-satunya Admin aktif.' },
          { status: 400 }
        );
      }
    }

    await db.collection('users').deleteOne({ _id: target._id });
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menghapus pengguna.' },
      { status: 500 }
    );
  }
}
