import { DataProvider } from './provider';
import { getMockData, generateMockInventory } from '@/lib/mock/generator';
import { DashboardOverview, SalesData, PaginationParams, FilterState, ChartDataPoint } from '@/lib/types/dashboard';
import { ProductAnalytics, ProductPerformance } from '@/lib/types/product';
import { Order, OrdersOverview } from '@/lib/types/order';
import { CustomerAnalytics, CustomerSummary } from '@/lib/types/customer';
import { InventoryItem, InventoryOverview } from '@/lib/types/inventory';
import { getPreviousPeriod, formatShortDate, toLocalDateKey } from '@/lib/utils/dates';
import { DEFAULT_LOW_STOCK_THRESHOLD, STATUS_COLORS } from '@/lib/utils/constants';

function inRange(dateStr: string, from: Date, to: Date): boolean {
  const t = new Date(dateStr).getTime();
  return t >= from.getTime() && t <= to.getTime();
}

function anonymizeName(firstName: string, lastName: string): { initials: string; displayLabel: string } {
  const f = firstName?.[0]?.toUpperCase() || 'R';
  const l = lastName?.[0]?.toUpperCase() || 'A';
  return {
    initials: `${f}${l}`,
    displayLabel: `${firstName} ${l}.`,
  };
}

/**
 * Strips unnecessary customer PII (raw email, postal zip) from Order payloads sent to client.
 */
function sanitizeOrderForClient(o: Order): Order {
  return {
    ...o,
    customer: {
      id: o.customer.id,
      firstName: o.customer.firstName,
      lastName: o.customer.lastName ? `${o.customer.lastName[0]}.` : '',
      ordersCount: o.customer.ordersCount,
    },
    shippingAddress: o.shippingAddress
      ? {
          city: o.shippingAddress.city,
          province: o.shippingAddress.province,
          country: o.shippingAddress.country,
          zip: '',
        }
      : undefined,
  };
}

export class MockDataProvider implements DataProvider {
  async getDashboardOverview(from: Date, to: Date, threshold = DEFAULT_LOW_STOCK_THRESHOLD): Promise<DashboardOverview> {
    const { products, orders, customers } = getMockData();
    const prev = getPreviousPeriod(from, to);

    const currentOrders = orders.filter((o) => inRange(o.createdAt, from, to) && !o.cancelledAt);
    const prevOrders = orders.filter((o) => inRange(o.createdAt, prev.from, prev.to) && !o.cancelledAt);

    const totalSales = currentOrders.reduce((s, o) => s + o.subtotalPrice, 0);
    const totalRefunds = currentOrders.reduce((s, o) => s + o.refunds.reduce((rs, r) => rs + r.amount, 0), 0);
    const totalDiscounts = currentOrders.reduce((s, o) => s + o.totalDiscounts, 0);
    const netSales = Math.max(0, totalSales - totalDiscounts - totalRefunds);
    const totalOrders = currentOrders.length;
    const averageOrderValue = totalOrders > 0 ? Math.round(totalSales / totalOrders) : 0;

    const prevSales = prevOrders.reduce((s, o) => s + o.subtotalPrice, 0);
    const prevRefunds = prevOrders.reduce((s, o) => s + o.refunds.reduce((rs, r) => rs + r.amount, 0), 0);
    const prevDiscounts = prevOrders.reduce((s, o) => s + o.totalDiscounts, 0);
    const prevNetSales = Math.max(0, prevSales - prevDiscounts - prevRefunds);
    const prevOrderCount = prevOrders.length;
    const prevAOV = prevOrderCount > 0 ? Math.round(prevSales / prevOrderCount) : 0;

    const lowStockProducts = products.filter(
      (p) => p.totalInventory > 0 && p.totalInventory <= threshold * p.variants.length
    ).length;
    const outOfStockProducts = products.filter((p) => p.totalInventory === 0).length;

    const activeCustomerIds = new Set(currentOrders.map((o) => o.customer.id));
    const returningCustomers = customers.filter(
      (c) => activeCustomerIds.has(c.id) && c.isReturning
    ).length;

    return {
      totalSales,
      netSales,
      totalOrders,
      averageOrderValue,
      totalProducts: products.length,
      lowStockProducts,
      outOfStockProducts,
      returningCustomers,
      previousPeriod: {
        totalSales: prevSales,
        netSales: prevNetSales,
        totalOrders: prevOrderCount,
        averageOrderValue: prevAOV,
      },
    };
  }

  async getSalesAnalytics(
    from: Date,
    to: Date,
    granularity: 'daily' | 'weekly' | 'monthly' | 'yearly' = 'daily'
  ): Promise<SalesData & { salesByBikeModel: { name: string; value: number; count: number }[] }> {
    const { orders } = getMockData();
    const prev = getPreviousPeriod(from, to);

    const currentOrders = orders.filter((o) => inRange(o.createdAt, from, to) && !o.cancelledAt);
    const prevOrders = orders.filter((o) => inRange(o.createdAt, prev.from, prev.to) && !o.cancelledAt);

    const grossSales = currentOrders.reduce((s, o) => s + o.subtotalPrice, 0);
    const discounts = currentOrders.reduce((s, o) => s + o.totalDiscounts, 0);
    const refunds = currentOrders.reduce((s, o) => s + o.refunds.reduce((rs, r) => rs + r.amount, 0), 0);
    const netSales = Math.max(0, grossSales - discounts - refunds);
    const totalOrders = currentOrders.length;
    const averageOrderValue = totalOrders > 0 ? Math.round(grossSales / totalOrders) : 0;

    const prevGross = prevOrders.reduce((s, o) => s + o.subtotalPrice, 0);
    const prevDiscounts = prevOrders.reduce((s, o) => s + o.totalDiscounts, 0);
    const prevRefunds = prevOrders.reduce((s, o) => s + o.refunds.reduce((rs, r) => rs + r.amount, 0), 0);
    const prevNet = Math.max(0, prevGross - prevDiscounts - prevRefunds);
    const prevOrderCount = prevOrders.length;
    const prevAOV = prevOrderCount > 0 ? Math.round(prevGross / prevOrderCount) : 0;

    const bucketKey = (d: Date): string => {
      if (granularity === 'yearly') {
        return String(d.getFullYear());
      }
      if (granularity === 'monthly') {
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      }
      if (granularity === 'weekly') {
        const copy = new Date(d);
        const day = copy.getDay();
        copy.setDate(copy.getDate() - day);
        return toLocalDateKey(copy);
      }
      return toLocalDateKey(d);
    };

    const bucketLabel = (key: string): string => {
      if (granularity === 'yearly') {
        return key;
      }
      if (granularity === 'monthly') {
        const [y, m] = key.split('-');
        return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      }
      return formatShortDate(key);
    };

    const revBuckets = new Map<string, { value: number; count: number }>();
    const cursor = new Date(from);
    while (cursor <= to) {
      const k = bucketKey(cursor);
      if (!revBuckets.has(k)) revBuckets.set(k, { value: 0, count: 0 });
      cursor.setDate(cursor.getDate() + 1);
    }

    for (const o of currentOrders) {
      const k = bucketKey(new Date(o.createdAt));
      const entry = revBuckets.get(k) || { value: 0, count: 0 };
      entry.value += o.subtotalPrice;
      entry.count += 1;
      revBuckets.set(k, entry);
    }

    // Align previous period buckets cleanly in chronological order
    const prevMap = new Map<string, number>();
    const prevCursor = new Date(prev.from);
    while (prevCursor <= prev.to) {
      const k = bucketKey(prevCursor);
      if (!prevMap.has(k)) prevMap.set(k, 0);
      prevCursor.setDate(prevCursor.getDate() + 1);
    }
    for (const o of prevOrders) {
      const k = bucketKey(new Date(o.createdAt));
      prevMap.set(k, (prevMap.get(k) || 0) + o.subtotalPrice);
    }
    const prevSortedKeys = Array.from(prevMap.keys()).sort();
    const prevBucketValues = prevSortedKeys.map((k) => prevMap.get(k) ?? 0);

    const sortedKeys = Array.from(revBuckets.keys()).sort();
    const revenueOverTime: ChartDataPoint[] = sortedKeys.map((k, idx) => ({
      date: k,
      label: bucketLabel(k),
      value: revBuckets.get(k)!.value,
      previousValue: prevBucketValues[idx] ?? 0,
    }));

    const ordersOverTime: ChartDataPoint[] = sortedKeys.map((k) => ({
      date: k,
      label: bucketLabel(k),
      value: revBuckets.get(k)!.count,
    }));

    const catMap = new Map<string, { value: number; count: number }>();
    const brandMap = new Map<string, { value: number; count: number }>();
    const bikeMap = new Map<string, { value: number; count: number }>();

    for (const o of currentOrders) {
      for (const li of o.lineItems) {
        const lineRev = li.price * li.quantity;
        const c = catMap.get(li.category) || { value: 0, count: 0 };
        c.value += lineRev;
        c.count += li.quantity;
        catMap.set(li.category, c);

        const b = brandMap.get(li.vendor) || { value: 0, count: 0 };
        b.value += lineRev;
        b.count += li.quantity;
        brandMap.set(li.vendor, b);

        if (li.bikeCompatibility && li.bikeCompatibility.length > 0) {
          for (const bike of li.bikeCompatibility) {
            if (bike === 'Universal Fit') continue;
            const bm = bikeMap.get(bike) || { value: 0, count: 0 };
            bm.value += lineRev;
            bm.count += li.quantity;
            bikeMap.set(bike, bm);
          }
        }
      }
    }

    const salesByCategory = Array.from(catMap.entries())
      .map(([name, d]) => ({ name, ...d }))
      .sort((a, b) => b.value - a.value);

    const salesByBrand = Array.from(brandMap.entries())
      .map(([name, d]) => ({ name, ...d }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 12);

    const salesByBikeModel = Array.from(bikeMap.entries())
      .map(([name, d]) => ({ name, ...d }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);

    return {
      grossSales,
      netSales,
      discounts,
      refunds,
      totalOrders,
      averageOrderValue,
      revenueOverTime,
      ordersOverTime,
      salesByCategory,
      salesByBrand,
      salesByBikeModel,
      previousPeriod: {
        grossSales: prevGross,
        netSales: prevNet,
        discounts: prevDiscounts,
        refunds: prevRefunds,
        totalOrders: prevOrderCount,
        averageOrderValue: prevAOV,
      },
    };
  }

  private computeProductAnalytics(from: Date, to: Date): ProductAnalytics[] {
    const { products, orders } = getMockData();
    const filteredOrders = orders.filter((o) => inRange(o.createdAt, from, to) && !o.cancelledAt);

    const salesMap = new Map<string, { units: number; revenue: number }>();
    for (const o of filteredOrders) {
      for (const li of o.lineItems) {
        const cur = salesMap.get(li.productId) || { units: 0, revenue: 0 };
        cur.units += li.quantity;
        cur.revenue += li.price * li.quantity;
        salesMap.set(li.productId, cur);
      }
    }

    return products.map((p) => {
      const s = salesMap.get(p.id) || { units: 0, revenue: 0 };
      return {
        productId: p.id,
        title: p.title,
        vendor: p.vendor,
        category: p.category,
        productType: p.productType,
        imageUrl: p.imageUrl,
        unitsSold: s.units,
        revenue: s.revenue,
        inventoryQuantity: p.totalInventory,
        status: p.status,
        bikeCompatibility: p.bikeCompatibility,
        variants: p.variants,
      };
    });
  }

  async getProductPerformance(from: Date, to: Date): Promise<ProductPerformance> {
    const analytics = this.computeProductAnalytics(from, to);
    const sold = analytics.filter((a) => a.unitsSold > 0);
    const totalProductsSold = sold.reduce((s, a) => s + a.unitsSold, 0);
    const totalProductRevenue = sold.reduce((s, a) => s + a.revenue, 0);

    const topSellingProducts = [...sold].sort((a, b) => b.revenue - a.revenue).slice(0, 10);
    const lowPerformingProducts = [...sold].sort((a, b) => a.unitsSold - b.unitsSold).slice(0, 10);
    const allNoSales = analytics.filter((a) => a.unitsSold === 0 && a.status === 'active');

    const catMap = new Map<string, { count: number; revenue: number }>();
    const brandMap = new Map<string, { count: number; revenue: number }>();

    for (const a of analytics) {
      const c = catMap.get(a.category) || { count: 0, revenue: 0 };
      c.count += 1;
      c.revenue += a.revenue;
      catMap.set(a.category, c);

      const b = brandMap.get(a.vendor) || { count: 0, revenue: 0 };
      b.count += 1;
      b.revenue += a.revenue;
      brandMap.set(a.vendor, b);
    }

    return {
      totalProducts: analytics.length,
      totalProductsSold,
      totalProductRevenue,
      noSalesCount: allNoSales.length,
      topSellingProducts,
      lowPerformingProducts,
      noSalesProducts: allNoSales.slice(0, 10),
      productsByCategory: Array.from(catMap.entries()).map(([name, d]) => ({ name, ...d })).sort((a, b) => b.revenue - a.revenue),
      productsByBrand: Array.from(brandMap.entries()).map(([name, d]) => ({ name, ...d })).sort((a, b) => b.revenue - a.revenue),
    };
  }

  async getProductsPaginated(params: {
    page: number;
    pageSize: number;
    from: Date;
    to: Date;
    filters?: FilterState;
  }): Promise<{ items: ProductAnalytics[]; pagination: PaginationParams }> {
    let items = this.computeProductAnalytics(params.from, params.to);
    const f = params.filters;

    if (f) {
      if (f.search) {
        const q = f.search.toLowerCase();
        items = items.filter(
          (i) =>
            i.title.toLowerCase().includes(q) ||
            i.vendor.toLowerCase().includes(q) ||
            i.category.toLowerCase().includes(q) ||
            i.variants.some((v) => v.sku.toLowerCase().includes(q))
        );
      }
      if (f.brand && f.brand !== 'all') {
        items = items.filter((i) => i.vendor === f.brand);
      }
      if (f.category && f.category !== 'all') {
        items = items.filter((i) => i.category === f.category);
      }
      if (f.productType && f.productType !== 'all') {
        items = items.filter((i) => i.productType === f.productType);
      }
      if (f.bikeModel && f.bikeModel !== 'all') {
        items = items.filter((i) => i.bikeCompatibility.includes(f.bikeModel!));
      }
      if (f.stockStatus && f.stockStatus !== 'all') {
        if (f.stockStatus === 'out-of-stock') items = items.filter((i) => i.inventoryQuantity === 0);
        else if (f.stockStatus === 'low-stock') items = items.filter((i) => i.inventoryQuantity > 0 && i.inventoryQuantity <= DEFAULT_LOW_STOCK_THRESHOLD * i.variants.length);
        else if (f.stockStatus === 'in-stock') items = items.filter((i) => i.inventoryQuantity > DEFAULT_LOW_STOCK_THRESHOLD * i.variants.length);
      }
    }

    const sortBy = f?.sortBy || 'revenue';
    const dir = f?.sortDir === 'asc' ? 1 : -1;
    items.sort((a, b) => {
      if (sortBy === 'unitsSold') return (a.unitsSold - b.unitsSold) * dir;
      if (sortBy === 'inventoryQuantity') return (a.inventoryQuantity - b.inventoryQuantity) * dir;
      if (sortBy === 'title') return a.title.localeCompare(b.title) * dir;
      return (a.revenue - b.revenue) * dir;
    });

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / params.pageSize));
    const page = Math.min(Math.max(1, params.page), totalPages);
    const start = (page - 1) * params.pageSize;

    return {
      items: items.slice(start, start + params.pageSize),
      pagination: { page, pageSize: params.pageSize, total, totalPages },
    };
  }

  async getInventoryOverview(threshold = DEFAULT_LOW_STOCK_THRESHOLD): Promise<InventoryOverview> {
    const { products, orders } = getMockData();
    const items = generateMockInventory(products, threshold, orders);

    const totalUnits = items.reduce((s, i) => s + i.inventoryQuantity, 0);
    const availableUnits = items.filter((i) => i.inventoryQuantity > 0).reduce((s, i) => s + i.inventoryQuantity, 0);
    const lowStockAlerts = items.filter((i) => i.status === 'low-stock');
    const outOfStockItems = items.filter((i) => i.status === 'out-of-stock');

    const valuedItems = items.filter((i) => i.inventoryValue !== undefined);
    const totalInventoryValue = valuedItems.length > 0 ? valuedItems.reduce((s, i) => s + (i.inventoryValue || 0), 0) : null;

    const brandMap = new Map<string, { units: number; value: number }>();
    const catMap = new Map<string, { units: number; value: number }>();
    const locMap = new Map<string, { units: number; skuCount: number }>();

    for (const i of items) {
      const b = brandMap.get(i.vendor) || { units: 0, value: 0 };
      b.units += i.inventoryQuantity;
      b.value += i.inventoryValue || 0;
      brandMap.set(i.vendor, b);

      const c = catMap.get(i.category) || { units: 0, value: 0 };
      c.units += i.inventoryQuantity;
      c.value += i.inventoryValue || 0;
      catMap.set(i.category, c);

      const l = locMap.get(i.location) || { units: 0, skuCount: 0 };
      l.units += i.inventoryQuantity;
      l.skuCount += 1;
      locMap.set(i.location, l);
    }

    return {
      totalUnits,
      availableUnits,
      lowStockCount: lowStockAlerts.length,
      outOfStockCount: outOfStockItems.length,
      totalInventoryValue,
      inventoryByBrand: Array.from(brandMap.entries()).map(([name, d]) => ({ name, ...d })).sort((a, b) => b.units - a.units).slice(0, 12),
      inventoryByCategory: Array.from(catMap.entries()).map(([name, d]) => ({ name, ...d })).sort((a, b) => b.units - a.units),
      inventoryByLocation: Array.from(locMap.entries()).map(([location, d]) => ({ location, ...d })),
      lowStockAlerts: lowStockAlerts.slice(0, 20),
      outOfStockItems: outOfStockItems.slice(0, 20),
    };
  }

  async getInventoryPaginated(params: {
    page: number;
    pageSize: number;
    threshold?: number;
    filters?: FilterState;
  }): Promise<{ items: InventoryItem[]; pagination: PaginationParams }> {
    const { products, orders } = getMockData();
    let items = generateMockInventory(products, params.threshold ?? DEFAULT_LOW_STOCK_THRESHOLD, orders);
    const f = params.filters;

    if (f) {
      if (f.search) {
        const q = f.search.toLowerCase();
        items = items.filter(
          (i) =>
            i.productTitle.toLowerCase().includes(q) ||
            i.sku.toLowerCase().includes(q) ||
            i.vendor.toLowerCase().includes(q) ||
            i.variantTitle.toLowerCase().includes(q)
        );
      }
      if (f.brand && f.brand !== 'all') items = items.filter((i) => i.vendor === f.brand);
      if (f.category && f.category !== 'all') items = items.filter((i) => i.category === f.category);
      if (f.stockStatus && f.stockStatus !== 'all') items = items.filter((i) => i.status === f.stockStatus);
    }

    items.sort((a, b) => a.inventoryQuantity - b.inventoryQuantity);

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / params.pageSize));
    const page = Math.min(Math.max(1, params.page), totalPages);
    const start = (page - 1) * params.pageSize;

    return {
      items: items.slice(start, start + params.pageSize),
      pagination: { page, pageSize: params.pageSize, total, totalPages },
    };
  }

  async getOrdersOverview(from: Date, to: Date): Promise<OrdersOverview> {
    const { orders } = getMockData();
    const filtered = orders.filter((o) => inRange(o.createdAt, from, to));

    const pendingOrders = filtered.filter((o) => o.fulfillmentStatus === 'unfulfilled' && !o.cancelledAt).length;
    const fulfilledOrders = filtered.filter((o) => o.fulfillmentStatus === 'fulfilled' && !o.cancelledAt).length;
    const cancelledOrders = filtered.filter((o) => Boolean(o.cancelledAt)).length;
    const refundedOrders = filtered.filter((o) => o.financialStatus === 'refunded' || o.financialStatus === 'partially_refunded').length;

    const statusCounts = new Map<string, number>();
    for (const o of filtered) {
      const key = o.cancelledAt ? 'cancelled' : o.fulfillmentStatus;
      statusCounts.set(key, (statusCounts.get(key) || 0) + 1);
    }

    const orderStatusBreakdown = Array.from(statusCounts.entries()).map(([status, count]) => ({
      status: status.charAt(0).toUpperCase() + status.slice(1),
      count,
      color: STATUS_COLORS[status] || '#6b7280',
    }));

    return {
      totalOrders: filtered.length,
      pendingOrders,
      fulfilledOrders,
      cancelledOrders,
      refundedOrders,
      orderStatusBreakdown,
    };
  }

  async getOrdersPaginated(params: {
    page: number;
    pageSize: number;
    from: Date;
    to: Date;
    filters?: FilterState;
  }): Promise<{ items: Order[]; pagination: PaginationParams }> {
    const { orders } = getMockData();
    let items = orders.filter((o) => inRange(o.createdAt, params.from, params.to));
    const f = params.filters;

    if (f) {
      if (f.search) {
        const q = f.search.toLowerCase();
        items = items.filter(
          (o) =>
            o.orderNumber.toLowerCase().includes(q) ||
            `${o.customer.firstName} ${o.customer.lastName}`.toLowerCase().includes(q) ||
            o.shippingAddress?.city.toLowerCase().includes(q) ||
            o.shippingAddress?.province.toLowerCase().includes(q)
        );
      }
      if (f.paymentStatus && f.paymentStatus !== 'all') {
        items = items.filter((o) => o.financialStatus === f.paymentStatus);
      }
      if (f.fulfillmentStatus && f.fulfillmentStatus !== 'all') {
        if (f.fulfillmentStatus === 'cancelled') items = items.filter((o) => Boolean(o.cancelledAt));
        else items = items.filter((o) => o.fulfillmentStatus === f.fulfillmentStatus && !o.cancelledAt);
      }
    }

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / params.pageSize));
    const page = Math.min(Math.max(1, params.page), totalPages);
    const start = (page - 1) * params.pageSize;

    return {
      items: items.slice(start, start + params.pageSize).map(sanitizeOrderForClient),
      pagination: { page, pageSize: params.pageSize, total, totalPages },
    };
  }

  async getOrderById(id: string): Promise<Order | null> {
    const { orders } = getMockData();
    const found = orders.find((o) => o.id === id);
    return found ? sanitizeOrderForClient(found) : null;
  }

  async getCustomerAnalytics(from: Date, to: Date): Promise<CustomerAnalytics> {
    const { orders, customers } = getMockData();
    const filteredOrders = orders.filter((o) => inRange(o.createdAt, from, to) && !o.cancelledAt);

    const activeCustomerIds = new Set(filteredOrders.map((o) => o.customer.id));
    const activeCustomers = customers.filter((c) => activeCustomerIds.has(c.id));

    const newCustomers = activeCustomers.filter((c) => !c.isReturning).length;
    const returningCustomers = activeCustomers.filter((c) => c.isReturning).length;
    const totalCustomers = activeCustomers.length;
    const repeatPurchaseRate = totalCustomers > 0 ? Math.round((returningCustomers / totalCustomers) * 1000) / 10 : 0;

    // Consistent with Overview & Sales: AOV = Gross Sales / Total Orders
    const totalRevenue = filteredOrders.reduce((s, o) => s + o.subtotalPrice, 0);
    const averageOrderValue = filteredOrders.length > 0 ? Math.round(totalRevenue / filteredOrders.length) : 0;
    const avgPurchaseFrequency = totalCustomers > 0 ? Math.round((filteredOrders.length / totalCustomers) * 100) / 100 : 0;

    const trendMap = new Map<string, { newCustomers: Set<string>; returningCustomers: Set<string> }>();
    const cursor = new Date(from);
    while (cursor <= to) {
      const k = toLocalDateKey(cursor);
      trendMap.set(k, { newCustomers: new Set(), returningCustomers: new Set() });
      cursor.setDate(cursor.getDate() + 1);
    }

    const custLookup = new Map(customers.map((c) => [c.id, c]));
    const cityMap = new Map<string, { customers: Set<string>; revenue: number }>();
    const stateMap = new Map<string, { customers: Set<string>; revenue: number }>();

    for (const o of filteredOrders) {
      const k = toLocalDateKey(new Date(o.createdAt));
      const bucket = trendMap.get(k);
      if (bucket) {
        const cust = custLookup.get(o.customer.id);
        if (cust?.isReturning) bucket.returningCustomers.add(o.customer.id);
        else bucket.newCustomers.add(o.customer.id);
      }

      const city = o.shippingAddress?.city || 'Unknown';
      const state = o.shippingAddress?.province || 'Unknown';
      const cm = cityMap.get(city) || { customers: new Set(), revenue: 0 };
      cm.customers.add(o.customer.id);
      cm.revenue += o.subtotalPrice;
      cityMap.set(city, cm);

      const sm = stateMap.get(state) || { customers: new Set(), revenue: 0 };
      sm.customers.add(o.customer.id);
      sm.revenue += o.subtotalPrice;
      stateMap.set(state, sm);
    }

    const customerTrends = Array.from(trendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, sets]) => ({
        date,
        label: formatShortDate(date),
        newCustomers: sets.newCustomers.size,
        returningCustomers: sets.returningCustomers.size,
      }));

    const customersByCity = Array.from(cityMap.entries())
      .map(([name, d]) => ({ name, count: d.customers.size, revenue: d.revenue }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    const customersByState = Array.from(stateMap.entries())
      .map(([name, d]) => ({ name, count: d.customers.size, revenue: d.revenue }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    const toSummary = (c: typeof customers[0]): CustomerSummary => {
      const { initials, displayLabel } = anonymizeName(c.firstName, c.lastName);
      return {
        id: c.id,
        initials,
        displayLabel,
        ordersCount: c.ordersCount,
        totalSpent: c.totalSpent,
        lastOrderAt: c.lastOrderAt || c.createdAt,
        city: c.city,
        province: c.province,
      };
    };

    const topCustomersBySpend = [...activeCustomers].sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 8).map(toSummary);
    const topCustomersByOrders = [...activeCustomers].sort((a, b) => b.ordersCount - a.ordersCount).slice(0, 8).map(toSummary);

    return {
      totalCustomers,
      newCustomers,
      returningCustomers,
      repeatPurchaseRate,
      averageOrderValue,
      avgPurchaseFrequency,
      customerTrends,
      customersByCity,
      customersByState,
      topCustomersBySpend,
      topCustomersByOrders,
    };
  }

  async getCustomersPaginated(params: {
    page: number;
    pageSize: number;
    from?: Date;
    to?: Date;
    search?: string;
    segment?: 'all' | 'new' | 'returning';
  }): Promise<{ items: CustomerSummary[]; pagination: PaginationParams }> {
    const { customers, orders } = getMockData();
    let list = [...customers];

    if (params.from && params.to) {
      const activeIds = new Set(
        orders
          .filter((o) => inRange(o.createdAt, params.from!, params.to!) && !o.cancelledAt)
          .map((o) => o.customer.id)
      );
      list = list.filter((c) => activeIds.has(c.id));
    }

    if (params.segment === 'new') list = list.filter((c) => !c.isReturning);
    else if (params.segment === 'returning') list = list.filter((c) => c.isReturning);

    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter((c) => {
        const { displayLabel } = anonymizeName(c.firstName, c.lastName);
        return (
          displayLabel.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          (c.city && c.city.toLowerCase().includes(q)) ||
          (c.province && c.province.toLowerCase().includes(q))
        );
      });
    }

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / params.pageSize));
    const page = Math.min(Math.max(1, params.page), totalPages);
    const start = (page - 1) * params.pageSize;

    const items = list.slice(start, start + params.pageSize).map((c) => {
      const { initials, displayLabel } = anonymizeName(c.firstName, c.lastName);
      return {
        id: c.id,
        initials,
        displayLabel,
        ordersCount: c.ordersCount,
        totalSpent: c.totalSpent,
        lastOrderAt: c.lastOrderAt || c.createdAt,
        city: c.city,
        province: c.province,
      };
    });

    return {
      items,
      pagination: { page, pageSize: params.pageSize, total, totalPages },
    };
  }
}

export const mockProvider = new MockDataProvider();
