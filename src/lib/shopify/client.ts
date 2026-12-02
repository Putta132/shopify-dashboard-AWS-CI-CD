/**
 * Shopify Admin GraphQL API Client (Server-Side Only)
 *
 * IMPORTANT: Never import this file in Client Components ('use client').
 * All Shopify API calls must execute exclusively inside Next.js API Routes
 * or Server Components using environment variables.
 *
 * Read-Only Scopes: read_products, read_orders, read_customers, read_inventory, read_locations
 */

import {
  getShopifyConfig,
  SHOPIFY_CACHE_TTL_SECONDS,
  ShopifyConfig,
  SyncStatus,
} from './config';

export class ShopifyRateLimiter {
  private lastRequestTime = 0;
  private minIntervalMs: number;

  constructor(requestsPerSecond = 2) {
    this.minIntervalMs = Math.ceil(1000 / requestsPerSecond);
  }

  async throttle(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastRequestTime;
    if (elapsed < this.minIntervalMs) {
      await new Promise((resolve) => setTimeout(resolve, this.minIntervalMs - elapsed));
    }
    this.lastRequestTime = Date.now();
  }
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

// Server-side in-memory sync state & TTL cache
const syncState: {
  lastSyncAt: string | null;
  lastError: string | null;
  status: SyncStatus['status'];
} = {
  lastSyncAt: null,
  lastError: null,
  status: (process.env.DATA_SOURCE || 'mock') === 'shopify' ? 'idle' : 'demo',
};

const responseCache = new Map<string, CacheEntry<unknown>>();

export function getSyncStatus(): SyncStatus {
  const config = getShopifyConfig();
  const mode = (process.env.DATA_SOURCE || 'mock') === 'shopify' ? 'shopify' : 'mock';
  return {
    mode,
    status: mode === 'mock' ? 'demo' : syncState.status,
    apiVersion: config.apiVersion,
    lastSyncAt: syncState.lastSyncAt,
    lastError: syncState.lastError,
    cacheTtlSeconds: SHOPIFY_CACHE_TTL_SECONDS,
  };
}

export interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

export class ShopifyAdminClient {
  private config: ShopifyConfig;
  private rateLimiter: ShopifyRateLimiter;

  constructor(config?: Partial<ShopifyConfig>) {
    this.config = getShopifyConfig(config);
    this.rateLimiter = new ShopifyRateLimiter(2);
  }

  isConfigured(): boolean {
    return Boolean(this.config.storeDomain && this.config.accessToken);
  }

  getApiVersion(): string {
    return this.config.apiVersion;
  }

  async graphql<T>(
    query: string,
    variables?: Record<string, unknown>,
    options?: { cacheKey?: string; cacheTtlSeconds?: number }
  ): Promise<T> {
    if (!this.isConfigured()) {
      throw new Error('Shopify Admin API credentials are not configured. Running in Demo/Mock mode.');
    }

    if (options?.cacheKey) {
      const cached = responseCache.get(options.cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.data as T;
      }
    }

    await this.rateLimiter.throttle();
    syncState.status = 'syncing';

    const endpoint = `https://${this.config.storeDomain}/admin/api/${this.config.apiVersion}/graphql.json`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': this.config.accessToken,
      },
      body: JSON.stringify({ query, variables }),
      cache: 'no-store',
    });

    if (response.status === 429) {
      const retryAfter = Number(response.headers.get('Retry-After') || '2');
      await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000));
      return this.graphql<T>(query, variables, options);
    }

    if (!response.ok) {
      const msg = `Shopify API error: ${response.status} ${response.statusText}`;
      syncState.status = 'error';
      syncState.lastError = msg;
      throw new Error(msg);
    }

    const json = await response.json();
    if (json.errors?.length) {
      const msg = `Shopify GraphQL error: ${json.errors[0].message}`;
      syncState.status = 'error';
      syncState.lastError = msg;
      throw new Error(msg);
    }

    // Respect GraphQL query cost throttle if close to bucket limit
    const throttleStatus = json.extensions?.cost?.throttleStatus;
    if (throttleStatus && throttleStatus.currentlyAvailable < 100) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    syncState.status = 'synced';
    syncState.lastSyncAt = new Date().toISOString();
    syncState.lastError = null;

    if (options?.cacheKey) {
      const ttlMs = (options.cacheTtlSeconds ?? SHOPIFY_CACHE_TTL_SECONDS) * 1000;
      responseCache.set(options.cacheKey, { data: json.data, expiresAt: Date.now() + ttlMs });
    }

    return json.data as T;
  }

  /**
   * Cursor-based pagination helper for large catalogs/orders (up to 250 nodes per page).
   */
  async paginateGraphql<TNode>(
    query: string,
    extractConnection: (data: Record<string, unknown>) => {
      nodes: TNode[];
      pageInfo: PageInfo;
    },
    maxPages = 20
  ): Promise<TNode[]> {
    const allNodes: TNode[] = [];
    let cursor: string | null = null;

    for (let page = 0; page < maxPages; page++) {
      const data = await this.graphql<Record<string, unknown>>(query, {
        first: 250,
        after: cursor,
      });
      const connection = extractConnection(data);
      allNodes.push(...connection.nodes);
      if (!connection.pageInfo.hasNextPage || !connection.pageInfo.endCursor) {
        break;
      }
      cursor = connection.pageInfo.endCursor;
    }

    return allNodes;
  }
}
