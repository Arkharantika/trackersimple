import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { requireAdmin } from '@/lib/auth';
import { CAT_COLORS } from '@/lib/constants';
import { cleanSubCategories, serializeCategory } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    const { db, errorResponse } = await requireAdmin();
    if (errorResponse) return errorResponse;

    const { id } = await params;
    if (!ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'ID kategori tidak valid.' }, { status: 400 });
    }

    const target = await db.collection('categories').findOne({ _id: new ObjectId(id) });
    if (!target) {
      return NextResponse.json({ error: 'Kategori tidak ditemukan.' }, { status: 404 });
    }

    const body = await request.json();
    const now = new Date().toISOString();

    // Mode reorder kategori dalam jenis yang sama
    if (body.move === 'up' || body.move === 'down') {
      const siblings = await db
        .collection('categories')
        .find({ type: target.type })
        .sort({ sortOrder: 1, name: 1 })
        .toArray();
      const idx = siblings.findIndex((s) => s._id.toString() === id);
      const swapIdx = body.move === 'up' ? idx - 1 : idx + 1;
      if (idx >= 0 && swapIdx >= 0 && swapIdx < siblings.length) {
        const reordered = [...siblings];
        const tmp = reordered[idx];
        reordered[idx] = reordered[swapIdx];
        reordered[swapIdx] = tmp;
        await db.collection('categories').bulkWrite(
          reordered.map((item, i) => ({
            updateOne: {
              filter: { _id: item._id },
              update: { $set: { sortOrder: i + 1, updatedAt: now } }
            }
          }))
        );
      }
      const updated = await db.collection('categories').findOne({ _id: target._id });
      return NextResponse.json({ ok: true, category: serializeCategory(updated) });
    }

    // Mode tambah cepat 1 sub-kategori (dari inline QuickMasterModal)
    if (body.addSubCategory !== undefined) {
      const newSub = String(body.addSubCategory || '').trim().slice(0, 60);
      if (!newSub) {
        return NextResponse.json({ error: 'Nama sub-kategori wajib diisi.' }, { status: 400 });
      }
      const currentSubs = Array.isArray(target.subCategories) ? target.subCategories : [];
      const nextSubs = cleanSubCategories([...currentSubs, newSub]);
      await db.collection('categories').updateOne(
        { _id: target._id },
        { $set: { subCategories: nextSubs, updatedAt: now } }
      );
      const updated = await db.collection('categories').findOne({ _id: target._id });
      return NextResponse.json({ ok: true, category: serializeCategory(updated), addedSubCategory: newSub });
    }

    const requestedType = body.type !== undefined ? String(body.type || '').trim() : target.type;
    const validTypeDoc = requestedType
      ? await db.collection('transaction_types').findOne({ key: requestedType })
      : null;
    const nextType = validTypeDoc ? validTypeDoc.key : target.type;
    const name = body.name !== undefined ? String(body.name || '').trim().slice(0, 60) : target.name;
    const color =
      body.color !== undefined && /^#[0-9a-fA-F]{6}$/.test(String(body.color || '').trim())
        ? String(body.color).trim()
        : target.color || CAT_COLORS[0];
    const subCategories =
      body.subCategories !== undefined
        ? cleanSubCategories(body.subCategories)
        : Array.isArray(target.subCategories)
          ? target.subCategories
          : [];
    const active = body.active !== undefined ? Boolean(body.active) : target.active !== false;

    if (!name) {
      return NextResponse.json({ error: 'Nama kategori wajib diisi.' }, { status: 400 });
    }

    if (
      name.toLowerCase() !== String(target.name || '').toLowerCase() ||
      nextType !== target.type
    ) {
      const dup = await db.collection('categories').findOne({
        _id: { $ne: target._id },
        type: nextType,
        name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
      });
      if (dup) {
        return NextResponse.json(
          { error: `Kategori "${name}" sudah digunakan pada jenis tujuan.` },
          { status: 409 }
        );
      }
    }

    await db.collection('categories').updateOne(
      { _id: target._id },
      {
        $set: {
          type: nextType,
          name,
          color,
          subCategories,
          active,
          updatedAt: now
        }
      }
    );

    // Jika nama atau jenis kategori berubah, ikut perbarui referensi di transaksi, rutin, dan budget agar laporan tetap konsisten
    if (name !== target.name || nextType !== target.type) {
      await Promise.all([
        db.collection('transactions').updateMany(
          { type: target.type, category: target.name },
          { $set: { type: nextType, category: name } }
        ),
        db.collection('recurring').updateMany(
          { type: target.type, category: target.name },
          { $set: { type: nextType, category: name } }
        )
      ]);
      if (name !== target.name) {
        const budgets = await db
          .collection('budgets')
          .find({ [`categoryLimits.${target.name}`]: { $exists: true } })
          .toArray();
        for (const b of budgets) {
          const limits = { ...(b.categoryLimits || {}) };
          if (limits[target.name] !== undefined) {
            limits[name] = limits[target.name];
            delete limits[target.name];
            await db.collection('budgets').updateOne(
              { _id: b._id },
              { $set: { categoryLimits: limits, updatedAt: now } }
            );
          }
        }
      }
    }

    // Jika ada 1 atau banyak rename sub-kategori (renamedSub atau renamedSubs[]), ikut sinkronkan ke transaksi & rutin
    const renamePairs = [];
    if (body.renamedSub && body.renamedSub.from && body.renamedSub.to) {
      renamePairs.push(body.renamedSub);
    }
    if (Array.isArray(body.renamedSubs)) {
      body.renamedSubs.forEach((p) => {
        if (p && p.from && p.to) renamePairs.push(p);
      });
    }
    for (const pair of renamePairs) {
      const fromSub = String(pair.from || '').trim();
      const toSub = String(pair.to || '').trim().slice(0, 60);
      if (fromSub && toSub && fromSub !== toSub) {
        await Promise.all([
          db.collection('transactions').updateMany(
            { type: nextType, category: name, subCategory: fromSub },
            { $set: { subCategory: toSub } }
          ),
          db.collection('recurring').updateMany(
            { type: nextType, category: name, subCategory: fromSub },
            { $set: { subCategory: toSub } }
          )
        ]);
      }
    }

    const updated = await db.collection('categories').findOne({ _id: target._id });
    return NextResponse.json({ ok: true, category: serializeCategory(updated) });
  } catch (err) {
    if (err?.code === 11000) {
      return NextResponse.json({ error: 'Nama kategori sudah digunakan.' }, { status: 409 });
    }
    return NextResponse.json(
      { error: err.message || 'Gagal memperbarui kategori.' },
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
      return NextResponse.json({ error: 'ID kategori tidak valid.' }, { status: 400 });
    }

    const target = await db.collection('categories').findOne({ _id: new ObjectId(id) });
    if (!target) {
      return NextResponse.json({ error: 'Kategori tidak ditemukan.' }, { status: 404 });
    }

    const usedCount = await db.collection('transactions').countDocuments({
      type: target.type,
      category: target.name
    });

    if (usedCount > 0) {
      // Soft-delete / arsipkan agar histori lama tidak rusak
      await db.collection('categories').updateOne(
        { _id: target._id },
        { $set: { active: false, updatedAt: new Date().toISOString() } }
      );
      return NextResponse.json({
        ok: true,
        id,
        archived: true,
        message: `Kategori "${target.name}" diarsipkan karena sudah dipakai pada ${usedCount} transaksi.`
      });
    }

    await db.collection('categories').deleteOne({ _id: target._id });
    return NextResponse.json({
      ok: true,
      id,
      archived: false,
      message: `Kategori "${target.name}" berhasil dihapus.`
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menghapus kategori.' },
      { status: 500 }
    );
  }
}
