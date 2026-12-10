import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAdmin } from '@/lib/auth';
import { CAT_COLORS } from '@/lib/constants';
import { serializeTransactionType } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    const { db, errorResponse } = await requireAdmin();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID jenis transaksi tidak valid.' }, { status: 400 });
    }

    const target = await db.collection('transaction_types').findOne({ _id: new ObjectId(id) });
    if (!target) {
      return NextResponse.json({ error: 'Jenis transaksi tidak ditemukan.' }, { status: 404 });
    }

    const body = await request.json();
    const now = new Date().toISOString();

    // Mode reorder (naik / turun)
    if (body.move === 'up' || body.move === 'down') {
      const siblings = await db
        .collection('transaction_types')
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
        await db.collection('transaction_types').bulkWrite(
          reordered.map((item, i) => ({
            updateOne: {
              filter: { _id: item._id },
              update: { $set: { sortOrder: i + 1, updatedAt: now } }
            }
          }))
        );
      }
      const updated = await db.collection('transaction_types').findOne({ _id: target._id });
      return NextResponse.json({ ok: true, transactionType: serializeTransactionType(updated) });
    }

    const name = body.name !== undefined ? String(body.name || '').trim().slice(0, 50) : target.name;
    const direction =
      body.direction !== undefined ? (body.direction === 'in' ? 'in' : 'out') : target.direction === 'in' ? 'in' : 'out';
    const includeInDailyAvg =
      direction === 'in'
        ? false
        : body.includeInDailyAvg !== undefined
          ? Boolean(body.includeInDailyAvg)
          : Boolean(target.includeInDailyAvg);
    const isSaving =
      direction === 'in'
        ? false
        : body.isSaving !== undefined
          ? Boolean(body.isSaving)
          : Boolean(target.isSaving);
    const color =
      body.color !== undefined && /^#[0-9a-fA-F]{6}$/.test(String(body.color || '').trim())
        ? String(body.color).trim()
        : target.color || CAT_COLORS[0];
    const active = body.active !== undefined ? Boolean(body.active) : target.active !== false;

    if (!name) {
      return NextResponse.json({ error: 'Nama jenis transaksi wajib diisi.' }, { status: 400 });
    }

    // Pastikan minimal masih ada 1 jenis 'out' aktif dan 1 jenis 'in' aktif
    if (!active || direction !== target.direction) {
      const otherSameDir = await db.collection('transaction_types').countDocuments({
        _id: { $ne: target._id },
        direction: target.direction,
        active: { $ne: false }
      });
      if (otherSameDir === 0) {
        return NextResponse.json(
          {
            error: `Minimal harus ada 1 jenis "${target.direction === 'in' ? 'Uang Masuk' : 'Uang Keluar'}" yang aktif.`
          },
          { status: 400 }
        );
      }
    }

    if (name.toLowerCase() !== String(target.name || '').toLowerCase()) {
      const dup = await db.collection('transaction_types').findOne({
        _id: { $ne: target._id },
        name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
      });
      if (dup) {
        return NextResponse.json(
          { error: `Jenis transaksi "${name}" sudah digunakan.` },
          { status: 409 }
        );
      }
    }

    await db.collection('transaction_types').updateOne(
      { _id: target._id },
      {
        $set: {
          name,
          direction,
          includeInDailyAvg,
          isSaving,
          color,
          active,
          updatedAt: now
        }
      }
    );

    const updated = await db.collection('transaction_types').findOne({ _id: target._id });
    return NextResponse.json({ ok: true, transactionType: serializeTransactionType(updated) });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memperbarui jenis transaksi.' },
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
      return NextResponse.json({ error: 'ID jenis transaksi tidak valid.' }, { status: 400 });
    }

    const target = await db.collection('transaction_types').findOne({ _id: new ObjectId(id) });
    if (!target) {
      return NextResponse.json({ error: 'Jenis transaksi tidak ditemukan.' }, { status: 404 });
    }

    const otherSameDir = await db.collection('transaction_types').countDocuments({
      _id: { $ne: target._id },
      direction: target.direction,
      active: { $ne: false }
    });
    if (otherSameDir === 0) {
      return NextResponse.json(
        {
          error: `Tidak dapat menghapus jenis terakhir bertipe "${target.direction === 'in' ? 'Uang Masuk' : 'Uang Keluar'}".`
        },
        { status: 400 }
      );
    }

    const [txUsed, catUsed] = await Promise.all([
      db.collection('transactions').countDocuments({ type: target.key }),
      db.collection('categories').countDocuments({ type: target.key })
    ]);

    if (txUsed > 0 || catUsed > 0) {
      await db.collection('transaction_types').updateOne(
        { _id: target._id },
        { $set: { active: false, updatedAt: new Date().toISOString() } }
      );
      return NextResponse.json({
        ok: true,
        id,
        archived: true,
        message: `Jenis "${target.name}" diarsipkan karena masih terhubung dengan ${txUsed} transaksi / ${catUsed} kategori.`
      });
    }

    await db.collection('transaction_types').deleteOne({ _id: target._id });
    return NextResponse.json({
      ok: true,
      id,
      archived: false,
      message: `Jenis "${target.name}" berhasil dihapus permanen.`
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menghapus jenis transaksi.' },
      { status: 500 }
    );
  }
}
