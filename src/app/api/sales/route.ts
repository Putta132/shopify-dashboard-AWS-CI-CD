import { NextRequest, NextResponse } from 'next/server';
import { getDataProvider } from '@/lib/data';
import { getDateRange } from '@/lib/utils/dates';
import { requireApiSession } from '@/lib/auth/session';

export async function GET(req: NextRequest) {
  const unauthorized = await requireApiSession(req.cookies);
  if (unauthorized) return unauthorized;
  try {
    const sp = req.nextUrl.searchParams;
    const range = sp.get('range') || '30d';
    const customFrom = sp.get('from') || undefined;
    const customTo = sp.get('to') || undefined;
    const granularity = (sp.get('granularity') as 'daily' | 'weekly' | 'monthly' | 'yearly') || 'daily';

    const { from, to } = getDateRange(range, customFrom, customTo);
    const provider = getDataProvider();
    const sales = await provider.getSalesAnalytics(from, to, granularity);

    return NextResponse.json({
      isMockData: (process.env.DATA_SOURCE || 'mock') === 'mock',
      ...sales,
    });
  } catch (error) {
    console.error('[API /sales] Error:', error);
    return NextResponse.json({ error: 'Failed to load sales analytics' }, { status: 500 });
  }
}
