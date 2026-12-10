import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAdmin } from '@/lib/auth';
import { CAT_COLORS, slugifyTypeKey } from '@/lib/constants';
import { serializeWallet } from '@/lib/serializers';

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
    const now = new Date().toISOString();

    // Mode reorder dompet (naik / turun)
    if (body.move === 'up' || body.move === 'down') {
      const siblings = await db
        .collection('wallets')
        .find({})
        .sort({ sortOrder: 1, name: 1 })
        .toArray();
      const idx = siblings.findIndex((s) => s._id.toString() === id);
      const swapIdx = body.move === 'up' ? idx - 1 : idx + 1;
      if (idx >= 0 && swapIdx >= 0 && swapIdx < siblings.length) {
        const reordered = [...siblings];
        const tmp = reordered[idx];
        reordered[idx] = reordered[swapIdx];
        reordered[swapIdx] = tmp;
        await db.collection('wallets').bulkWrite(
          reordered.map((item, i) => ({
            updateOne: {
              filter: { _id: item._id },
              update: { $set: { sortOrder: i + 1, updatedAt: now } }
            }
          }))
        );
      }
      const updated = await db.collection('wallets').findOne({ _id: target._id });
      return NextResponse.json({ ok: true, wallet: serializeWallet(updated) });
    }

    const name = body.name !== undefined ? String(body.name || '').trim().slice(0, 50) : target.name;
    const rawType = body.type !== undefined ? String(body.type || '').trim().slice(0, 40) : '';
    const type = rawType ? slugifyTypeKey(rawType) : target.type || 'other';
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

    await db.collection('wallets').updateOne(
      { _id: target._id },
      { $set: { name, type, initialBalance, color, active, updatedAt: now } }
    );

    if (name !== target.name) {
      await Promise.all([
        db.collection('transactions').updateMany({ wallet: target.name }, { $set: { wallet: name } }),
        db.collection('transactions').updateMany({ toWallet: target.name }, { $set: { toWallet: name } }),
        db.collection('recurring').updateMany({ wallet: target.name }, { $set: { wallet: name } }),
        db.collection('recurring').updateMany({ toWallet: target.name }, { $set: { toWallet: name } }),
        db.collection('goals').updateMany(
          { 'history.wallet': target.name },
          { $set: { 'history.$[elem].wallet': name } },
          { arrayFilters: [{ 'elem.wallet': target.name }] }
        ),
        db.collection('debts').updateMany(
          { 'payments.wallet': target.name },
          { $set: { 'payments.$[elem].wallet': name } },
          { arrayFilters: [{ 'elem.wallet': target.name }] }
        )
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
