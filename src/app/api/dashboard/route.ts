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
    const thresholdParam = Number(sp.get('threshold') || '5');
    const threshold = Number.isFinite(thresholdParam) && thresholdParam >= 1 ? thresholdParam : 5;

    const { from, to } = getDateRange(range, customFrom, customTo);
    const provider = getDataProvider();

    const [overview, sales, products, ordersOverview, recentOrders, inventory] = await Promise.all([
      provider.getDashboardOverview(from, to, threshold),
      provider.getSalesAnalytics(from, to, range === '12m' ? 'monthly' : 'daily'),
      provider.getProductPerformance(from, to),
      provider.getOrdersOverview(from, to),
      provider.getOrdersPaginated({ page: 1, pageSize: 6, from, to }),
      provider.getInventoryOverview(threshold),
    ]);

    return NextResponse.json({
      isMockData: (process.env.DATA_SOURCE || 'mock') === 'mock',
      overview,
      revenueOverTime: sales.revenueOverTime,
      ordersOverTime: sales.ordersOverTime,
      salesByCategory: sales.salesByCategory,
      salesByBrand: sales.salesByBrand,
      orderStatusBreakdown: ordersOverview.orderStatusBreakdown,
      topSellingProducts: products.topSellingProducts.slice(0, 5),
      recentOrders: recentOrders.items,
      lowStockAlerts: inventory.lowStockAlerts.slice(0, 5),
    });
  } catch (error) {
    console.error('[API /dashboard] Error:', error);
    return NextResponse.json({ error: 'Failed to load dashboard overview' }, { status: 500 });
  }
}
