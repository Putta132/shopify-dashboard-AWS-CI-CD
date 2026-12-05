'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Package, TrendingUp, IndianRupee, AlertCircle, ArrowUpDown } from 'lucide-react';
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
import { formatINR, formatNumberIN } from '@/lib/utils/currency';
import { BRANDS, CATEGORIES, BIKE_MODELS } from '@/lib/utils/constants';
import { ProductAnalytics, ProductPerformance } from '@/lib/types/product';
import { PaginationParams } from '@/lib/types/dashboard';

export default function ProductAnalyticsPage() {
  const { dateRange, customFrom, customTo } = useDashboardContext();
  const [performance, setPerformance] = useState<ProductPerformance | null>(null);
  const [items, setItems] = useState<ProductAnalytics[]>([]);
  const [pagination, setPagination] = useState<PaginationParams>({ page: 1, pageSize: 15, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [brand, setBrand] = useState('all');
  const [category, setCategory] = useState('all');
  const [bikeModel, setBikeModel] = useState('all');
  const [stockStatus, setStockStatus] = useState('all');
  const [sortBy, setSortBy] = useState<'revenue' | 'unitsSold' | 'inventoryQuantity' | 'title'>('revenue');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [perfTab, setPerfTab] = useState<'best' | 'slow' | 'zero'>('best');

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        range: dateRange,
        page: String(page),
        pageSize: '15',
        sortBy,
        sortDir,
      });
      if (dateRange === 'custom' && customFrom && customTo) {
        qs.set('from', customFrom);
        qs.set('to', customTo);
      }
      if (search) qs.set('search', search);
      if (brand !== 'all') qs.set('brand', brand);
      if (category !== 'all') qs.set('category', category);
      if (bikeModel !== 'all') qs.set('bikeModel', bikeModel);
      if (stockStatus !== 'all') qs.set('stockStatus', stockStatus);

      const res = await fetch(`/api/products?${qs.toString()}`);
      if (!res.ok) throw new Error('Failed to load product analytics');
      const json = await res.json();
      setPerformance(json.performance);
      setItems(json.items);
      setPagination(json.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [dateRange, customFrom, customTo, page, search, brand, category, bikeModel, stockStatus, sortBy, sortDir]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({
      range: dateRange,
      page: String(page),
      pageSize: '15',
      sortBy,
      sortDir,
    });
    if (dateRange === 'custom' && customFrom && customTo) {
      qs.set('from', customFrom);
      qs.set('to', customTo);
    }
    if (search) qs.set('search', search);
    if (brand !== 'all') qs.set('brand', brand);
    if (category !== 'all') qs.set('category', category);
    if (bikeModel !== 'all') qs.set('bikeModel', bikeModel);
    if (stockStatus !== 'all') qs.set('stockStatus', stockStatus);

    const cacheKey = `products:${qs.toString()}`;
    const cached = getClientCache<{ performance: ProductPerformance; items: ProductAnalytics[]; pagination: PaginationParams }>(cacheKey);

    const loader = cached
      ? Promise.resolve(cached)
      : Promise.resolve()
          .then(() => {
            if (active) setLoading(true);
            return fetch(`/api/products?${qs.toString()}`);
          })
          .then((res) => {
            if (!res.ok) throw new Error('Failed to load product analytics');
            return res.json();
          });

    loader
      .then((json) => {
        if (!cached) setClientCache(cacheKey, json, 3 * 60 * 1000);
        if (active) {
          setPerformance(json.performance);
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
  }, [dateRange, customFrom, customTo, page, search, brand, category, bikeModel, stockStatus, sortBy, sortDir]);

  const resetFilters = () => {
    setSearch('');
    setBrand('all');
    setCategory('all');
    setBikeModel('all');
    setStockStatus('all');
    setSortBy('revenue');
    setSortDir('desc');
    setPage(1);
  };

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'title' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const activeHighlightList =
    perfTab === 'best'
      ? performance?.topSellingProducts || []
      : perfTab === 'slow'
        ? performance?.lowPerformingProducts || []
        : performance?.noSalesProducts || [];

  return (
    <div className="space-y-6">
      <DemoBanner />

      {loading && !performance ? (
        <KPISkeletonGrid count={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchProducts} />
      ) : (
        performance && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
              <KPICard
                title="Total Catalog Products"
                value={formatNumberIN(performance.totalProducts)}
                tooltip="Total products in catalog (server-side paginated for multi-thousand SKU scale)."
                icon={<Package className="w-4 h-4" />}
              />
              <KPICard
                title="Units Sold"
                value={formatNumberIN(performance.totalProductsSold)}
                tooltip="Total units sold across all products in the selected date range."
                icon={<TrendingUp className="w-4 h-4" />}
              />
              <KPICard
                title="Product Revenue"
                value={formatINR(performance.totalProductRevenue)}
                tooltip="Total gross revenue generated by product line items."
                icon={<IndianRupee className="w-4 h-4" />}
              />
              <KPICard
                title="Zero-Sale Active SKUs"
                value={formatNumberIN(performance.noSalesCount)}
                tooltip="Active products with 0 units sold during the selected period."
                icon={<AlertCircle className="w-4 h-4 text-amber-400" />}
              />
            </div>

            {/* Best-Selling, Slow-Moving & Zero-Sale Highlights */}
            <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">Product Velocity Highlights</h3>
                  <p className="text-[11px] text-gray-500">Top performers, slow movers, and zero-sale active items</p>
                </div>
                <div className="inline-flex rounded-lg border border-[#2a2a2a] bg-[#161616] p-1">
                  {[
                    { id: 'best', label: 'Best Selling' },
                    { id: 'slow', label: 'Slow Moving' },
                    { id: 'zero', label: `Zero Sales (${performance.noSalesCount})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPerfTab(tab.id as typeof perfTab)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        perfTab === tab.id ? 'bg-emerald-500 text-black font-semibold' : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
              {activeHighlightList.length === 0 ? (
                <p className="text-xs text-gray-500 py-3">No products in this segment for the selected period.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-2.5">
                  {activeHighlightList.slice(0, 5).map((p) => (
                    <div key={p.productId} className="rounded-lg bg-[#161616] border border-[#222] p-3">
                      <p className="text-xs font-medium text-white truncate">{p.title}</p>
                      <p className="text-[11px] text-gray-500 mt-0.5">{p.vendor} • {p.category}</p>
                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        <span className="text-gray-400">{formatNumberIN(p.unitsSold)} sold</span>
                        <span className="font-semibold text-emerald-400">{formatINR(p.revenue)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )
      )}

      {/* Server-side Filter Bar */}
      <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-4 space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px]">
            <label className="block text-[11px] font-medium uppercase tracking-wider text-gray-500 mb-1">
              Search Product / SKU / Brand
            </label>
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search helmets, jackets, SKU..."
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
            label="Bike Model"
            value={bikeModel}
            options={BIKE_MODELS}
            onChange={(v) => {
              setBikeModel(v);
              setPage(1);
            }}
            allLabel="All Bikes"
          />
          <FilterDropdown
            label="Stock Status"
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
            allLabel="All Stock"
          />
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-[#2a2a2a] bg-[#161616] px-3 py-2 text-xs text-gray-300 hover:text-white hover:border-[#3a3a3a] transition-colors"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Product Performance Table */}
      {loading ? (
        <TableSkeleton rows={8} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No matching products"
          description="No products matched your current search or filter criteria."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-black hover:bg-emerald-400"
            >
              Clear Filters
            </button>
          }
        />
      ) : (
        <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 overflow-hidden shadow-lg shadow-black/20">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1f2937] bg-[#141414] text-[11px] uppercase tracking-wider text-gray-400 whitespace-nowrap">
                <tr>
                  <th className="px-4 py-3.5">
                    <button type="button" onClick={() => toggleSort('title')} className="inline-flex items-center gap-1 hover:text-white">
                      Product <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5">Brand</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5 text-right">
                    <button type="button" onClick={() => toggleSort('unitsSold')} className="inline-flex items-center gap-1 hover:text-white ml-auto">
                      Units Sold <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5 text-right">
                    <button type="button" onClick={() => toggleSort('revenue')} className="inline-flex items-center gap-1 hover:text-white ml-auto">
                      Revenue <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5 text-right">
                    <button type="button" onClick={() => toggleSort('inventoryQuantity')} className="inline-flex items-center gap-1 hover:text-white ml-auto">
                      Inventory <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f2937]/50">
                {items.map((p) => (
                  <tr key={p.productId} className="hover:bg-[#161616] transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1a1a1a] border border-[#2a2a2a] text-[10px] font-bold text-emerald-400">
                          {p.vendor.slice(0, 3).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-white truncate max-w-xs">{p.title}</p>
                          <p className="text-[11px] text-gray-500">
                            {p.productType} • {p.variants.length} variant{p.variants.length > 1 ? 's' : ''} ({p.variants[0]?.sku})
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-300">{p.vendor}</td>
                    <td className="px-4 py-3 text-gray-400">{p.category}</td>
                    <td className="px-4 py-3 text-right font-medium text-white">{formatNumberIN(p.unitsSold)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-400">{formatINR(p.revenue)}</td>
                    <td className="px-4 py-3 text-right">
                      <span className={p.inventoryQuantity === 0 ? 'text-red-400 font-semibold' : p.inventoryQuantity <= 10 ? 'text-amber-400 font-semibold' : 'text-gray-300'}>
                        {p.inventoryQuantity}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={getStatusBadgeVariant(p.status)}>{p.status}</Badge>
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
