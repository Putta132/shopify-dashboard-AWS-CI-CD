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

    const [performance, paginated] = await Promise.all([
      provider.getProductPerformance(from, to),
      provider.getProductsPaginated({
        page,
        pageSize,
        from,
        to,
        filters: {
          search: sp.get('search') || undefined,
          brand: sp.get('brand') || undefined,
          category: sp.get('category') || undefined,
          productType: sp.get('productType') || undefined,
          bikeModel: sp.get('bikeModel') || undefined,
          stockStatus: (sp.get('stockStatus') as 'all' | 'in-stock' | 'low-stock' | 'out-of-stock') || undefined,
          sortBy: sp.get('sortBy') || 'revenue',
          sortDir: (sp.get('sortDir') as 'asc' | 'desc') || 'desc',
        },
      }),
    ]);

    return NextResponse.json({
      isMockData: (process.env.DATA_SOURCE || 'mock') === 'mock',
      performance,
      items: paginated.items,
      pagination: paginated.pagination,
    });
  } catch (error) {
    console.error('[API /products] Error:', error);
    return NextResponse.json({ error: 'Failed to load product analytics' }, { status: 500 });
  }
}
