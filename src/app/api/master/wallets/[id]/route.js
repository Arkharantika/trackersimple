import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAdmin } from '@/lib/auth';
import { CAT_COLORS } from '@/lib/constants';
import { VALID_WALLET_TYPES, serializeWallet } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    const { db, errorResponse } = await requireAdmin();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID dompet tidak valid.' }, { status: 400 });
    }

    const target = await db.collection('wallets').findOne({ _id: new ObjectId(id) });
    if (!target) {
      return NextResponse.json({ error: 'Dompet tidak ditemukan.' }, { status: 404 });
    }

    const body = await request.json();
    const name = body.name !== undefined ? String(body.name || '').trim().slice(0, 50) : target.name;
    const type =
      body.type !== undefined && VALID_WALLET_TYPES.includes(body.type)
        ? body.type
        : target.type || 'other';
    const initialBalance =
      body.initialBalance !== undefined
        ? Math.round(Number(body.initialBalance) || 0)
        : Math.round(Number(target.initialBalance) || 0);
    const color =
      body.color !== undefined && /^#[0-9a-fA-F]{6}$/.test(String(body.color || '').trim())
        ? String(body.color).trim()
        : target.color || CAT_COLORS[1];
    const active = body.active !== undefined ? Boolean(body.active) : target.active !== false;

    if (!name) {
      return NextResponse.json({ error: 'Nama dompet wajib diisi.' }, { status: 400 });
    }

    if (name.toLowerCase() !== String(target.name || '').toLowerCase()) {
      const dup = await db.collection('wallets').findOne({
        _id: { $ne: target._id },
        name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
      });
      if (dup) {
        return NextResponse.json({ error: `Dompet "${name}" sudah digunakan.` }, { status: 409 });
      }
    }

    const now = new Date().toISOString();
    await db.collection('wallets').updateOne(
      { _id: target._id },
      { $set: { name, type, initialBalance, color, active, updatedAt: now } }
    );

    if (name !== target.name) {
      await Promise.all([
        db.collection('transactions').updateMany({ wallet: target.name }, { $set: { wallet: name } }),
        db.collection('transactions').updateMany({ toWallet: target.name }, { $set: { toWallet: name } }),
        db.collection('recurring').updateMany({ wallet: target.name }, { $set: { wallet: name } })
      ]);
    }

    const updated = await db.collection('wallets').findOne({ _id: target._id });
    return NextResponse.json({ ok: true, wallet: serializeWallet(updated) });
  } catch (err) {
    if (err?.code === 11000) {
      return NextResponse.json({ error: 'Nama dompet sudah digunakan.' }, { status: 409 });
    }
    return NextResponse.json(
      { error: err.message || 'Gagal memperbarui dompet.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request, { params }) {
  try {
    const { db, errorResponse } = await requireAdmin();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID dompet tidak valid.' }, { status: 400 });
    }

    const target = await db.collection('wallets').findOne({ _id: new ObjectId(id) });
    if (!target) {
      return NextResponse.json({ error: 'Dompet tidak ditemukan.' }, { status: 404 });
    }

    const usedCount = await db.collection('transactions').countDocuments({
      $or: [{ wallet: target.name }, { toWallet: target.name }]
    });

    if (usedCount > 0) {
      await db.collection('wallets').updateOne(
        { _id: target._id },
        { $set: { active: false, updatedAt: new Date().toISOString() } }
      );
      return NextResponse.json({
        ok: true,
        id,
        archived: true,
        message: `Dompet "${target.name}" diarsipkan karena dipakai pada ${usedCount} transaksi.`
      });
    }

    await db.collection('wallets').deleteOne({ _id: target._id });
    return NextResponse.json({
      ok: true,
      id,
      archived: false,
      message: `Dompet "${target.name}" berhasil dihapus.`
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menghapus dompet.' },
      { status: 500 }
    );
  }
}
