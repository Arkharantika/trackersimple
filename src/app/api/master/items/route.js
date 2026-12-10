import { NextResponse } from 'next/server';
import { requireAdmin, requireAuth } from '@/lib/auth';
import { CAT_COLORS, normalizeStatusType, slugifyTypeKey } from '@/lib/constants';
import { VALID_MASTER_GROUPS, serializeMasterItem } from '@/lib/serializers';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const group = String(searchParams.get('group') || '').trim();
    const includeInactive = searchParams.get('includeInactive') === '1';

    const filter = {};
    if (group && VALID_MASTER_GROUPS.includes(group)) {
      filter.group = group;
    }
    if (!includeInactive) {
      filter.active = { $ne: false };
    }

    const docs = await db
      .collection('master_items')
      .find(filter)
      .sort({ group: 1, sortOrder: 1, name: 1 })
      .toArray();

    return NextResponse.json({
      items: docs.map(serializeMasterItem)
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat master item.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const { db, errorResponse } = await requireAdmin();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const group = String(body.group || '').trim();
    if (!VALID_MASTER_GROUPS.includes(group)) {
      return NextResponse.json({ error: 'Grup master item tidak valid.' }, { status: 400 });
    }

    let name = String(body.name || '').trim();
    if (group === 'tag') {
      name = name.replace(/^#+/, '').slice(0, 40);
    } else if (group === 'role_preset') {
      name = name.slice(0, 30);
    } else {
      name = name.slice(0, 50);
    }

    if (!name) {
      return NextResponse.json({ error: 'Nama item wajib diisi.' }, { status: 400 });
    }

    const dup = await db.collection('master_items').findOne({
      group,
      name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
    });
    if (dup) {
      // Jika item sudah ada namun diarsipkan, aktifkan kembali secara mulus
      if (dup.active === false) {
        const now = new Date().toISOString();
        const reactivateColor = /^#[0-9a-fA-F]{6}$/.test(String(body.color || '').trim())
          ? String(body.color).trim()
          : dup.color || CAT_COLORS[0];
        await db.collection('master_items').updateOne(
          { _id: dup._id },
          {
            $set: {
              name,
              color: reactivateColor,
              ...(group === 'role_preset'
                ? { statusType: normalizeStatusType(body.statusType, dup.statusType || 'info') }
                : {}),
              active: true,
              updatedAt: now
            }
          }
        );
        const updated = await db.collection('master_items').findOne({ _id: dup._id });
        return NextResponse.json({ item: serializeMasterItem(updated), reactivated: true }, { status: 200 });
      }
      return NextResponse.json({ error: `Item "${name}" sudah terdaftar.` }, { status: 409 });
    }

    let baseKey = slugifyTypeKey(body.key || name);
    let key = baseKey;
    let suffix = 2;
    while (await db.collection('master_items').findOne({ group, key })) {
      key = `${baseKey}_${suffix}`;
      suffix += 1;
    }

    const color = /^#[0-9a-fA-F]{6}$/.test(String(body.color || '').trim())
      ? String(body.color).trim()
      : CAT_COLORS[0];

    const count = await db.collection('master_items').countDocuments({ group });
    const now = new Date().toISOString();
    const doc = {
      group,
      key,
      name,
      color,
      ...(group === 'role_preset' ? { statusType: normalizeStatusType(body.statusType, 'info') } : {}),
      sortOrder: count + 1,
      active: true,
      createdAt: now,
      updatedAt: now
    };

    const result = await db.collection('master_items').insertOne(doc);
    return NextResponse.json(
      { item: serializeMasterItem({ _id: result.insertedId, ...doc }) },
      { status: 201 }
    );
  } catch (err) {
    if (err?.code === 11000) {
      return NextResponse.json({ error: 'Item dengan kode/nama tersebut sudah terdaftar.' }, { status: 409 });
    }
    return NextResponse.json(
      { error: err.message || 'Gagal menambah master item.' },
      { status: 500 }
    );
  }
}
