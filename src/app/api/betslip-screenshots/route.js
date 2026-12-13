import { NextResponse } from 'next/server';
import { getR2Bucket, uploadToR2, deleteFromR2 } from '../../../lib/storage';

export const dynamic = 'force-dynamic';

// ── Bet slip result screenshots manifest ────────────────────────────────────
// GET  /api/betslip-screenshots  -> { success, screenshots: [{ key, url }] }
// POST /api/betslip-screenshots  { action: "add" | "remove", key }
const MANIFEST_KEY = 'betslip-screenshots/manifest.json';
const PREFIX = 'betslip-screenshots/';
const MAX_SHOTS = 60;

async function readKeys(bucket) {
  const obj = await bucket.get(MANIFEST_KEY);
  if (!obj) return [];
  let data;
  try {
    data = JSON.parse(await obj.text());
  } catch {
    return [];
  }
  const list = Array.isArray(data) ? data : data && data.screenshots;
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => (typeof item === 'string' ? item : item && item.key))
    .filter((key) => typeof key === 'string' && key.startsWith(PREFIX) && !key.includes('..'));
}

function toPayload(keys) {
  return keys.map((key) => ({ key, url: `/api/storage/${key}` }));
}

async function writeKeys(keys) {
  await uploadToR2(
    MANIFEST_KEY,
    JSON.stringify({ screenshots: keys, updatedAt: new Date().toISOString() }, null, 2),
    'application/json'
  );
}

export async function GET() {
  try {
    const bucket = await getR2Bucket();
    if (!bucket) {
      return NextResponse.json({ success: false, error: 'R2 bucket not available' }, { status: 503 });
    }
    const keys = await readKeys(bucket);
    return NextResponse.json(
      { success: true, screenshots: toPayload(keys) },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('[Betslip Screenshots GET]:', err);
    return NextResponse.json({ success: false, error: 'Could not load screenshots' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const bucket = await getR2Bucket();
    if (!bucket) {
      return NextResponse.json({ success: false, error: 'R2 bucket not available' }, { status: 503 });
    }

    const body = await req.json().catch(() => ({}));
    const action = typeof body.action === 'string' ? body.action : 'add';
    const key = typeof body.key === 'string' ? body.key.trim() : '';

    if (!key || !key.startsWith(PREFIX) || key.includes('..')) {
      return NextResponse.json({ success: false, error: 'Invalid screenshot key' }, { status: 400 });
    }
    if (action !== 'add' && action !== 'remove') {
      return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });
    }

    let keys = await readKeys(bucket);

    if (action === 'add') {
      keys = [key, ...keys.filter((k) => k !== key)].slice(0, MAX_SHOTS);
      await writeKeys(keys);
    } else {
      keys = keys.filter((k) => k !== key);
      await writeKeys(keys);
      try {
        await deleteFromR2(key);
      } catch (err) {
        // The manifest is already updated; a leftover object is harmless.
        console.error('[Betslip Screenshots] object delete failed:', err);
      }
    }

    return NextResponse.json(
      { success: true, screenshots: toPayload(keys) },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (err) {
    console.error('[Betslip Screenshots POST]:', err);
    return NextResponse.json({ success: false, error: 'Could not save screenshot list' }, { status: 500 });
  }
}
