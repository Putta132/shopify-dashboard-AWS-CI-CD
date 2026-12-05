'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  IndianRupee,
  ShoppingCart,
  Package,
  AlertTriangle,
  PackageX,
  Users,
  TrendingUp,
  CreditCard,
  ArrowRight,
} from 'lucide-react';
import { useDashboardContext } from '@/components/providers/DashboardContext';
import { getClientCache, setClientCache } from '@/lib/utils/client-cache';
import { KPICard } from '@/components/ui/KPICard';
import { Badge, getStatusBadgeVariant } from '@/components/ui/Badge';
import { DemoBanner } from '@/components/ui/DemoBanner';
import { KPISkeletonGrid, ChartSkeleton, TableSkeleton } from '@/components/ui/LoadingSkeleton';
import { ErrorState } from '@/components/ui/States';
import {
  ChartCard,
  RevenueComparisonChart,
  OrdersBarChart,
  HorizontalBreakdownChart,
  OrderStatusDonutChart,
} from '@/components/charts/AnalyticsCharts';
import { formatINR, formatNumberIN } from '@/lib/utils/currency';
import { formatDate } from '@/lib/utils/dates';
import { DashboardOverview, ChartDataPoint } from '@/lib/types/dashboard';
import { ProductAnalytics } from '@/lib/types/product';
import { Order } from '@/lib/types/order';
import { InventoryItem } from '@/lib/types/inventory';

interface DashboardPayload {
  overview: DashboardOverview;
  revenueOverTime: ChartDataPoint[];
  ordersOverTime: ChartDataPoint[];
  salesByCategory: { name: string; value: number; count: number }[];
  salesByBrand: { name: string; value: number; count: number }[];
  orderStatusBreakdown: { status: string; count: number; color: string }[];
  topSellingProducts: ProductAnalytics[];
  recentOrders: Order[];
  lowStockAlerts: InventoryItem[];
}

function pctChange(curr: number, prev: number): { change: number | null; type: 'increase' | 'decrease' | 'neutral' } {
  if (!prev || prev === 0) return { change: null, type: 'neutral' };
  const diff = ((curr - prev) / prev) * 100;
  return {
    change: diff,
    type: diff > 0.2 ? 'increase' : diff < -0.2 ? 'decrease' : 'neutral',
  };
}

export default function OverviewPage() {
  const { dateRange, customFrom, customTo, lowStockThreshold, setStockAlerts } = useDashboardContext();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        range: dateRange,
        threshold: String(lowStockThreshold),
      });
      if (dateRange === 'custom' && customFrom && customTo) {
        qs.set('from', customFrom);
        qs.set('to', customTo);
      }
      const res = await fetch(`/api/dashboard?${qs.toString()}`);
      if (!res.ok) throw new Error('Failed to load executive overview');
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [dateRange, customFrom, customTo, lowStockThreshold]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({
      range: dateRange,
      threshold: String(lowStockThreshold),
    });
    if (dateRange === 'custom' && customFrom && customTo) {
      qs.set('from', customFrom);
      qs.set('to', customTo);
    }
    const cacheKey = `dashboard:${qs.toString()}`;
    const cached = getClientCache<DashboardPayload>(cacheKey);

    const loader: Promise<DashboardPayload> = cached
      ? Promise.resolve(cached)
      : Promise.resolve()
          .then(() => {
            if (active) setLoading(true);
            return fetch(`/api/dashboard?${qs.toString()}`);
          })
          .then((res) => {
            if (!res.ok) throw new Error('Failed to load executive overview');
            return res.json();
          });

    loader
      .then((json) => {
        if (!cached) {
          setClientCache(cacheKey, json, 2 * 60 * 1000);
          // Quietly warm Sales and Orders caches in the background for instant tab switching
          const salesQs = new URLSearchParams({ range: dateRange, granularity: 'daily' });
          const ordersQs = new URLSearchParams({ range: dateRange, page: '1', pageSize: '15' });
          if (dateRange === 'custom' && customFrom && customTo) {
            salesQs.set('from', customFrom);
            salesQs.set('to', customTo);
            ordersQs.set('from', customFrom);
            ordersQs.set('to', customTo);
          }
          const salesKey = `sales:${salesQs.toString()}`;
          const ordersKey = `orders:${ordersQs.toString()}`;
          if (!getClientCache(salesKey)) {
            fetch(`/api/sales?${salesQs.toString()}`)
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (d) setClientCache(salesKey, d, 3 * 60 * 1000);
              })
              .catch(() => null);
          }
          if (!getClientCache(ordersKey)) {
            fetch(`/api/orders?${ordersQs.toString()}`)
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (d) setClientCache(ordersKey, d, 3 * 60 * 1000);
              })
              .catch(() => null);
          }
        }
        if (active) {
          setData(json);
          setError(null);
          if (json?.overview) {
            setStockAlerts({
              lowStockCount: json.overview.lowStockProducts || 0,
              outOfStockCount: json.overview.outOfStockProducts || 0,
            });
          }
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unknown error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dateRange, customFrom, customTo, lowStockThreshold, setStockAlerts]);

  if (loading) {
    return (
      <div className="space-y-6">
        <DemoBanner />
        <KPISkeletonGrid count={8} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
        <TableSkeleton />
      </div>
    );
  }

  if (error || !data) {
    return <ErrorState message={error || 'Unable to load overview'} onRetry={fetchData} />;
  }

  const { overview } = data;
  const salesTrend = pctChange(overview.totalSales, overview.previousPeriod.totalSales);
  const netTrend = pctChange(overview.netSales, overview.previousPeriod.netSales);
  const ordersTrend = pctChange(overview.totalOrders, overview.previousPeriod.totalOrders);
  const aovTrend = pctChange(overview.averageOrderValue, overview.previousPeriod.averageOrderValue);

  const topCategory = data.salesByCategory[0];

  return (
    <div className="space-y-6">
      <DemoBanner />

      {/* 8 Executive KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <KPICard
          title="Total Sales"
          value={formatINR(overview.totalSales)}
          previousValue={formatINR(overview.previousPeriod.totalSales)}
          change={salesTrend.change}
          changeType={salesTrend.type}
          tooltip="Gross merchandise sales (subtotal before discounts and refunds) for non-cancelled orders."
          icon={<IndianRupee className="w-4 h-4" />}
        />
        <KPICard
          title="Net Sales"
          value={formatINR(overview.netSales)}
          previousValue={formatINR(overview.previousPeriod.netSales)}
          change={netTrend.change}
          changeType={netTrend.type}
          tooltip="Total Sales minus order discounts and issued refunds."
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <KPICard
          title="Total Orders"
          value={formatNumberIN(overview.totalOrders)}
          previousValue={formatNumberIN(overview.previousPeriod.totalOrders)}
          change={ordersTrend.change}
          changeType={ordersTrend.type}
          tooltip="Active non-cancelled orders placed in the selected date range (excludes cancelled orders shown on the Orders page)."
          icon={<ShoppingCart className="w-4 h-4" />}
        />
        <KPICard
          title="Average Order Value"
          value={formatINR(overview.averageOrderValue)}
          previousValue={formatINR(overview.previousPeriod.averageOrderValue)}
          change={aovTrend.change}
          changeType={aovTrend.type}
          tooltip="Total Sales divided by Total Orders."
          icon={<CreditCard className="w-4 h-4" />}
        />
        <KPICard
          title="Total Products"
          value={formatNumberIN(overview.totalProducts)}
          tooltip="Active and draft catalog products tracked in Ryders Arena."
          icon={<Package className="w-4 h-4" />}
        />
        <KPICard
          title="Low Stock Products"
          value={formatNumberIN(overview.lowStockProducts)}
          tooltip="Products with total inventory above 0 but below the configured threshold."
          icon={<AlertTriangle className="w-4 h-4 text-amber-400" />}
        />
        <KPICard
          title="Out-of-Stock Products"
          value={formatNumberIN(overview.outOfStockProducts)}
          tooltip="Products with 0 available inventory across all variants."
          icon={<PackageX className="w-4 h-4 text-red-400" />}
        />
        <KPICard
          title="Returning Customers"
          value={formatNumberIN(overview.returningCustomers)}
          tooltip="Customers with more than 1 order who purchased during the selected period."
          icon={<Users className="w-4 h-4" />}
        />
      </div>

      {/* Business Performance Summary Banner */}
      <div className="rounded-xl border border-emerald-500/20 bg-gradient-to-r from-emerald-500/10 via-[#111111] to-[#111111] p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Executive Performance Summary</h2>
            <p className="mt-1 text-xs text-gray-300 leading-relaxed">
              Ryders Arena generated <span className="text-emerald-400 font-semibold">{formatINR(overview.netSales)}</span> in net sales across{' '}
              <span className="text-white font-semibold">{overview.totalOrders}</span> orders.
              {topCategory && (
                <>
                  {' '}Top-performing category is <span className="text-emerald-400 font-semibold">{topCategory.name}</span> ({formatINR(topCategory.value)}).
                </>
              )}{' '}
              {overview.lowStockProducts + overview.outOfStockProducts} catalog products require restocking attention.
            </p>
          </div>
          <Link
            href="/dashboard/sales"
            className="inline-flex items-center gap-1.5 self-start md:self-center shrink-0 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-black hover:bg-emerald-400 transition-colors"
          >
            Deep-Dive Sales
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Primary Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Revenue Over Time & Period Comparison" subtitle="Current period vs. previous equivalent period (INR)">
          <RevenueComparisonChart data={data.revenueOverTime} showComparison />
        </ChartCard>
        <ChartCard title="Orders Over Time" subtitle="Order volume trend for selected period">
          <OrdersBarChart data={data.ordersOverTime} />
        </ChartCard>
      </div>

      {/* Category, Brand & Order Status Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ChartCard title="Sales by Category" subtitle="Best-performing product categories">
          <HorizontalBreakdownChart data={data.salesByCategory} />
        </ChartCard>
        <ChartCard title="Sales by Brand" subtitle="Top motorcycle gear & accessory brands">
          <HorizontalBreakdownChart data={data.salesByBrand} barColor="#3b82f6" />
        </ChartCard>
        <ChartCard title="Order Status Breakdown" subtitle="Fulfillment & cancellation distribution">
          <OrderStatusDonutChart data={data.orderStatusBreakdown} />
        </ChartCard>
      </div>

      {/* Bottom Operational Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Top-Selling Products */}
        <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Top-Selling Products</h3>
            <Link href="/dashboard/products" className="text-xs text-emerald-400 hover:underline">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {data.topSellingProducts.map((p) => (
              <div key={p.productId} className="flex items-center justify-between gap-3 rounded-lg bg-[#161616] p-2.5 border border-[#222]">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white truncate">{p.title}</p>
                  <p className="text-[11px] text-gray-500">
                    {p.vendor} • {p.unitsSold} units sold
                  </p>
                </div>
                <span className="text-xs font-semibold text-emerald-400 shrink-0">{formatINR(p.revenue)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Orders */}
        <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Recent Orders</h3>
            <Link href="/dashboard/orders" className="text-xs text-emerald-400 hover:underline">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {data.recentOrders.slice(0, 5).map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-3 rounded-lg bg-[#161616] p-2.5 border border-[#222]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-white">{o.orderNumber}</span>
                    <Badge variant={getStatusBadgeVariant(o.financialStatus)}>{o.financialStatus.replace('_', ' ')}</Badge>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    {formatDate(o.createdAt)} • {o.shippingAddress?.city || 'India'}
                  </p>
                </div>
                <span className="text-xs font-semibold text-white shrink-0">{formatINR(o.totalPrice)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Low-Stock Alerts</h3>
            <Link href="/dashboard/inventory" className="text-xs text-emerald-400 hover:underline">
              Manage
            </Link>
          </div>
          <div className="space-y-3">
            {data.lowStockAlerts.slice(0, 5).map((item) => (
              <div key={item.variantId} className="flex items-center justify-between gap-3 rounded-lg bg-[#161616] p-2.5 border border-[#222]">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white truncate">{item.productTitle}</p>
                  <p className="text-[11px] text-gray-500">
                    {item.variantTitle} • SKU: {item.sku}
                  </p>
                </div>
                <Badge variant={item.inventoryQuantity === 0 ? 'error' : 'warning'}>
                  {item.inventoryQuantity} left
                </Badge>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
