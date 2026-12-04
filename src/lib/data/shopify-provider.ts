import { DataProvider } from './provider';
import { ShopifyAdminClient } from '@/lib/shopify/client';
import { getShopifyConfig } from '@/lib/shopify/config';
import { DashboardOverview, SalesData, PaginationParams, FilterState, ChartDataPoint } from '@/lib/types/dashboard';
import { Product, ProductAnalytics, ProductPerformance, ProductVariant } from '@/lib/types/product';
import { Order, OrderLineItem, OrdersOverview } from '@/lib/types/order';
import { CustomerAnalytics, CustomerSummary } from '@/lib/types/customer';
import { InventoryItem, InventoryOverview } from '@/lib/types/inventory';
import { getPreviousPeriod, formatShortDate, toLocalDateKey } from '@/lib/utils/dates';
import { BIKE_MODELS, DEFAULT_LOW_STOCK_THRESHOLD, RIDING_STYLES, STATUS_COLORS } from '@/lib/utils/constants';

// --- GraphQL Queries (Shopify Admin API 2026-10) ---
// Kept intentionally lean so each query stays well under Shopify's 1000-point max query cost.

const PRODUCTS_QUERY = `
  query FetchProducts($first: Int!, $after: String) {
    products(first: $first, after: $after) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        id
        title
        handle
        vendor
        productType
        category {
          name
        }
        tags
        status
        totalInventory
        createdAt
        updatedAt
        images(first: 1) {
          nodes {
            url
          }
        }
        variants(first: 10) {
          nodes {
            id
            title
            sku
            price
            compareAtPrice
            inventoryQuantity
            selectedOptions {
              name
              value
            }
          }
        }
      }
    }
  }
`;

const PRODUCTS_COUNT_QUERY = `
  query FetchProductsCount {
    productsCount(limit: null) {
      count
    }
  }
`;

const PRODUCTS_FILTERED_COUNT_QUERY = `
  query FetchFilteredProductsCount($query: String!) {
    productsCount(query: $query, limit: null) {
      count
    }
  }
`;

const PRODUCTS_FILTERED_QUERY = `
  query FetchFilteredProducts($first: Int!, $after: String, $query: String!) {
    products(first: $first, after: $after, query: $query) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        id
        title
        vendor
        productType
        category {
          name
        }
        totalInventory
        images(first: 1) {
          nodes {
            url
          }
        }
        variants(first: 10) {
          nodes {
            id
            title
            sku
            price
            inventoryQuantity
          }
        }
      }
    }
  }
`;

const VARIANT_INVENTORY_NODES_QUERY = `
  query FetchVariantInventory($ids: [ID!]!) {
    nodes(ids: $ids) {
      ... on ProductVariant {
        id
        inventoryItem {
          id
          tracked
          unitCost {
            amount
          }
          inventoryLevels(first: 3) {
            nodes {
              quantities(names: ["available"]) {
                name
                quantity
              }
              location {
                name
              }
            }
          }
        }
      }
    }
  }
`;

const LOCATIONS_QUERY = `
  query FetchLocations {
    locations(first: 10) {
      nodes {
        id
        name
        isActive
      }
    }
  }
`;

const ORDERS_QUERY = `
  query FetchOrders($first: Int!, $after: String, $query: String) {
    orders(first: $first, after: $after, query: $query, sortKey: CREATED_AT, reverse: true) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        id
        name
        createdAt
        updatedAt
        cancelledAt
        cancelReason
        displayFinancialStatus
        displayFulfillmentStatus
        totalPriceSet {
          shopMoney {
            amount
            currencyCode
          }
        }
        subtotalPriceSet {
          shopMoney {
            amount
          }
        }
        totalDiscountsSet {
          shopMoney {
            amount
          }
        }
        totalTaxSet {
          shopMoney {
            amount
          }
        }
        customer {
          id
          firstName
          lastName
          numberOfOrders
        }
        shippingAddress {
          city
          province
          country
        }
        note
        tags
        refunds {
          id
          createdAt
          note
          totalRefundedSet {
            shopMoney {
              amount
            }
          }
        }
        lineItems(first: 25) {
          nodes {
            id
            title
            variantTitle
            quantity
            sku
            vendor
            originalUnitPriceSet {
              shopMoney {
                amount
              }
            }
            totalDiscountSet {
              shopMoney {
                amount
              }
            }
            product {
              id
              productType
              category {
                name
              }
              tags
            }
          }
        }
      }
    }
  }
`;

const CUSTOMERS_QUERY = `
  query FetchCustomers($first: Int!, $after: String) {
    customers(first: $first, after: $after, sortKey: UPDATED_AT, reverse: true) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        id
        firstName
        lastName
        numberOfOrders
        amountSpent {
          amount
        }
        createdAt
        updatedAt
        defaultAddress {
          city
          province
        }
        tags
      }
    }
  }
`;

// --- Raw Shopify Node Types ---

interface RawMoney {
  amount?: string;
  currencyCode?: string;
}

interface RawProductNode {
  id: string;
  title: string;
  handle: string;
  vendor: string;
  productType: string;
  category?: { name: string } | null;
  tags: string[];
  status: string;
  totalInventory: number;
  createdAt: string;
  updatedAt: string;
  images?: { nodes: Array<{ url: string }> };
  metafields?: { nodes: Array<{ namespace: string; key: string; value: string }> };
  variants?: {
    nodes: Array<{
      id: string;
      title: string;
      sku: string | null;
      price: string;
      compareAtPrice: string | null;
      inventoryQuantity: number | null;
      selectedOptions?: Array<{ name: string; value: string }>;
      inventoryItem?: {
        id: string;
        tracked?: boolean;
        unitCost?: RawMoney | null;
        inventoryLevels?: {
          nodes: Array<{
            quantities: Array<{ name: string; quantity: number }>;
            location?: { name: string } | null;
          }>;
        };
      } | null;
    }>;
  };
}

interface RawOrderNode {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  cancelledAt: string | null;
  cancelReason: string | null;
  displayFinancialStatus: string | null;
  displayFulfillmentStatus: string | null;
  totalPriceSet?: { shopMoney?: RawMoney };
  subtotalPriceSet?: { shopMoney?: RawMoney };
  totalDiscountsSet?: { shopMoney?: RawMoney };
  totalTaxSet?: { shopMoney?: RawMoney };
  customer?: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    numberOfOrders?: string | number | null;
  } | null;
  shippingAddress?: {
    city: string | null;
    province: string | null;
    country: string | null;
  } | null;
  note: string | null;
  tags: string[];
  refunds?: Array<{
    id: string;
    createdAt: string;
    note: string | null;
    totalRefundedSet?: { shopMoney?: RawMoney };
  }>;
  lineItems?: {
    nodes: Array<{
      id: string;
      title: string;
      variantTitle: string | null;
      quantity: number;
      sku: string | null;
      vendor: string | null;
      originalUnitPriceSet?: { shopMoney?: RawMoney };
      totalDiscountSet?: { shopMoney?: RawMoney };
      product?: {
        id: string;
        productType: string;
        category?: { name: string } | null;
        tags: string[];
      } | null;
    }>;
  };
}

interface RawCustomerNode {
  id: string;
  firstName: string | null;
  lastName: string | null;
  numberOfOrders?: string | number | null;
  amountSpent?: RawMoney | null;
  createdAt: string;
  updatedAt: string;
  defaultAddress?: {
    city: string | null;
    province: string | null;
  } | null;
  tags: string[];
}

// --- Helpers ---

function extractNumericId(gid: string): string {
  const parts = gid.split('/');
  return parts[parts.length - 1] || gid;
}

function toNumber(val: string | number | null | undefined): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

function anonymizeName(firstName?: string | null, lastName?: string | null): { initials: string; displayLabel: string } {
  const first = (firstName || 'Rider').trim();
  const last = (lastName || '').trim();
  const f = first[0]?.toUpperCase() || 'R';
  const l = last[0]?.toUpperCase() || '';
  return {
    initials: l ? `${f}${l}` : f,
    displayLabel: l ? `${first} ${l}.` : first,
  };
}

function extractTagsByList(tags: string[], knownList: readonly string[]): string[] {
  const lowerTags = tags.map((t) => t.toLowerCase());
  return knownList.filter((item) =>
    lowerTags.some((t) => t.includes(item.toLowerCase()))
  );
}

function mapFinancialStatus(status?: string | null): Order['financialStatus'] {
  switch ((status || '').toUpperCase()) {
    case 'PAID':
      return 'paid';
    case 'PARTIALLY_PAID':
      return 'partially_paid';
    case 'REFUNDED':
      return 'refunded';
    case 'PARTIALLY_REFUNDED':
      return 'partially_refunded';
    case 'VOIDED':
    case 'EXPIRED':
      return 'voided';
    default:
      return 'pending';
  }
}

function mapFulfillmentStatus(status?: string | null): Order['fulfillmentStatus'] {
  switch ((status || '').toUpperCase()) {
    case 'FULFILLED':
      return 'fulfilled';
    case 'PARTIALLY_FULFILLED':
    case 'IN_PROGRESS':
      return 'partial';
    case 'RESTOCKED':
      return 'restocked';
    default:
      return 'unfulfilled';
  }
}

function inRange(dateStr: string, from: Date, to: Date): boolean {
  const t = new Date(dateStr).getTime();
  return t >= from.getTime() && t <= to.getTime();
}

export class ShopifyDataProvider implements DataProvider {
  private pendingProducts: Promise<Product[]> | null = null;
  private pendingInventory = new Map<number, Promise<InventoryItem[]>>();
  private pendingOrders = new Map<string, Promise<Order[]>>();
  private pendingCustomers: Promise<CustomerSummary[]> | null = null;
  private pendingStockSummary = new Map<
    number,
    Promise<{ totalProducts: number; lowStockProducts: number; outOfStockProducts: number; lowStockAlerts: InventoryItem[] }>
  >();
  private cachedStockSummaries = new Map<
    number,
    {
      data: { totalProducts: number; lowStockProducts: number; outOfStockProducts: number; lowStockAlerts: InventoryItem[] };
      expiresAt: number;
    }
  >();
  private cachedOrderWindows: Array<{ fromMs: number; toMs: number; orders: Order[]; expiresAt: number }> = [];

  private getClient(): ShopifyAdminClient {
    return new ShopifyAdminClient();
  }

  private async fetchAllProducts(): Promise<Product[]> {
    if (this.pendingProducts) {
      return this.pendingProducts;
    }

    const promise = (async () => {
      const client = this.getClient();
      const rawNodes = await client.paginateGraphql<RawProductNode>(
        PRODUCTS_QUERY,
        (data) => {
          const conn = data.products as { nodes: RawProductNode[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } };
          return conn;
        },
        15,
        undefined,
        { cacheKeyPrefix: 'shopify:products', pageSize: 250 }
      );

      return rawNodes.map((n) => {
        const imgs = (n.images?.nodes || []).map((i) => i.url);
        const variants: ProductVariant[] = (n.variants?.nodes || []).map((v) => {
          const opts = v.selectedOptions || [];
          const sizeOpt = opts.find((o) => o.name.toLowerCase() === 'size')?.value;
          const colorOpt = opts.find((o) => o.name.toLowerCase() === 'color' || o.name.toLowerCase() === 'colour')?.value;
          return {
            id: v.id,
            title: v.title,
            sku: v.sku || 'N/A',
            price: toNumber(v.price),
            compareAtPrice: v.compareAtPrice ? toNumber(v.compareAtPrice) : undefined,
            inventoryQuantity: v.inventoryQuantity ?? 0,
            size: sizeOpt,
            color: colorOpt,
          };
        });

        const bikeCompatibility = extractTagsByList(n.tags || [], BIKE_MODELS);
        const ridingStyle = extractTagsByList(n.tags || [], RIDING_STYLES);

        const statusRaw = (n.status || 'ACTIVE').toLowerCase();
        const status: Product['status'] =
          statusRaw === 'draft' ? 'draft' : statusRaw === 'archived' ? 'archived' : 'active';

        return {
          id: n.id,
          title: n.title,
          handle: n.handle,
          vendor: n.vendor || 'Unbranded',
          productType: n.productType || 'General',
          category: n.category?.name || n.productType || 'Uncategorized',
          tags: n.tags || [],
          status,
          imageUrl: imgs[0] || '',
          images: imgs,
          variants,
          totalInventory: n.totalInventory ?? variants.reduce((s, v) => s + v.inventoryQuantity, 0),
          createdAt: n.createdAt,
          updatedAt: n.updatedAt,
          bikeCompatibility,
          ridingStyle,
        };
      });
    })().finally(() => {
      this.pendingProducts = null;
    });

    this.pendingProducts = promise;
    return promise;
  }

  private async fetchOrdersInWindow(from: Date, to: Date): Promise<Order[]> {
    const nowMs = Date.now();
    const fromMs = from.getTime();
    const toMs = to.getTime();

    // Reuse a wider cached order window if it completely covers [from, to]
    const superset = this.cachedOrderWindows.find(
      (w) => w.expiresAt > nowMs && w.fromMs <= fromMs && w.toMs >= toMs
    );
    if (superset) {
      return superset.orders.filter((o) => inRange(o.createdAt, from, to));
    }

    const cachePrefix = `shopify:orders:${toLocalDateKey(from)}:${toLocalDateKey(to)}`;
    const existing = this.pendingOrders.get(cachePrefix);
    if (existing) {
      return existing;
    }

    const promise = (async () => {
      const client = this.getClient();
      const { storeDomain } = getShopifyConfig();
      const storeHandle = storeDomain.replace('.myshopify.com', '');
      const queryStr = `created_at:>=${from.toISOString()} created_at:<=${to.toISOString()}`;

      const rawNodes = await client.paginateGraphql<RawOrderNode>(
        ORDERS_QUERY,
        (data) => {
          const conn = data.orders as { nodes: RawOrderNode[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } };
          return conn;
        },
        15,
        { query: queryStr },
        { cacheKeyPrefix: cachePrefix, pageSize: 150 }
      );

      const mapped = rawNodes.map((n) => {
        const numericId = extractNumericId(n.id);
        const { displayLabel } = anonymizeName(n.customer?.firstName, n.customer?.lastName);
        const nameParts = displayLabel.split(' ');

        const lineItems: OrderLineItem[] = (n.lineItems?.nodes || []).map((li) => {
          const tags = li.product?.tags || [];
          return {
            id: li.id,
            title: li.title,
            variantTitle: li.variantTitle || 'Default',
            quantity: li.quantity,
            price: toNumber(li.originalUnitPriceSet?.shopMoney?.amount),
            totalDiscount: toNumber(li.totalDiscountSet?.shopMoney?.amount),
            sku: li.sku || 'N/A',
            vendor: li.vendor || 'Unbranded',
            productId: li.product?.id || '',
            category: li.product?.category?.name || li.product?.productType || 'Uncategorized',
            bikeCompatibility: extractTagsByList(tags, BIKE_MODELS),
          };
        });

        const refunds = (n.refunds || []).map((r) => ({
          id: r.id,
          createdAt: r.createdAt,
          amount: toNumber(r.totalRefundedSet?.shopMoney?.amount),
          reason: r.note || undefined,
        }));

        return {
          id: n.id,
          orderNumber: n.name,
          createdAt: n.createdAt,
          updatedAt: n.updatedAt,
          totalPrice: toNumber(n.totalPriceSet?.shopMoney?.amount),
          subtotalPrice: toNumber(n.subtotalPriceSet?.shopMoney?.amount),
          totalDiscounts: toNumber(n.totalDiscountsSet?.shopMoney?.amount),
          totalTax: toNumber(n.totalTaxSet?.shopMoney?.amount),
          currency: n.totalPriceSet?.shopMoney?.currencyCode || 'INR',
          financialStatus: mapFinancialStatus(n.displayFinancialStatus),
          fulfillmentStatus: mapFulfillmentStatus(n.displayFulfillmentStatus),
          cancelledAt: n.cancelledAt || undefined,
          cancelReason: n.cancelReason || undefined,
          customer: {
            id: n.customer?.id || `guest_${numericId}`,
            firstName: nameParts[0] || 'Guest',
            lastName: nameParts[1] || '',
            ordersCount: toNumber(n.customer?.numberOfOrders) || 1,
          },
          lineItems,
          shippingAddress: n.shippingAddress
            ? {
                city: n.shippingAddress.city || '',
                province: n.shippingAddress.province || '',
                country: n.shippingAddress.country || 'India',
                zip: '',
              }
            : undefined,
          note: n.note || undefined,
          tags: n.tags || [],
          refunds,
          shopifyAdminUrl: storeHandle ? `https://admin.shopify.com/store/${storeHandle}/orders/${numericId}` : undefined,
        };
      });

      this.cachedOrderWindows = this.cachedOrderWindows.filter((w) => w.expiresAt > Date.now());
      this.cachedOrderWindows.push({
        fromMs,
        toMs,
        orders: mapped,
        expiresAt: Date.now() + 300_000,
      });

      return mapped;
    })().finally(() => {
      this.pendingOrders.delete(cachePrefix);
    });

    this.pendingOrders.set(cachePrefix, promise);
    return promise;
  }

  private async fetchCustomers(): Promise<CustomerSummary[]> {
    if (this.pendingCustomers) {
      return this.pendingCustomers;
    }

    const promise = (async () => {
      const client = this.getClient();
      const rawNodes = await client.paginateGraphql<RawCustomerNode>(
        CUSTOMERS_QUERY,
        (data) => {
          const conn = data.customers as { nodes: RawCustomerNode[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } };
          return conn;
        },
        15,
        undefined,
        { cacheKeyPrefix: 'shopify:customers', pageSize: 100 }
      );

      return rawNodes.map((c) => {
        const { initials, displayLabel } = anonymizeName(c.firstName, c.lastName);
        return {
          id: c.id,
          initials,
          displayLabel,
          ordersCount: toNumber(c.numberOfOrders),
          totalSpent: toNumber(c.amountSpent?.amount),
          lastOrderAt: c.updatedAt || c.createdAt,
          city: c.defaultAddress?.city || undefined,
          province: c.defaultAddress?.province || undefined,
        };
      });
    })().finally(() => {
      this.pendingCustomers = null;
    });

    this.pendingCustomers = promise;
    return promise;
  }

  private async fetchOverviewStockSummary(threshold: number): Promise<{
    totalProducts: number;
    lowStockProducts: number;
    outOfStockProducts: number;
    lowStockAlerts: InventoryItem[];
  }> {
    const cached = this.cachedStockSummaries.get(threshold);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    const existing = this.pendingStockSummary.get(threshold);
    if (existing) {
      return existing;
    }

    const promise = (async () => {
      const client = this.getClient();
      const maxTotalFilter = Math.max(50, threshold * 10);
      const lowCountFilter = `inventory_total:>0 inventory_total:<=${Math.max(threshold * 2, threshold + 5)}`;

      const [countRes, oosCountRes, lowCountRes, lowAlertsRes] = await Promise.all([
        client.graphql<{ productsCount: { count: number } }>(
          PRODUCTS_COUNT_QUERY,
          undefined,
          { cacheKey: 'shopify:products-count' }
        ),
        client.graphql<{ productsCount: { count: number } }>(
          PRODUCTS_FILTERED_COUNT_QUERY,
          { query: 'inventory_total:<=0' },
          { cacheKey: 'shopify:oos-count' }
        ),
        client.graphql<{ productsCount: { count: number } }>(
          PRODUCTS_FILTERED_COUNT_QUERY,
          { query: lowCountFilter },
          { cacheKey: `shopify:low-count:${threshold}` }
        ),
        client.graphql<{ products: { nodes: RawProductNode[] } }>(
          PRODUCTS_FILTERED_QUERY,
          { first: 25, query: `inventory_total:>0 inventory_total:<=${maxTotalFilter}` },
          { cacheKey: `shopify:low-alerts:${threshold}` }
        ),
      ]);

      const lowStockNodes = lowAlertsRes.products?.nodes || [];
      const lowProducts = lowStockNodes.filter(
        (p) => p.totalInventory > 0 && p.totalInventory <= threshold * Math.max(1, p.variants?.nodes?.length || 1)
      );

      const lowStockAlerts: InventoryItem[] = [];
      for (const p of lowProducts) {
        if (lowStockAlerts.length >= 10) break;
        const img = p.images?.nodes[0]?.url || '';
        const category = p.category?.name || p.productType || 'Uncategorized';
        for (const v of p.variants?.nodes || []) {
          const qty = v.inventoryQuantity ?? 0;
          if (qty > 0 && qty <= threshold) {
            lowStockAlerts.push({
              productId: p.id,
              variantId: v.id,
              productTitle: p.title,
              variantTitle: v.title,
              sku: v.sku || 'N/A',
              vendor: p.vendor || 'Unbranded',
              category,
              inventoryQuantity: qty,
              price: toNumber(v.price),
              location: 'Primary Location',
              status: 'low-stock',
              imageUrl: img,
              lowStockThreshold: threshold,
              reorderSuggestion: Math.max(5, threshold * 2 - qty),
            });
            if (lowStockAlerts.length >= 10) break;
          }
        }
      }

      const result = {
        totalProducts: countRes.productsCount?.count ?? 0,
        lowStockProducts: lowCountRes.productsCount?.count ?? lowProducts.length,
        outOfStockProducts: oosCountRes.productsCount?.count ?? 0,
        lowStockAlerts,
      };
      this.cachedStockSummaries.set(threshold, {
        data: result,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      return result;
    })().finally(() => {
      this.pendingStockSummary.delete(threshold);
    });

    this.pendingStockSummary.set(threshold, promise);
    return promise;
  }

  private buildDashboardOverview(
    from: Date,
    to: Date,
    stockSummary: { totalProducts: number; lowStockProducts: number; outOfStockProducts: number },
    orders: Order[]
  ): DashboardOverview {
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

    const activeReturningIds = new Set(
      currentOrders.filter((o) => o.customer.ordersCount > 1).map((o) => o.customer.id)
    );

    return {
      totalSales,
      netSales,
      totalOrders,
      averageOrderValue,
      totalProducts: stockSummary.totalProducts,
      lowStockProducts: stockSummary.lowStockProducts,
      outOfStockProducts: stockSummary.outOfStockProducts,
      returningCustomers: activeReturningIds.size,
      previousPeriod: {
        totalSales: prevSales,
        netSales: prevNetSales,
        totalOrders: prevOrderCount,
        averageOrderValue: prevAOV,
      },
    };
  }

  async getDashboardOverview(from: Date, to: Date, threshold = DEFAULT_LOW_STOCK_THRESHOLD): Promise<DashboardOverview> {
    const prev = getPreviousPeriod(from, to);
    const [stockSummary, orders] = await Promise.all([
      this.fetchOverviewStockSummary(threshold),
      this.fetchOrdersInWindow(prev.from, to),
    ]);
    return this.buildDashboardOverview(from, to, stockSummary, orders);
  }

  /**
   * Fast single-pass Overview bundle: avoids scanning all 2,500+ products on initial dashboard load
   * and reuses the single 60-day orders fetch across Overview, Sales, Top Products, and Recent Orders.
   */
  async getOverviewBundle(
    from: Date,
    to: Date,
    threshold = DEFAULT_LOW_STOCK_THRESHOLD,
    granularity: 'daily' | 'weekly' | 'monthly' | 'yearly' = 'daily'
  ) {
    const prev = getPreviousPeriod(from, to);
    const [stockSummary, allOrders] = await Promise.all([
      this.fetchOverviewStockSummary(threshold),
      this.fetchOrdersInWindow(prev.from, to),
    ]);

    const overview = this.buildDashboardOverview(from, to, stockSummary, allOrders);
    const [sales, ordersOverview, recentOrders] = await Promise.all([
      this.getSalesAnalytics(from, to, granularity),
      this.getOrdersOverview(from, to),
      this.getOrdersPaginated({ page: 1, pageSize: 6, from, to }),
    ]);

    // Derive top 5 selling products directly from current-period orders (0 extra product API calls)
    const currentOrders = allOrders.filter((o) => inRange(o.createdAt, from, to) && !o.cancelledAt);
    const prodMap = new Map<string, ProductAnalytics>();
    for (const o of currentOrders) {
      for (const li of o.lineItems) {
        const key = li.productId || li.title;
        const cur = prodMap.get(key) || {
          productId: key,
          title: li.title,
          vendor: li.vendor,
          category: li.category,
          productType: li.category,
          imageUrl: '',
          unitsSold: 0,
          revenue: 0,
          inventoryQuantity: 0,
          status: 'active' as const,
          bikeCompatibility: li.bikeCompatibility || [],
          variants: [],
        };
        cur.unitsSold += li.quantity;
        cur.revenue += li.price * li.quantity;
        prodMap.set(key, cur);
      }
    }
    const topSellingProducts = Array.from(prodMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    return {
      overview,
      revenueOverTime: sales.revenueOverTime,
      ordersOverTime: sales.ordersOverTime,
      salesByCategory: sales.salesByCategory,
      salesByBrand: sales.salesByBrand,
      orderStatusBreakdown: ordersOverview.orderStatusBreakdown,
      topSellingProducts,
      recentOrders: recentOrders.items,
      lowStockAlerts: stockSummary.lowStockAlerts.slice(0, 5),
    };
  }

  async getSalesAnalytics(
    from: Date,
    to: Date,
    granularity: 'daily' | 'weekly' | 'monthly' | 'yearly' = 'daily'
  ): Promise<SalesData & { salesByBikeModel: { name: string; value: number; count: number }[] }> {
    const prev = getPreviousPeriod(from, to);
    const orders = await this.fetchOrdersInWindow(prev.from, to);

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
      if (granularity === 'yearly') return String(d.getFullYear());
      if (granularity === 'monthly') return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (granularity === 'weekly') {
        const copy = new Date(d);
        copy.setDate(copy.getDate() - copy.getDay());
        return toLocalDateKey(copy);
      }
      return toLocalDateKey(d);
    };

    const bucketLabel = (key: string): string => {
      if (granularity === 'yearly') return key;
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

    return {
      grossSales,
      netSales,
      discounts,
      refunds,
      totalOrders,
      averageOrderValue,
      revenueOverTime,
      ordersOverTime,
      salesByCategory: Array.from(catMap.entries()).map(([name, d]) => ({ name, ...d })).sort((a, b) => b.value - a.value),
      salesByBrand: Array.from(brandMap.entries()).map(([name, d]) => ({ name, ...d })).sort((a, b) => b.value - a.value).slice(0, 12),
      salesByBikeModel: Array.from(bikeMap.entries()).map(([name, d]) => ({ name, ...d })).sort((a, b) => b.value - a.value).slice(0, 10),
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

  private async computeProductAnalytics(from: Date, to: Date): Promise<ProductAnalytics[]> {
    const [products, orders] = await Promise.all([
      this.fetchAllProducts(),
      this.fetchOrdersInWindow(from, to),
    ]);

    const activeOrders = orders.filter((o) => inRange(o.createdAt, from, to) && !o.cancelledAt);
    const salesMap = new Map<string, { units: number; revenue: number }>();

    for (const o of activeOrders) {
      for (const li of o.lineItems) {
        if (!li.productId) continue;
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
    const analytics = await this.computeProductAnalytics(from, to);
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
    let items = await this.computeProductAnalytics(params.from, params.to);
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
      if (f.brand && f.brand !== 'all') items = items.filter((i) => i.vendor === f.brand);
      if (f.category && f.category !== 'all') items = items.filter((i) => i.category === f.category);
      if (f.productType && f.productType !== 'all') items = items.filter((i) => i.productType === f.productType);
      if (f.bikeModel && f.bikeModel !== 'all') items = items.filter((i) => i.bikeCompatibility.includes(f.bikeModel!));
      if (f.stockStatus && f.stockStatus !== 'all') {
        if (f.stockStatus === 'out-of-stock') items = items.filter((i) => i.inventoryQuantity === 0);
        else if (f.stockStatus === 'low-stock') items = items.filter((i) => i.inventoryQuantity > 0 && i.inventoryQuantity <= DEFAULT_LOW_STOCK_THRESHOLD * Math.max(1, i.variants.length));
        else if (f.stockStatus === 'in-stock') items = items.filter((i) => i.inventoryQuantity > DEFAULT_LOW_STOCK_THRESHOLD * Math.max(1, i.variants.length));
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

  private async fetchLocations(): Promise<string[]> {
    const client = this.getClient();
    const data = await client.graphql<{
      locations: { nodes: Array<{ id: string; name: string; isActive: boolean }> };
    }>(LOCATIONS_QUERY, undefined, { cacheKey: 'shopify:locations' });
    const active = data.locations.nodes.filter((l) => l.isActive).map((l) => l.name);
    return active.length > 0 ? active : ['Primary Location'];
  }

  private async buildBaseInventoryItems(threshold = DEFAULT_LOW_STOCK_THRESHOLD): Promise<InventoryItem[]> {
    const existing = this.pendingInventory.get(threshold);
    if (existing) {
      return existing;
    }

    const promise = (async () => {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const now = new Date();
      const [products, recentOrders, locations] = await Promise.all([
        this.fetchAllProducts(),
        this.fetchOrdersInWindow(thirtyDaysAgo, now),
        this.fetchLocations(),
      ]);

      const primaryLocation = locations[0] || 'Primary Location';
      const skuSales30d = new Map<string, number>();
      for (const o of recentOrders) {
        if (o.cancelledAt) continue;
        for (const li of o.lineItems) {
          if (!li.sku || li.sku === 'N/A') continue;
          skuSales30d.set(li.sku, (skuSales30d.get(li.sku) || 0) + li.quantity);
        }
      }

      const items: InventoryItem[] = [];
      for (const p of products) {
        for (const v of p.variants) {
          const qty = v.inventoryQuantity ?? 0;
          const status: InventoryItem['status'] =
            qty === 0 ? 'out-of-stock' : qty <= threshold ? 'low-stock' : 'in-stock';
          const unitsSold30d = skuSales30d.get(v.sku) || 0;
          const dailySalesVelocity = Math.round((unitsSold30d / 30) * 100) / 100;
          const daysOfStockRemaining =
            dailySalesVelocity > 0 ? Math.round((qty / dailySalesVelocity) * 10) / 10 : null;

          let reorderSuggestion = 0;
          let reorderBasis: 'velocity' | 'threshold' = 'threshold';
          if (dailySalesVelocity > 0 && (qty <= threshold || (daysOfStockRemaining !== null && daysOfStockRemaining < 14))) {
            reorderSuggestion = Math.max(0, Math.max(Math.ceil(dailySalesVelocity * 21), threshold * 2) - qty);
            reorderBasis = 'velocity';
          } else if (status === 'out-of-stock') {
            reorderSuggestion = Math.max(10, threshold * 2);
          } else if (status === 'low-stock') {
            reorderSuggestion = Math.max(5, threshold * 2 - qty);
          }

          items.push({
            productId: p.id,
            variantId: v.id,
            productTitle: p.title,
            variantTitle: v.title,
            sku: v.sku,
            vendor: p.vendor,
            category: p.category,
            inventoryQuantity: qty,
            price: v.price,
            location: primaryLocation,
            status,
            imageUrl: p.imageUrl,
            lowStockThreshold: threshold,
            reorderSuggestion,
            unitsSold30d,
            dailySalesVelocity,
            daysOfStockRemaining,
            reorderBasis,
          });
        }
      }

      return items;
    })().finally(() => {
      this.pendingInventory.delete(threshold);
    });

    this.pendingInventory.set(threshold, promise);
    return promise;
  }

  private async enrichPageInventoryItems(items: InventoryItem[], threshold: number): Promise<InventoryItem[]> {
    if (items.length === 0) return items;
    const client = this.getClient();
    const ids = items.map((i) => i.variantId);
    const cacheKey = `shopify:inv-nodes:${ids.join(',')}`;

    const data = await client.graphql<{
      nodes: Array<{
        id?: string;
        inventoryItem?: {
          tracked?: boolean;
          unitCost?: RawMoney | null;
          inventoryLevels?: {
            nodes: Array<{
              quantities: Array<{ name: string; quantity: number }>;
              location?: { name: string } | null;
            }>;
          };
        } | null;
      } | null>;
    }>(VARIANT_INVENTORY_NODES_QUERY, { ids }, { cacheKey });

    const nodeMap = new Map<string, NonNullable<(typeof data.nodes)[number]>>();
    for (const n of data.nodes || []) {
      if (n?.id) nodeMap.set(n.id, n);
    }

    return items.map((item) => {
      const node = nodeMap.get(item.variantId);
      if (!node?.inventoryItem) return item;
      const isTracked = node.inventoryItem.tracked !== false;
      const unitCostRaw = node.inventoryItem.unitCost?.amount;
      const costPrice = unitCostRaw !== undefined && unitCostRaw !== null ? toNumber(unitCostRaw) : undefined;
      const levels = node.inventoryItem.inventoryLevels?.nodes || [];
      const primaryLvl = levels[0];
      const availQty = primaryLvl
        ? primaryLvl.quantities.find((q) => q.name === 'available')?.quantity ?? item.inventoryQuantity
        : item.inventoryQuantity;
      const locName = primaryLvl?.location?.name || item.location;

      const status: InventoryItem['status'] = !isTracked
        ? 'in-stock'
        : availQty === 0
          ? 'out-of-stock'
          : availQty <= threshold
            ? 'low-stock'
            : 'in-stock';

      return {
        ...item,
        inventoryQuantity: availQty,
        location: locName,
        costPrice,
        inventoryValue: costPrice !== undefined ? costPrice * availQty : undefined,
        status,
        reorderSuggestion: isTracked ? item.reorderSuggestion : 0,
      };
    });
  }

  async getInventoryOverview(threshold = DEFAULT_LOW_STOCK_THRESHOLD): Promise<InventoryOverview> {
    const items = await this.buildBaseInventoryItems(threshold);
    const totalUnits = items.reduce((s, i) => s + i.inventoryQuantity, 0);
    const availableUnits = items.filter((i) => i.inventoryQuantity > 0).reduce((s, i) => s + i.inventoryQuantity, 0);
    const lowStockAlerts = items.filter((i) => i.status === 'low-stock');
    const outOfStockItems = items.filter((i) => i.status === 'out-of-stock');

    const brandMap = new Map<string, { units: number; value: number }>();
    const catMap = new Map<string, { units: number; value: number }>();
    const locMap = new Map<string, { units: number; skuCount: number }>();

    for (const i of items) {
      const b = brandMap.get(i.vendor) || { units: 0, value: 0 };
      b.units += i.inventoryQuantity;
      brandMap.set(i.vendor, b);

      const c = catMap.get(i.category) || { units: 0, value: 0 };
      c.units += i.inventoryQuantity;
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
      totalInventoryValue: null,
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
    const threshold = params.threshold ?? DEFAULT_LOW_STOCK_THRESHOLD;
    let items = await this.buildBaseInventoryItems(threshold);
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

    const pageSlice = items.slice(start, start + params.pageSize);
    const enriched = await this.enrichPageInventoryItems(pageSlice, threshold);

    return {
      items: enriched,
      pagination: { page, pageSize: params.pageSize, total, totalPages },
    };
  }

  async getOrdersOverview(from: Date, to: Date): Promise<OrdersOverview> {
    const filtered = await this.fetchOrdersInWindow(from, to);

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
    let items = await this.fetchOrdersInWindow(params.from, params.to);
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
      if (f.paymentStatus && f.paymentStatus !== 'all') items = items.filter((o) => o.financialStatus === f.paymentStatus);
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
      items: items.slice(start, start + params.pageSize),
      pagination: { page, pageSize: params.pageSize, total, totalPages },
    };
  }

  async getOrderById(id: string): Promise<Order | null> {
    const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
    const orders = await this.fetchOrdersInWindow(sixtyDaysAgo, new Date());
    return orders.find((o) => o.id === id) || null;
  }

  async getCustomerAnalytics(from: Date, to: Date): Promise<CustomerAnalytics> {
    const [orders, allCustomers] = await Promise.all([
      this.fetchOrdersInWindow(from, to),
      this.fetchCustomers(),
    ]);

    const filteredOrders = orders.filter((o) => inRange(o.createdAt, from, to) && !o.cancelledAt);
    const activeCustMap = new Map<string, { isReturning: boolean }>();
    for (const o of filteredOrders) {
      activeCustMap.set(o.customer.id, { isReturning: o.customer.ordersCount > 1 });
    }

    const totalCustomers = activeCustMap.size;
    let returningCustomers = 0;
    for (const v of activeCustMap.values()) {
      if (v.isReturning) returningCustomers++;
    }
    const newCustomers = totalCustomers - returningCustomers;
    const repeatPurchaseRate = totalCustomers > 0 ? Math.round((returningCustomers / totalCustomers) * 1000) / 10 : 0;

    const totalRevenue = filteredOrders.reduce((s, o) => s + o.subtotalPrice, 0);
    const averageOrderValue = filteredOrders.length > 0 ? Math.round(totalRevenue / filteredOrders.length) : 0;
    const avgPurchaseFrequency = totalCustomers > 0 ? Math.round((filteredOrders.length / totalCustomers) * 100) / 100 : 0;

    const trendMap = new Map<string, { newCustomers: Set<string>; returningCustomers: Set<string> }>();
    const cursor = new Date(from);
    while (cursor <= to) {
      trendMap.set(toLocalDateKey(cursor), { newCustomers: new Set(), returningCustomers: new Set() });
      cursor.setDate(cursor.getDate() + 1);
    }

    const cityMap = new Map<string, { customers: Set<string>; revenue: number }>();
    const stateMap = new Map<string, { customers: Set<string>; revenue: number }>();

    for (const o of filteredOrders) {
      const k = toLocalDateKey(new Date(o.createdAt));
      const bucket = trendMap.get(k);
      if (bucket) {
        if (o.customer.ordersCount > 1) bucket.returningCustomers.add(o.customer.id);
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

    const topCustomersBySpend = [...allCustomers].sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 8);
    const topCustomersByOrders = [...allCustomers].sort((a, b) => b.ordersCount - a.ordersCount).slice(0, 8);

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
    let list = await this.fetchCustomers();

    if (params.from && params.to) {
      const orders = await this.fetchOrdersInWindow(params.from, params.to);
      const activeIds = new Set(orders.filter((o) => !o.cancelledAt).map((o) => o.customer.id));
      list = list.filter((c) => activeIds.has(c.id));
    }

    if (params.segment === 'new') list = list.filter((c) => c.ordersCount <= 1);
    else if (params.segment === 'returning') list = list.filter((c) => c.ordersCount > 1);

    if (params.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (c) =>
          c.displayLabel.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q) ||
          (c.city && c.city.toLowerCase().includes(q)) ||
          (c.province && c.province.toLowerCase().includes(q))
      );
    }

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / params.pageSize));
    const page = Math.min(Math.max(1, params.page), totalPages);
    const start = (page - 1) * params.pageSize;

    return {
      items: list.slice(start, start + params.pageSize),
      pagination: { page, pageSize: params.pageSize, total, totalPages },
    };
  }
}

export const shopifyProvider = new ShopifyDataProvider();
