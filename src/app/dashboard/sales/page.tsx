'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { IndianRupee, TrendingUp, Percent, RotateCcw, ShoppingCart, CreditCard } from 'lucide-react';
import { useDashboardContext } from '@/components/providers/DashboardContext';
import { getClientCache, setClientCache } from '@/lib/utils/client-cache';
import { KPICard } from '@/components/ui/KPICard';
import { DemoBanner } from '@/components/ui/DemoBanner';
import { KPISkeletonGrid, ChartSkeleton } from '@/components/ui/LoadingSkeleton';
import { ErrorState } from '@/components/ui/States';
import {
  ChartCard,
  RevenueComparisonChart,
  OrdersBarChart,
  HorizontalBreakdownChart,
} from '@/components/charts/AnalyticsCharts';
import { formatINR, formatNumberIN } from '@/lib/utils/currency';
import { SalesData } from '@/lib/types/dashboard';

interface SalesResponse extends SalesData {
  salesByBikeModel: { name: string; value: number; count: number }[];
}

function pctChange(curr: number, prev: number) {
  if (!prev || prev === 0) return { change: null, type: 'neutral' as const };
  const diff = ((curr - prev) / prev) * 100;
  return {
    change: diff,
    type: diff > 0.2 ? ('increase' as const) : diff < -0.2 ? ('decrease' as const) : ('neutral' as const),
  };
}

export default function SalesAnalyticsPage() {
  const { dateRange, customFrom, customTo } = useDashboardContext();
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('daily');
  const [data, setData] = useState<SalesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ range: dateRange, granularity });
      if (dateRange === 'custom' && customFrom && customTo) {
        qs.set('from', customFrom);
        qs.set('to', customTo);
      }
      const res = await fetch(`/api/sales?${qs.toString()}`);
      if (!res.ok) throw new Error('Failed to load sales analytics');
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [dateRange, customFrom, customTo, granularity]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({ range: dateRange, granularity });
    if (dateRange === 'custom' && customFrom && customTo) {
      qs.set('from', customFrom);
      qs.set('to', customTo);
    }
    const cacheKey = `sales:${qs.toString()}`;
    const cached = getClientCache<SalesResponse>(cacheKey);

    const loader: Promise<SalesResponse> = cached
      ? Promise.resolve(cached)
      : Promise.resolve()
          .then(() => {
            if (active) setLoading(true);
            return fetch(`/api/sales?${qs.toString()}`);
          })
          .then((res) => {
            if (!res.ok) throw new Error('Failed to load sales analytics');
            return res.json();
          });

    loader
      .then((json) => {
        if (!cached) setClientCache(cacheKey, json, 3 * 60 * 1000);
        if (active) {
          setData(json);
          setError(null);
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
  }, [dateRange, customFrom, customTo, granularity]);

  if (loading) {
    return (
      <div className="space-y-6">
        <DemoBanner />
        <KPISkeletonGrid count={6} />
        <ChartSkeleton />
      </div>
    );
  }

  if (error || !data) {
    return <ErrorState message={error || 'Unable to load sales analytics'} onRetry={fetchData} />;
  }

  const grossTrend = pctChange(data.grossSales, data.previousPeriod.grossSales);
  const netTrend = pctChange(data.netSales, data.previousPeriod.netSales);
  const discTrend = pctChange(data.discounts, data.previousPeriod.discounts);
  const refTrend = pctChange(data.refunds, data.previousPeriod.refunds);
  const ordTrend = pctChange(data.totalOrders, data.previousPeriod.totalOrders);
  const aovTrend = pctChange(data.averageOrderValue, data.previousPeriod.averageOrderValue);

  return (
    <div className="space-y-6">
      <DemoBanner />

      {/* Granularity Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">Sales Performance &amp; Revenue Breakdown</h2>
          <p className="text-xs text-gray-400">Compare gross sales, net sales, discounts, refunds, and bike compatibility trends.</p>
        </div>
        <div className="inline-flex rounded-lg border border-[#2a2a2a] bg-[#111111] p-1">
          {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGranularity(g)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                granularity === g
                  ? 'bg-emerald-500 text-black font-semibold'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* 6 Sales KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
        <KPICard
          title="Gross Sales"
          value={formatINR(data.grossSales)}
          previousValue={formatINR(data.previousPeriod.grossSales)}
          change={grossTrend.change}
          changeType={grossTrend.type}
          tooltip="Total product revenue before subtracting discounts and refunds."
          icon={<IndianRupee className="w-4 h-4" />}
        />
        <KPICard
          title="Net Sales"
          value={formatINR(data.netSales)}
          previousValue={formatINR(data.previousPeriod.netSales)}
          change={netTrend.change}
          changeType={netTrend.type}
          tooltip="Gross Sales minus total order discounts and issued refunds."
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <KPICard
          title="Discounts"
          value={formatINR(data.discounts)}
          previousValue={formatINR(data.previousPeriod.discounts)}
          change={discTrend.change}
          changeType={discTrend.type}
          invertTrendColor
          tooltip="Total promotional and coupon discounts applied to orders."
          icon={<Percent className="w-4 h-4" />}
        />
        <KPICard
          title="Refunds"
          value={formatINR(data.refunds)}
          previousValue={formatINR(data.previousPeriod.refunds)}
          change={refTrend.change}
          changeType={refTrend.type}
          invertTrendColor
          tooltip="Total monetary refunds processed for returned or cancelled items."
          icon={<RotateCcw className="w-4 h-4" />}
        />
        <KPICard
          title="Total Orders"
          value={formatNumberIN(data.totalOrders)}
          previousValue={formatNumberIN(data.previousPeriod.totalOrders)}
          change={ordTrend.change}
          changeType={ordTrend.type}
          tooltip="Active non-cancelled orders in the selected period (excludes cancelled orders)."
          icon={<ShoppingCart className="w-4 h-4" />}
        />
        <KPICard
          title="Average Order Value"
          value={formatINR(data.averageOrderValue)}
          previousValue={formatINR(data.previousPeriod.averageOrderValue)}
          change={aovTrend.change}
          changeType={aovTrend.type}
          tooltip="Gross Sales divided by Total Orders."
          icon={<CreditCard className="w-4 h-4" />}
        />
      </div>

      {/* Revenue & Orders Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title={`Revenue Trend (${granularity})`} subtitle="Current period vs. previous period">
          <RevenueComparisonChart data={data.revenueOverTime} showComparison />
        </ChartCard>
        <ChartCard title={`Orders Trend (${granularity})`} subtitle="Orders count over selected interval">
          <OrdersBarChart data={data.ordersOverTime} />
        </ChartCard>
      </div>

      {/* Breakdown by Brand, Category & Bike Model */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <ChartCard title="Sales by Brand" subtitle="Top-grossing riding gear & accessory brands">
          <HorizontalBreakdownChart data={data.salesByBrand} />
        </ChartCard>
        <ChartCard title="Sales by Category" subtitle="Revenue across product categories">
          <HorizontalBreakdownChart data={data.salesByCategory} barColor="#3b82f6" />
        </ChartCard>
        <ChartCard title="Sales by Bike Compatibility" subtitle="Derived from bike-specific product tags">
          <HorizontalBreakdownChart data={data.salesByBikeModel} barColor="#8b5cf6" />
        </ChartCard>
      </div>
    </div>
  );
}
