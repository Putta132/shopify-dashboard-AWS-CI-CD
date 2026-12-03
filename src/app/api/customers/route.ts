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
    const page = Math.max(1, Number(sp.get('page') || '1'));
    const pageSize = Math.min(100, Math.max(1, Number(sp.get('pageSize') || '15')));
    const segment = (sp.get('segment') as 'all' | 'new' | 'returning') || 'all';

    const { from, to } = getDateRange(range, customFrom, customTo);
    const provider = getDataProvider();

    const [analytics, paginated] = await Promise.all([
      provider.getCustomerAnalytics(from, to),
      provider.getCustomersPaginated({
        page,
        pageSize,
        from,
        to,
        search: sp.get('search') || undefined,
        segment,
      }),
    ]);

    return NextResponse.json({
      isMockData: (process.env.DATA_SOURCE || 'mock') === 'mock',
      analytics,
      items: paginated.items,
      pagination: paginated.pagination,
    });
  } catch (error) {
    console.error('[API /customers] Error:', error);
    return NextResponse.json({ error: 'Failed to load customer analytics' }, { status: 500 });
  }
}
