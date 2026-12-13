import { NextResponse } from 'next/server';
import { getLatestAccumsAction, getPerformanceResultsAction } from '../../actions';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const phone = searchParams.get('phone') || null;
    const deviceId = searchParams.get('deviceId') || null;

    const accums = await getLatestAccumsAction(phone, deviceId);
    const performance = await getPerformanceResultsAction();

    return NextResponse.json({ 
      success: true, 
      accums: accums || {}, 
      performance: performance || [] 
    });
  } catch (err) {
    console.error("[API /api/accums Error]:", err);
    return NextResponse.json({ success: false, error: err.message, accums: {}, performance: [] }, { status: 500 });
  }
}
