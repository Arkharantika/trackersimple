import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAdmin } from '@/lib/auth';
import { CAT_COLORS, normalizeStatusType } from '@/lib/constants';
import { serializeMasterItem } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

function escapeRegex(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function PATCH(request, { params }) {
  try {
    const { db, errorResponse } = await requireAdmin();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID item tidak valid.' }, { status: 400 });
    }

    const target = await db.collection('master_items').findOne({ _id: new ObjectId(id) });
    if (!target) {
      return NextResponse.json({ error: 'Master item tidak ditemukan.' }, { status: 404 });
    }

    const body = await request.json();
    const now = new Date().toISOString();

    // Mode reorder (naik / turun dalam grup yang sama)
    if (body.move === 'up' || body.move === 'down') {
      const siblings = await db
        .collection('master_items')
        .find({ group: target.group })
        .sort({ sortOrder: 1, name: 1 })
        .toArray();
      const idx = siblings.findIndex((s) => s._id.toString() === id);
      const swapIdx = body.move === 'up' ? idx - 1 : idx + 1;
      if (idx >= 0 && swapIdx >= 0 && swapIdx < siblings.length) {
        const reordered = [...siblings];
        const tmp = reordered[idx];
        reordered[idx] = reordered[swapIdx];
        reordered[swapIdx] = tmp;
        await db.collection('master_items').bulkWrite(
          reordered.map((item, i) => ({
            updateOne: {
              filter: { _id: item._id },
              update: { $set: { sortOrder: i + 1, updatedAt: now } }
            }
          }))
        );
      }
      const updated = await db.collection('master_items').findOne({ _id: target._id });
      return NextResponse.json({ ok: true, item: serializeMasterItem(updated) });
    }

    let name = body.name !== undefined ? String(body.name || '').trim() : target.name;
    if (target.group === 'tag') {
      name = name.replace(/^#+/, '').slice(0, 40);
    } else if (target.group === 'role_preset') {
      name = name.slice(0, 30);
    } else {
      name = name.slice(0, 50);
    }

    if (!name) {
      return NextResponse.json({ error: 'Nama item wajib diisi.' }, { status: 400 });
    }

    if (name.toLowerCase() !== String(target.name || '').toLowerCase()) {
      const dup = await db.collection('master_items').findOne({
        _id: { $ne: target._id },
        group: target.group,
        name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' }
      });
      if (dup) {
        return NextResponse.json({ error: `Item "${name}" sudah digunakan.` }, { status: 409 });
      }
    }

    const color =
      body.color !== undefined && /^#[0-9a-fA-F]{6}$/.test(String(body.color || '').trim())
        ? String(body.color).trim()
        : target.color || CAT_COLORS[0];
    const active = body.active !== undefined ? Boolean(body.active) : target.active !== false;
    const sortOrder = body.sortOrder !== undefined ? Math.max(1, Math.round(Number(body.sortOrder) || 1)) : Number(target.sortOrder) || 1;

    const updateSet = {
      name,
      color,
      active,
      sortOrder,
      updatedAt: now
    };
    if (target.group === 'role_preset') {
      updateSet.statusType = normalizeStatusType(body.statusType ?? target.statusType, 'info');
    }

    await db.collection('master_items').updateOne({ _id: target._id }, { $set: updateSet });

    // Sinkronkan perubahan nama ke koleksi terkait agar seluruh histori konsisten
    if (name !== target.name) {
      if (target.group === 'saving_category') {
        await db.collection('goals').updateMany(
          { category: target.name },
          { $set: { category: name, updatedAt: now } }
        );
      } else if (target.group === 'debt_category') {
        await db.collection('debts').updateMany(
          { category: target.name },
          { $set: { category: name, updatedAt: now } }
        );
      } else if (target.group === 'tag') {
        const tagRx = new RegExp(`^${escapeRegex(target.name)}$`, 'i');
        await Promise.all([
          db.collection('transactions').updateMany({ tag: tagRx }, { $set: { tag: name } }),
          db.collection('recurring').updateMany({ tag: tagRx }, { $set: { tag: name } })
        ]);
      }
    }

    const updated = await db.collection('master_items').findOne({ _id: target._id });
    return NextResponse.json({ ok: true, item: serializeMasterItem(updated) });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memperbarui master item.' },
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
      return NextResponse.json({ error: 'ID item tidak valid.' }, { status: 400 });
    }

    const target = await db.collection('master_items').findOne({ _id: new ObjectId(id) });
    if (!target) {
      return NextResponse.json({ error: 'Master item tidak ditemukan.' }, { status: 404 });
    }

    // Cek pemakaian di koleksi terkait
    let usedCount = 0;
    if (target.group === 'wallet_type') {
      const otherActive = await db.collection('master_items').countDocuments({
        _id: { $ne: target._id },
        group: 'wallet_type',
        active: { $ne: false }
      });
      if (otherActive === 0) {
        return NextResponse.json({ error: 'Minimal harus ada 1 tipe dompet yang aktif.' }, { status: 400 });
      }
      usedCount = await db.collection('wallets').countDocuments({ type: target.key });
    } else if (target.group === 'saving_category') {
      usedCount = await db.collection('goals').countDocuments({ category: target.name });
    } else if (target.group === 'debt_category') {
      usedCount = await db.collection('debts').countDocuments({ category: target.name });
    } else if (target.group === 'tag') {
      const tagRx = new RegExp(`^${escapeRegex(target.name)}$`, 'i');
      const [txCnt, recCnt] = await Promise.all([
        db.collection('transactions').countDocuments({ tag: tagRx }),
        db.collection('recurring').countDocuments({ tag: tagRx })
      ]);
      usedCount = txCnt + recCnt;
    }

    if (usedCount > 0) {
      await db.collection('master_items').updateOne(
        { _id: target._id },
        { $set: { active: false, updatedAt: new Date().toISOString() } }
      );
      return NextResponse.json({
        ok: true,
        id,
        archived: true,
        message: `"${target.name}" diarsipkan karena masih terpakai pada ${usedCount} data.`
      });
    }

    await db.collection('master_items').deleteOne({ _id: target._id });
    return NextResponse.json({
      ok: true,
      id,
      archived: false,
      message: `"${target.name}" berhasil dihapus.`
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menghapus master item.' },
      { status: 500 }
    );
  }
}
