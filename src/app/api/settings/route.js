import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import {
  DEFAULT_BUDGET_PRESETS,
  DEFAULT_SAVING_PRESETS,
  QUICK_AMOUNTS,
  normalizeCycleStartDay,
  normalizePresetAmounts
} from '@/lib/constants';

export const dynamic = 'force-dynamic';

const SETTINGS_KEY = 'app_settings';

export async function GET() {
  try {
    const { db, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const doc = await db.collection('settings').findOne({ key: SETTINGS_KEY });
    return NextResponse.json({
      cycleStartDay: normalizeCycleStartDay(doc ? doc.cycleStartDay : 1),
      quickAmounts: normalizePresetAmounts(doc?.quickAmounts, QUICK_AMOUNTS),
      savingPresets: normalizePresetAmounts(doc?.savingPresets, DEFAULT_SAVING_PRESETS),
      budgetPresets: normalizePresetAmounts(doc?.budgetPresets, DEFAULT_BUDGET_PRESETS)
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal memuat pengaturan.' },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  try {
    const { db, user, errorResponse } = await requireAuth();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const existing = await db.collection('settings').findOne({ key: SETTINGS_KEY });

    const hasPresetChange =
      body.quickAmounts !== undefined ||
      body.savingPresets !== undefined ||
      body.budgetPresets !== undefined;

    if (hasPresetChange && !user.isAdmin) {
      return NextResponse.json(
        { error: 'Hanya Admin yang dapat mengubah preset nominal cepat.' },
        { status: 403 }
      );
    }

    const cycleStartDay =
      body.cycleStartDay !== undefined
        ? normalizeCycleStartDay(body.cycleStartDay)
        : normalizeCycleStartDay(existing ? existing.cycleStartDay : 1);

    const quickAmounts =
      body.quickAmounts !== undefined
        ? normalizePresetAmounts(body.quickAmounts, QUICK_AMOUNTS)
        : normalizePresetAmounts(existing?.quickAmounts, QUICK_AMOUNTS);

    const savingPresets =
      body.savingPresets !== undefined
        ? normalizePresetAmounts(body.savingPresets, DEFAULT_SAVING_PRESETS)
        : normalizePresetAmounts(existing?.savingPresets, DEFAULT_SAVING_PRESETS);

    const budgetPresets =
      body.budgetPresets !== undefined
        ? normalizePresetAmounts(body.budgetPresets, DEFAULT_BUDGET_PRESETS)
        : normalizePresetAmounts(existing?.budgetPresets, DEFAULT_BUDGET_PRESETS);

    const updatedBy = String(body.updatedBy || user.name || user.role || '').trim().slice(0, 40);

    await db.collection('settings').updateOne(
      { key: SETTINGS_KEY },
      {
        $set: {
          key: SETTINGS_KEY,
          cycleStartDay,
          quickAmounts,
          savingPresets,
          budgetPresets,
          updatedBy,
          updatedAt: new Date().toISOString()
        }
      },
      { upsert: true }
    );

    return NextResponse.json({
      ok: true,
      cycleStartDay,
      quickAmounts,
      savingPresets,
      budgetPresets
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Gagal menyimpan pengaturan.' },
      { status: 500 }
    );
  }
}
