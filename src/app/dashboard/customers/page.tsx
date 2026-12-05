'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Users, UserPlus, UserCheck, Repeat, CreditCard, Shield } from 'lucide-react';
import { useDashboardContext } from '@/components/providers/DashboardContext';
import { getClientCache, setClientCache } from '@/lib/utils/client-cache';
import { KPICard } from '@/components/ui/KPICard';
import { SearchInput } from '@/components/ui/SearchInput';
import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { Pagination } from '@/components/ui/Pagination';
import { DemoBanner } from '@/components/ui/DemoBanner';
import { KPISkeletonGrid, ChartSkeleton, TableSkeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { ChartCard, CustomerRetentionChart, HorizontalBreakdownChart } from '@/components/charts/AnalyticsCharts';
import { formatINR, formatNumberIN } from '@/lib/utils/currency';
import { formatDate } from '@/lib/utils/dates';
import { CustomerAnalytics, CustomerSummary } from '@/lib/types/customer';
import { PaginationParams } from '@/lib/types/dashboard';

export default function CustomersPage() {
  const { dateRange, customFrom, customTo } = useDashboardContext();
  const [analytics, setAnalytics] = useState<CustomerAnalytics | null>(null);
  const [items, setItems] = useState<CustomerSummary[]>([]);
  const [pagination, setPagination] = useState<PaginationParams>({ page: 1, pageSize: 15, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState<'all' | 'new' | 'returning'>('all');
  const [page, setPage] = useState(1);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        range: dateRange,
        page: String(page),
        pageSize: '15',
        segment,
      });
      if (dateRange === 'custom' && customFrom && customTo) {
        qs.set('from', customFrom);
        qs.set('to', customTo);
      }
      if (search) qs.set('search', search);

      const res = await fetch(`/api/customers?${qs.toString()}`);
      if (!res.ok) throw new Error('Failed to load customer analytics');
      const json = await res.json();
      setAnalytics(json.analytics);
      setItems(json.items);
      setPagination(json.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [dateRange, customFrom, customTo, page, search, segment]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({
      range: dateRange,
      page: String(page),
      pageSize: '15',
      segment,
    });
    if (dateRange === 'custom' && customFrom && customTo) {
      qs.set('from', customFrom);
      qs.set('to', customTo);
    }
    if (search) qs.set('search', search);

    const cacheKey = `customers:${qs.toString()}`;
    const cached = getClientCache<{ analytics: CustomerAnalytics; items: CustomerSummary[]; pagination: PaginationParams }>(cacheKey);

    const loader = cached
      ? Promise.resolve(cached)
      : Promise.resolve()
          .then(() => {
            if (active) setLoading(true);
            return fetch(`/api/customers?${qs.toString()}`);
          })
          .then((res) => {
            if (!res.ok) throw new Error('Failed to load customer analytics');
            return res.json();
          });

    loader
      .then((json) => {
        if (!cached) setClientCache(cacheKey, json, 3 * 60 * 1000);
        if (active) {
          setAnalytics(json.analytics);
          setItems(json.items);
          setPagination(json.pagination);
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
  }, [dateRange, customFrom, customTo, page, search, segment]);

  return (
    <div className="space-y-6">
      <DemoBanner />

      {/* Privacy Notice */}
      <div className="flex items-center gap-2 rounded-lg border border-blue-500/20 bg-blue-500/5 px-3 py-1.5 text-[11px] sm:text-xs text-blue-300">
        <Shield className="w-3.5 h-3.5 shrink-0" />
        <span>
          <strong>Customer Privacy Protected:</strong> Personal emails, phone numbers, and street addresses are masked/omitted.
        </span>
      </div>

      {loading && !analytics ? (
        <>
          <KPISkeletonGrid count={5} />
          <ChartSkeleton />
        </>
      ) : error ? (
        <ErrorState message={error} onRetry={fetchCustomers} />
      ) : (
        analytics && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
              <KPICard
                title="Active Customers"
                value={formatNumberIN(analytics.totalCustomers)}
                tooltip="Unique customers who placed an order in the selected date range."
                icon={<Users className="w-4 h-4" />}
              />
              <KPICard
                title="New Customers"
                value={formatNumberIN(analytics.newCustomers)}
                tooltip="First-time buyers during the selected period."
                icon={<UserPlus className="w-4 h-4" />}
              />
              <KPICard
                title="Returning Customers"
                value={formatNumberIN(analytics.returningCustomers)}
                tooltip="Customers with more than 1 lifetime order."
                icon={<UserCheck className="w-4 h-4" />}
              />
              <KPICard
                title="Repeat Purchase Rate"
                value={`${analytics.repeatPurchaseRate}%`}
                tooltip="Percentage of active customers who are repeat buyers."
                icon={<Repeat className="w-4 h-4" />}
              />
              <KPICard
                title="Avg. Order Value"
                value={formatINR(analytics.averageOrderValue)}
                previousValue={`Freq: ${analytics.avgPurchaseFrequency} orders/cust`}
                tooltip="Average order value & purchase frequency per active customer."
                icon={<CreditCard className="w-4 h-4" />}
              />
            </div>

            <ChartCard title="New vs. Returning Customer Trends" subtitle="Daily breakdown of first-time vs. repeat riders">
              <CustomerRetentionChart data={analytics.customerTrends} />
            </ChartCard>

            {/* City & State Analytics + Top Customers */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ChartCard title="Customers by City" subtitle="Top Indian cities by customer revenue">
                <HorizontalBreakdownChart
                  data={analytics.customersByCity.map((c) => ({ name: `${c.name} (${c.count})`, value: c.revenue }))}
                  barColor="#10b981"
                />
              </ChartCard>
              <ChartCard title="Customers by State" subtitle="Regional rider demand across Indian states">
                <HorizontalBreakdownChart
                  data={analytics.customersByState.map((s) => ({ name: `${s.name} (${s.count})`, value: s.revenue }))}
                  barColor="#3b82f6"
                />
              </ChartCard>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-5">
                <h3 className="text-sm font-semibold text-white">Top Customers by Spend (Anonymized)</h3>
                <p className="text-xs text-gray-500 mt-0.5 mb-3">Highest lifetime value active riders</p>
                <div className="space-y-2">
                  {analytics.topCustomersBySpend.slice(0, 5).map((c) => (
                    <div key={c.id} className="flex items-center justify-between rounded-lg bg-[#161616] border border-[#222] px-3 py-2 text-xs">
                      <div>
                        <span className="font-medium text-white">{c.displayLabel}</span>
                        <span className="text-gray-500 ml-2">• {c.city || 'India'} ({c.ordersCount} orders)</span>
                      </div>
                      <span className="font-semibold text-emerald-400">{formatINR(c.totalSpent)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-5">
                <h3 className="text-sm font-semibold text-white">Top Customers by Order Frequency</h3>
                <p className="text-xs text-gray-500 mt-0.5 mb-3">Most frequent repeat buyers</p>
                <div className="space-y-2">
                  {analytics.topCustomersByOrders.slice(0, 5).map((c) => (
                    <div key={c.id} className="flex items-center justify-between rounded-lg bg-[#161616] border border-[#222] px-3 py-2 text-xs">
                      <div>
                        <span className="font-medium text-white">{c.displayLabel}</span>
                        <span className="text-gray-500 ml-2">• {c.city || 'India'}</span>
                      </div>
                      <span className="font-semibold text-blue-400">{c.ordersCount} orders ({formatINR(c.totalSpent)})</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )
      )}

      {/* Search & Segment Filter */}
      <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px]">
            <label className="block text-[11px] font-medium uppercase tracking-wider text-gray-500 mb-1">
              Search Customer / City / State
            </label>
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search Bengaluru, Maharashtra..."
            />
          </div>
          <FilterDropdown
            label="Segment"
            value={segment}
            options={[
              { value: 'new', label: 'New Customers' },
              { value: 'returning', label: 'Returning Riders' },
            ]}
            onChange={(v) => {
              setSegment(v as 'all' | 'new' | 'returning');
              setPage(1);
            }}
            allLabel="All Segments"
          />
        </div>
      </div>

      {/* Customer Summary Table */}
      {loading ? (
        <TableSkeleton rows={8} />
      ) : items.length === 0 ? (
        <EmptyState title="No customers found" />
      ) : (
        <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 overflow-hidden shadow-lg shadow-black/20">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1f2937] bg-[#141414] text-[11px] uppercase tracking-wider text-gray-400 whitespace-nowrap">
                <tr>
                  <th className="px-4 py-3.5">Customer (Masked)</th>
                  <th className="px-4 py-3.5">Location</th>
                  <th className="px-4 py-3.5 text-center">Orders</th>
                  <th className="px-4 py-3.5 text-right">Lifetime Spend</th>
                  <th className="px-4 py-3.5">Last Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f2937]/50">
                {items.map((c) => (
                  <tr key={c.id} className="hover:bg-[#161616] transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-400">
                          {c.initials}
                        </div>
                        <div>
                          <p className="font-medium text-white">{c.displayLabel}</p>
                          <p className="text-[11px] text-gray-500">{c.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-400">
                      {c.city ? `${c.city}, ${c.province}` : 'India'}
                    </td>
                    <td className="px-4 py-3 text-center font-medium text-white">{c.ordersCount}</td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-400">{formatINR(c.totalSpent)}</td>
                    <td className="px-4 py-3 text-gray-400">{formatDate(c.lastOrderAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            pageSize={pagination.pageSize}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
