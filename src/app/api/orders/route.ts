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

    const { from, to } = getDateRange(range, customFrom, customTo);
    const provider = getDataProvider();

    const [overview, paginated] = await Promise.all([
      provider.getOrdersOverview(from, to),
      provider.getOrdersPaginated({
        page,
        pageSize,
        from,
        to,
        filters: {
          search: sp.get('search') || undefined,
          paymentStatus: sp.get('paymentStatus') || undefined,
          fulfillmentStatus: sp.get('fulfillmentStatus') || undefined,
        },
      }),
    ]);

    return NextResponse.json({
      isMockData: (process.env.DATA_SOURCE || 'mock') === 'mock',
      overview,
      items: paginated.items,
      pagination: paginated.pagination,
    });
  } catch (error) {
    console.error('[API /orders] Error:', error);
    return NextResponse.json({ error: 'Failed to load orders' }, { status: 500 });
  }
}
