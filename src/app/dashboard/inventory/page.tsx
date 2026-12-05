'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Warehouse, AlertTriangle, PackageX, IndianRupee, Info } from 'lucide-react';
import { useDashboardContext } from '@/components/providers/DashboardContext';
import { getClientCache, setClientCache } from '@/lib/utils/client-cache';
import { KPICard } from '@/components/ui/KPICard';
import { SearchInput } from '@/components/ui/SearchInput';
import { FilterDropdown } from '@/components/ui/FilterDropdown';
import { Pagination } from '@/components/ui/Pagination';
import { Badge, getStatusBadgeVariant } from '@/components/ui/Badge';
import { DemoBanner } from '@/components/ui/DemoBanner';
import { KPISkeletonGrid, TableSkeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { ChartCard, HorizontalBreakdownChart } from '@/components/charts/AnalyticsCharts';
import { formatINR, formatNumberIN } from '@/lib/utils/currency';
import { BRANDS, CATEGORIES } from '@/lib/utils/constants';
import { InventoryItem, InventoryOverview } from '@/lib/types/inventory';
import { PaginationParams } from '@/lib/types/dashboard';

export default function InventoryPage() {
  const { lowStockThreshold: threshold, setLowStockThreshold: setThreshold, setStockAlerts } = useDashboardContext();
  const [overview, setOverview] = useState<InventoryOverview | null>(null);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [pagination, setPagination] = useState<PaginationParams>({ page: 1, pageSize: 15, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [brand, setBrand] = useState('all');
  const [category, setCategory] = useState('all');
  const [stockStatus, setStockStatus] = useState('all');
  const [page, setPage] = useState(1);

  const resetFilters = () => {
    setSearch('');
    setBrand('all');
    setCategory('all');
    setStockStatus('all');
    setPage(1);
  };

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        pageSize: '15',
        threshold: String(threshold),
      });
      if (search) qs.set('search', search);
      if (brand !== 'all') qs.set('brand', brand);
      if (category !== 'all') qs.set('category', category);
      if (stockStatus !== 'all') qs.set('stockStatus', stockStatus);

      const res = await fetch(`/api/inventory?${qs.toString()}`);
      if (!res.ok) throw new Error('Failed to load inventory data');
      const json = await res.json();
      setOverview(json.overview);
      setItems(json.items);
      setPagination(json.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [page, threshold, search, brand, category, stockStatus]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({
      page: String(page),
      pageSize: '15',
      threshold: String(threshold),
    });
    if (search) qs.set('search', search);
    if (brand !== 'all') qs.set('brand', brand);
    if (category !== 'all') qs.set('category', category);
    if (stockStatus !== 'all') qs.set('stockStatus', stockStatus);

    const cacheKey = `inventory:${qs.toString()}`;
    const cached = getClientCache<{ overview: InventoryOverview; items: InventoryItem[]; pagination: PaginationParams }>(cacheKey);

    const loader = cached
      ? Promise.resolve(cached)
      : Promise.resolve()
          .then(() => {
            if (active) setLoading(true);
            return fetch(`/api/inventory?${qs.toString()}`);
          })
          .then((res) => {
            if (!res.ok) throw new Error('Failed to load inventory data');
            return res.json();
          });

    loader
      .then((json) => {
        if (!cached) setClientCache(cacheKey, json, 3 * 60 * 1000);
        if (active) {
          setOverview(json.overview);
          setItems(json.items);
          setPagination(json.pagination);
          setError(null);
          if (json?.overview) {
            setStockAlerts({
              lowStockCount: json.overview.lowStockCount || 0,
              outOfStockCount: json.overview.outOfStockCount || 0,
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
  }, [page, threshold, search, brand, category, stockStatus, setStockAlerts]);

  return (
    <div className="space-y-6">
      <DemoBanner />

      {loading && !overview ? (
        <KPISkeletonGrid count={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchInventory} />
      ) : (
        overview && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
              <KPICard
                title="Total Inventory Units"
                value={formatNumberIN(overview.totalUnits)}
                tooltip="Total physical units across all variants and store locations."
                icon={<Warehouse className="w-4 h-4" />}
              />
              <KPICard
                title="Estimated Cost Value"
                value={overview.totalInventoryValue !== null ? formatINR(overview.totalInventoryValue) : 'N/A'}
                tooltip="Calculated only for variants with reliable COGS/cost-per-item data in Shopify."
                icon={<IndianRupee className="w-4 h-4" />}
              />
              <KPICard
                title="Low-Stock Variants"
                value={formatNumberIN(overview.lowStockCount)}
                tooltip={`Variants with stock > 0 and ≤ ${threshold} units.`}
                icon={<AlertTriangle className="w-4 h-4 text-amber-400" />}
              />
              <KPICard
                title="Out-of-Stock Variants"
                value={formatNumberIN(overview.outOfStockCount)}
                tooltip="Variants currently at 0 available units."
                icon={<PackageX className="w-4 h-4 text-red-400" />}
              />
            </div>

            {/* Inventory Charts + Location Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <ChartCard title="Inventory Units by Brand" subtitle="Top stocked brands">
                <HorizontalBreakdownChart
                  data={overview.inventoryByBrand.map((b) => ({ name: b.name, value: b.units }))}
                  valueFormatter={(v) => `${formatNumberIN(v)} units`}
                />
              </ChartCard>
              <ChartCard title="Inventory Units by Category" subtitle="Stock distribution across gear categories">
                <HorizontalBreakdownChart
                  data={overview.inventoryByCategory.map((c) => ({ name: c.name, value: c.units }))}
                  valueFormatter={(v) => `${formatNumberIN(v)} units`}
                  barColor="#3b82f6"
                />
              </ChartCard>
              <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-5 flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white">Inventory by Location</h3>
                  <p className="text-xs text-gray-500 mt-0.5">Multi-location Shopify stock levels</p>
                  <div className="mt-4 space-y-3">
                    {overview.inventoryByLocation.map((loc) => (
                      <div key={loc.location} className="rounded-lg bg-[#161616] border border-[#222] p-3 flex items-center justify-between">
                        <div>
                          <p className="text-xs font-medium text-white">{loc.location}</p>
                          <p className="text-[11px] text-gray-500">{loc.skuCount} variant SKUs</p>
                        </div>
                        <span className="text-xs font-semibold text-emerald-400">{formatNumberIN(loc.units)} units</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Honest Note on Historical Inventory */}
                <div className="mt-4 rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-[11px] text-blue-300 flex items-start gap-2">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Shopify does not natively store historical daily inventory snapshots. To track stock history over time, schedule a daily cron job to snapshot variant quantities into PostgreSQL/Supabase.
                  </span>
                </div>
              </div>
            </div>
          </>
        )
      )}

      {/* Configurable Threshold & Filters */}
      <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-[11px] font-medium uppercase tracking-wider text-gray-500 mb-1">
              Search Variant / SKU
            </label>
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search SKU, product, size..."
            />
          </div>
          <FilterDropdown
            label="Brand"
            value={brand}
            options={BRANDS}
            onChange={(v) => {
              setBrand(v);
              setPage(1);
            }}
            allLabel="All Brands"
          />
          <FilterDropdown
            label="Category"
            value={category}
            options={CATEGORIES}
            onChange={(v) => {
              setCategory(v);
              setPage(1);
            }}
            allLabel="All Categories"
          />
          <FilterDropdown
            label="Status"
            value={stockStatus}
            options={[
              { value: 'in-stock', label: 'In Stock' },
              { value: 'low-stock', label: 'Low Stock' },
              { value: 'out-of-stock', label: 'Out of Stock' },
            ]}
            onChange={(v) => {
              setStockStatus(v);
              setPage(1);
            }}
            allLabel="All Statuses"
          />
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-medium uppercase tracking-wider text-gray-500">
              Low-Stock Threshold
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={threshold}
              onChange={(e) => {
                setThreshold(Math.max(1, Number(e.target.value) || 5));
                setPage(1);
              }}
              className="w-24 rounded-lg border border-[#2a2a2a] bg-[#141414] px-3 py-2 text-xs text-white focus:border-emerald-500/60 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-[#2a2a2a] bg-[#161616] px-3 py-2 text-xs text-gray-300 hover:text-white hover:border-[#3a3a3a] transition-colors"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Variant-Level Inventory Table */}
      {loading ? (
        <TableSkeleton rows={8} />
      ) : items.length === 0 ? (
        <EmptyState title="No inventory items found" />
      ) : (
        <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 overflow-hidden shadow-lg shadow-black/20">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1f2937] bg-[#141414] text-[11px] uppercase tracking-wider text-gray-400 whitespace-nowrap">
                <tr>
                  <th className="px-4 py-3.5">SKU</th>
                  <th className="px-4 py-3.5">Product &amp; Variant</th>
                  <th className="px-4 py-3.5">Brand</th>
                  <th className="px-4 py-3.5">Location</th>
                  <th className="px-4 py-3.5 text-right">Qty</th>
                  <th className="px-4 py-3.5 text-right">30d Sales / Cover</th>
                  <th className="px-4 py-3.5 text-right">Cost Value</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Reorder Sugg.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f2937]/50">
                {items.map((item) => (
                  <tr key={item.variantId} className="hover:bg-[#161616] transition-colors">
                    <td className="px-4 py-3 font-mono text-[11px] text-gray-400">{item.sku}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-white truncate max-w-xs">{item.productTitle}</p>
                      <p className="text-[11px] text-gray-500">{item.variantTitle}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-300">{item.vendor}</td>
                    <td className="px-4 py-3 text-gray-400 text-[11px]">{item.location}</td>
                    <td className="px-4 py-3 text-right font-semibold text-white">{item.inventoryQuantity}</td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-gray-200">{item.unitsSold30d ?? 0} sold</span>
                      <p className="text-[10px] text-gray-500">
                        {item.daysOfStockRemaining !== null && item.daysOfStockRemaining !== undefined
                          ? `~${item.daysOfStockRemaining}d cover`
                          : 'No 30d velocity'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right text-gray-300">
                      {item.inventoryValue !== undefined ? formatINR(item.inventoryValue) : <span className="text-gray-600">No cost data</span>}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={getStatusBadgeVariant(item.status)}>{item.status.replace('-', ' ')}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {item.reorderSuggestion > 0 ? (
                        <div>
                          <span className="font-semibold text-emerald-400">+{item.reorderSuggestion} units</span>
                          <p className="text-[10px] text-gray-500">
                            {item.reorderBasis === 'velocity' ? '21d velocity target' : 'Threshold min'}
                          </p>
                        </div>
                      ) : (
                        <span className="text-gray-600">—</span>
                      )}
                    </td>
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
