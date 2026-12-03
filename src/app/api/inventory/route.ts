import { NextRequest, NextResponse } from 'next/server';
import { getDataProvider } from '@/lib/data';
import { DEFAULT_LOW_STOCK_THRESHOLD } from '@/lib/utils/constants';
import { requireApiSession } from '@/lib/auth/session';

export async function GET(req: NextRequest) {
  const unauthorized = await requireApiSession(req.cookies);
  if (unauthorized) return unauthorized;
  try {
    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, Number(sp.get('page') || '1'));
    const pageSize = Math.min(100, Math.max(1, Number(sp.get('pageSize') || '15')));
    const threshold = Math.max(1, Number(sp.get('threshold') || String(DEFAULT_LOW_STOCK_THRESHOLD)));

    const provider = getDataProvider();
    const [overview, paginated] = await Promise.all([
      provider.getInventoryOverview(threshold),
      provider.getInventoryPaginated({
        page,
        pageSize,
        threshold,
        filters: {
          search: sp.get('search') || undefined,
          brand: sp.get('brand') || undefined,
          category: sp.get('category') || undefined,
          stockStatus: (sp.get('stockStatus') as 'all' | 'in-stock' | 'low-stock' | 'out-of-stock') || undefined,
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
    console.error('[API /inventory] Error:', error);
    return NextResponse.json({ error: 'Failed to load inventory analytics' }, { status: 500 });
  }
}
