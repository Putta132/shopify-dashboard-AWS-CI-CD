'use client';

import React, { useState } from 'react';
import { Download, TrendingUp, Package, Warehouse, ShoppingCart, Users, CheckCircle2 } from 'lucide-react';
import { useDashboardContext } from '@/components/providers/DashboardContext';
import { DemoBanner } from '@/components/ui/DemoBanner';
import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { BRANDS, CATEGORIES } from '@/lib/utils/constants';
import { exportToCSV } from '@/lib/utils/export';

const REPORT_DEFS = [
  {
    type: 'sales',
    title: 'Sales & Revenue Report',
    description: 'Revenue, order volume, and previous-period comparison for the selected date range & granularity.',
    icon: TrendingUp,
  },
  {
    type: 'products',
    title: 'Product Performance Report',
    description: 'Units sold, gross revenue, brand, category, and stock levels (respects brand, category & stock filters).',
    icon: Package,
  },
  {
    type: 'inventory',
    title: 'Inventory & Reorder Report',
    description: 'Variant-level SKUs, 30d sales velocity, days remaining, and reorder suggestions (respects threshold & filters).',
    icon: Warehouse,
  },
  {
    type: 'orders',
    title: 'Orders Summary Report',
    description: 'Order numbers, masked customer labels, destinations, subtotals, discounts, refunds, and statuses.',
    icon: ShoppingCart,
  },
  {
    type: 'customers',
    title: 'Customer Analytics Report (Anonymized)',
    description: 'Privacy-safe customer cohorts, city/state distribution, order counts, and spend (respects segment & date range).',
    icon: Users,
  },
] as const;

export default function ReportsPage() {
  const { dateRange, customFrom, customTo, lowStockThreshold } = useDashboardContext();
  const [downloading, setDownloading] = useState<string | null>(null);
  const [lastExported, setLastExported] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Applicable report filters
  const [brand, setBrand] = useState('all');
  const [category, setCategory] = useState('all');
  const [stockStatus, setStockStatus] = useState('all');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [fulfillmentStatus, setFulfillmentStatus] = useState('all');
  const [segment, setSegment] = useState('all');
  const [granularity, setGranularity] = useState('daily');

  const handleExport = async (type: string) => {
    setDownloading(type);
    setError(null);
    try {
      const qs = new URLSearchParams({
        type,
        range: dateRange,
        threshold: String(lowStockThreshold),
        granularity,
      });
      if (dateRange === 'custom' && customFrom && customTo) {
        qs.set('from', customFrom);
        qs.set('to', customTo);
      }
      if (brand !== 'all') qs.set('brand', brand);
      if (category !== 'all') qs.set('category', category);
      if (stockStatus !== 'all') qs.set('stockStatus', stockStatus);
      if (paymentStatus !== 'all') qs.set('paymentStatus', paymentStatus);
      if (fulfillmentStatus !== 'all') qs.set('fulfillmentStatus', fulfillmentStatus);
      if (segment !== 'all') qs.set('segment', segment);

      const res = await fetch(`/api/reports?${qs.toString()}`);
      if (!res.ok) throw new Error('Failed to generate report');
      const json = await res.json();
      if (!json.rows || json.rows.length === 0) {
        throw new Error('No rows available for the selected date range and filters');
      }
      exportToCSV(json.rows, `ryders_arena_${type}_report`);
      setLastExported(type);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6">
      <DemoBanner />

      <div>
        <h2 className="text-base font-semibold text-white">Export Business Reports (CSV)</h2>
        <p className="text-xs text-gray-400 mt-0.5">
          All exports respect the global date range selector in the top bar, the filters below, and exclude sensitive customer PII.
        </p>
      </div>

      {/* Export Filter Bar */}
      <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <FilterDropdown
            label="Brand (Products/Inv)"
            value={brand}
            options={BRANDS}
            onChange={setBrand}
            allLabel="All Brands"
          />
          <FilterDropdown
            label="Category (Products/Inv)"
            value={category}
            options={CATEGORIES}
            onChange={setCategory}
            allLabel="All Categories"
          />
          <FilterDropdown
            label="Stock Status"
            value={stockStatus}
            options={[
              { value: 'in-stock', label: 'In Stock' },
              { value: 'low-stock', label: 'Low Stock' },
              { value: 'out-of-stock', label: 'Out of Stock' },
            ]}
            onChange={setStockStatus}
            allLabel="All Stock"
          />
          <FilterDropdown
            label="Payment (Orders)"
            value={paymentStatus}
            options={[
              { value: 'paid', label: 'Paid' },
              { value: 'pending', label: 'Pending' },
              { value: 'refunded', label: 'Refunded' },
              { value: 'partially_refunded', label: 'Partially Refunded' },
            ]}
            onChange={setPaymentStatus}
            allLabel="All Payments"
          />
          <FilterDropdown
            label="Fulfillment (Orders)"
            value={fulfillmentStatus}
            options={[
              { value: 'fulfilled', label: 'Fulfilled' },
              { value: 'unfulfilled', label: 'Unfulfilled' },
              { value: 'partial', label: 'Partial' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
            onChange={setFulfillmentStatus}
            allLabel="All Fulfillment"
          />
          <FilterDropdown
            label="Segment (Customers)"
            value={segment}
            options={[
              { value: 'new', label: 'New Customers' },
              { value: 'returning', label: 'Returning Riders' },
            ]}
            onChange={setSegment}
            allLabel="All Segments"
          />
          <FilterDropdown
            label="Granularity (Sales)"
            value={granularity}
            options={[
              { value: 'daily', label: 'Daily' },
              { value: 'weekly', label: 'Weekly' },
              { value: 'monthly', label: 'Monthly' },
              { value: 'yearly', label: 'Yearly' },
            ]}
            onChange={setGranularity}
            allLabel="Default"
          />
          <button
            type="button"
            onClick={() => {
              setBrand('all');
              setCategory('all');
              setStockStatus('all');
              setPaymentStatus('all');
              setFulfillmentStatus('all');
              setSegment('all');
              setGranularity('daily');
            }}
            className="rounded-lg border border-[#2a2a2a] bg-[#161616] px-3 py-2 text-xs text-gray-300 hover:text-white hover:border-[#3a3a3a] transition-colors"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {REPORT_DEFS.map((r) => {
          const Icon = r.icon;
          const isBusy = downloading === r.type;
          const isDone = lastExported === r.type;

          return (
            <div
              key={r.type}
              className="flex flex-col justify-between rounded-xl bg-[#111111] border border-[#1f2937]/70 p-5 hover:border-emerald-500/40 transition-colors shadow-lg shadow-black/20"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                    <Icon className="w-5 h-5" />
                  </div>
                  {isDone && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Downloaded
                    </span>
                  )}
                </div>
                <h3 className="mt-4 text-sm font-semibold text-white">{r.title}</h3>
                <p className="mt-1.5 text-xs text-gray-400 leading-relaxed">{r.description}</p>
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleExport(r.type)}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-black hover:bg-emerald-400 disabled:opacity-50 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                {isBusy ? 'Generating CSV...' : 'Download CSV'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
