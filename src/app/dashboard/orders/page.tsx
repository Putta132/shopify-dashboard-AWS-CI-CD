'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { ShoppingCart, Clock, CheckCircle2, XCircle, RotateCcw, ExternalLink, X, ShieldCheck } from 'lucide-react';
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
import { formatDateTime } from '@/lib/utils/dates';
import { Order, OrdersOverview } from '@/lib/types/order';
import { PaginationParams } from '@/lib/types/dashboard';

export default function OrdersPage() {
  const { dateRange, customFrom, customTo } = useDashboardContext();
  const [overview, setOverview] = useState<OrdersOverview | null>(null);
  const [items, setItems] = useState<Order[]>([]);
  const [pagination, setPagination] = useState<PaginationParams>({ page: 1, pageSize: 15, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [fulfillmentStatus, setFulfillmentStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        range: dateRange,
        page: String(page),
        pageSize: '15',
      });
      if (dateRange === 'custom' && customFrom && customTo) {
        qs.set('from', customFrom);
        qs.set('to', customTo);
      }
      if (search) qs.set('search', search);
      if (paymentStatus !== 'all') qs.set('paymentStatus', paymentStatus);
      if (fulfillmentStatus !== 'all') qs.set('fulfillmentStatus', fulfillmentStatus);

      const res = await fetch(`/api/orders?${qs.toString()}`);
      if (!res.ok) throw new Error('Failed to load orders');
      const json = await res.json();
      setOverview(json.overview);
      setItems(json.items);
      setPagination(json.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [dateRange, customFrom, customTo, page, search, paymentStatus, fulfillmentStatus]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({
      range: dateRange,
      page: String(page),
      pageSize: '15',
    });
    if (dateRange === 'custom' && customFrom && customTo) {
      qs.set('from', customFrom);
      qs.set('to', customTo);
    }
    if (search) qs.set('search', search);
    if (paymentStatus !== 'all') qs.set('paymentStatus', paymentStatus);
    if (fulfillmentStatus !== 'all') qs.set('fulfillmentStatus', fulfillmentStatus);

    const cacheKey = `orders:${qs.toString()}`;
    const cached = getClientCache<{ overview: OrdersOverview; items: Order[]; pagination: PaginationParams }>(cacheKey);

    const loader = cached
      ? Promise.resolve(cached)
      : Promise.resolve()
          .then(() => {
            if (active) setLoading(true);
            return fetch(`/api/orders?${qs.toString()}`);
          })
          .then((res) => {
            if (!res.ok) throw new Error('Failed to load orders');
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
  }, [dateRange, customFrom, customTo, page, search, paymentStatus, fulfillmentStatus]);

  return (
    <div className="space-y-6">
      <DemoBanner />

      <div className="flex items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-1.5 text-[11px] sm:text-xs text-emerald-300">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        <span>
          <strong>Read-Only Mode:</strong> Order mutations are disabled; use Shopify Admin links to edit orders.
        </span>
      </div>

      {loading && !overview ? (
        <KPISkeletonGrid count={5} />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchOrders} />
      ) : (
        overview && (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
            <KPICard
              title="All Orders"
              value={formatNumberIN(overview.totalOrders)}
              previousValue={`${formatNumberIN(overview.totalOrders - overview.cancelledOrders)} active + ${overview.cancelledOrders} cancelled`}
              tooltip={`All orders placed in the selected period, including ${overview.cancelledOrders} cancelled orders. Overview & Sales count active non-cancelled orders only.`}
              icon={<ShoppingCart className="w-4 h-4" />}
            />
            <KPICard
              title="Fulfilled"
              value={formatNumberIN(overview.fulfilledOrders)}
              tooltip="Orders completely fulfilled and dispatched."
              icon={<CheckCircle2 className="w-4 h-4" />}
            />
            <KPICard
              title="Pending Fulfillment"
              value={formatNumberIN(overview.pendingOrders)}
              tooltip="Active orders awaiting dispatch."
              icon={<Clock className="w-4 h-4 text-amber-400" />}
            />
            <KPICard
              title="Cancelled"
              value={formatNumberIN(overview.cancelledOrders)}
              tooltip="Orders cancelled before fulfillment."
              icon={<XCircle className="w-4 h-4 text-red-400" />}
            />
            <KPICard
              title="Refunded"
              value={formatNumberIN(overview.refundedOrders)}
              tooltip="Orders with full or partial refunds."
              icon={<RotateCcw className="w-4 h-4 text-amber-400" />}
            />
          </div>
        )
      )}

      {/* Filters */}
      <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px]">
            <label className="block text-[11px] font-medium uppercase tracking-wider text-gray-500 mb-1">
              Search Order # / City
            </label>
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              placeholder="Search #RA2401, Bengaluru..."
            />
          </div>
          <FilterDropdown
            label="Payment Status"
            value={paymentStatus}
            options={[
              { value: 'paid', label: 'Paid' },
              { value: 'pending', label: 'Pending' },
              { value: 'refunded', label: 'Refunded' },
              { value: 'partially_refunded', label: 'Partially Refunded' },
              { value: 'voided', label: 'Voided' },
            ]}
            onChange={(v) => {
              setPaymentStatus(v);
              setPage(1);
            }}
            allLabel="All Payments"
          />
          <FilterDropdown
            label="Fulfillment Status"
            value={fulfillmentStatus}
            options={[
              { value: 'fulfilled', label: 'Fulfilled' },
              { value: 'unfulfilled', label: 'Unfulfilled' },
              { value: 'partial', label: 'Partial' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
            onChange={(v) => {
              setFulfillmentStatus(v);
              setPage(1);
            }}
            allLabel="All Fulfillment"
          />
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setPaymentStatus('all');
              setFulfillmentStatus('all');
              setPage(1);
            }}
            className="rounded-lg border border-[#2a2a2a] bg-[#161616] px-3 py-2 text-xs text-gray-300 hover:text-white hover:border-[#3a3a3a] transition-colors"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Orders Table */}
      {loading ? (
        <TableSkeleton rows={8} />
      ) : items.length === 0 ? (
        <EmptyState title="No orders found" />
      ) : (
        <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 overflow-hidden shadow-lg shadow-black/20">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#1f2937] bg-[#141414] text-[11px] uppercase tracking-wider text-gray-400 whitespace-nowrap">
                <tr>
                  <th className="px-4 py-3.5">Order #</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Destination</th>
                  <th className="px-4 py-3.5 text-center">Items</th>
                  <th className="px-4 py-3.5 text-right">Order Value</th>
                  <th className="px-4 py-3.5">Payment</th>
                  <th className="px-4 py-3.5">Fulfillment</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f2937]/50">
                {items.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => setSelectedOrder(o)}
                    className="hover:bg-[#161616] transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 font-semibold text-emerald-400">{o.orderNumber}</td>
                    <td className="px-4 py-3 text-gray-300">{formatDateTime(o.createdAt)}</td>
                    <td className="px-4 py-3 text-gray-400">
                      {o.shippingAddress?.city}, {o.shippingAddress?.province}
                    </td>
                    <td className="px-4 py-3 text-center text-gray-300">
                      {o.lineItems.reduce((s, li) => s + li.quantity, 0)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-white">{formatINR(o.totalPrice)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={getStatusBadgeVariant(o.financialStatus)}>
                        {o.financialStatus.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={getStatusBadgeVariant(o.cancelledAt ? 'cancelled' : o.fulfillmentStatus)}>
                        {o.cancelledAt ? 'cancelled' : o.fulfillmentStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(o)}
                          className="rounded-md border border-[#2a2a2a] bg-[#1a1a1a] px-2.5 py-1 text-[11px] text-gray-200 hover:border-emerald-500/50"
                        >
                          Details
                        </button>
                        {o.shopifyAdminUrl && (
                          <a
                            href={o.shopifyAdminUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Open in Shopify Admin"
                            className="text-gray-400 hover:text-emerald-400"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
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

      {/* Order Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-[#2a2a2a] bg-[#111111] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-[#222] pb-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-bold text-white">{selectedOrder.orderNumber}</h2>
                  <Badge variant={getStatusBadgeVariant(selectedOrder.financialStatus)}>
                    {selectedOrder.financialStatus.replace('_', ' ')}
                  </Badge>
                  <Badge variant={getStatusBadgeVariant(selectedOrder.cancelledAt ? 'cancelled' : selectedOrder.fulfillmentStatus)}>
                    {selectedOrder.cancelledAt ? 'cancelled' : selectedOrder.fulfillmentStatus}
                  </Badge>
                </div>
                <p className="text-xs text-gray-400 mt-1">
                  Placed on {formatDateTime(selectedOrder.createdAt)} • Customer: {selectedOrder.customer.firstName} {selectedOrder.customer.lastName} • {selectedOrder.shippingAddress?.city}, {selectedOrder.shippingAddress?.province}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-[#1a1a1a] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400">Line Items</h3>
              <div className="space-y-2">
                {selectedOrder.lineItems.map((li) => (
                  <div key={li.id} className="flex items-center justify-between rounded-lg bg-[#161616] border border-[#222] p-3 text-xs">
                    <div>
                      <p className="font-medium text-white">{li.title}</p>
                      <p className="text-[11px] text-gray-500">
                        {li.variantTitle} • SKU: {li.sku} • {li.vendor}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-white">{formatINR(li.price * li.quantity)}</p>
                      <p className="text-[11px] text-gray-500">
                        {li.quantity} × {formatINR(li.price)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 rounded-lg bg-[#161616] border border-[#222] p-4 text-xs space-y-1.5">
              <div className="flex justify-between text-gray-400">
                <span>Subtotal</span>
                <span>{formatINR(selectedOrder.subtotalPrice)}</span>
              </div>
              <div className="flex justify-between text-gray-400">
                <span>Discounts</span>
                <span className="text-amber-400">-{formatINR(selectedOrder.totalDiscounts)}</span>
              </div>
              <div className="flex justify-between text-gray-400">
                <span>Included GST (18%)</span>
                <span>{formatINR(selectedOrder.totalTax)}</span>
              </div>
              <div className="flex justify-between border-t border-[#2a2a2a] pt-2 text-sm font-bold text-white">
                <span>Total</span>
                <span className="text-emerald-400">{formatINR(selectedOrder.totalPrice)}</span>
              </div>
            </div>

            {(selectedOrder.cancelledAt || selectedOrder.refunds.length > 0) && (
              <div className="mt-4 space-y-2 text-xs">
                {selectedOrder.cancelledAt && (
                  <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-red-300">
                    <p className="font-semibold">Order Cancelled</p>
                    <p className="text-[11px] mt-0.5">
                      Cancelled on {formatDateTime(selectedOrder.cancelledAt)}
                      {selectedOrder.cancelReason ? ` • Reason: ${selectedOrder.cancelReason}` : ''}
                    </p>
                  </div>
                )}
                {selectedOrder.refunds.map((ref) => (
                  <div key={ref.id} className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-amber-200 flex items-center justify-between">
                    <div>
                      <p className="font-semibold">Refund Issued</p>
                      <p className="text-[11px] text-amber-300/80">
                        {formatDateTime(ref.createdAt)}{ref.reason ? ` • ${ref.reason}` : ''}
                      </p>
                    </div>
                    <span className="font-bold text-amber-300">-{formatINR(ref.amount)}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              {selectedOrder.shopifyAdminUrl && (
                <a
                  href={selectedOrder.shopifyAdminUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-black hover:bg-emerald-400"
                >
                  Open in Shopify Admin
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
