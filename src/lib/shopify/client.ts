
/**
 * Shopify Admin GraphQL API Client
 * SERVER-SIDE ONLY.
 *
 * Never import this file into a Client Component.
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
      await new Promise((resolve) =>
        setTimeout(resolve, this.minIntervalMs - elapsed)
      );
    }

    this.lastRequestTime = Date.now();
  }
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface GraphqlResponse<T> {
  data?: T;
  errors?: Array<{ message?: string }>;
  extensions?: {
    cost?: {
      requestedQueryCost?: number;
      actualQueryCost?: number;
      throttleStatus?: {
        maximumAvailable?: number;
        currentlyAvailable?: number;
        restoreRate?: number;
      };
    };
  };
}

const tokenCache = new Map<
  string,
  { accessToken: string; expiresAt: number }
>();

const pendingTokenRequests = new Map<string, Promise<string>>();

const responseCache = new Map<string, CacheEntry<unknown>>();
const pendingGraphqlRequests = new Map<string, Promise<unknown>>();
// GraphQL uses a 1000-pt leaky bucket (50 pts/sec restore); 80ms spacing avoids artificial 500ms REST stalls
const sharedRateLimiter = new ShopifyRateLimiter(12);

const syncState: {
  lastSyncAt: string | null;
  lastError: string | null;
  status: SyncStatus['status'];
} = {
  lastSyncAt: null,
  lastError: null,
  status: (process.env.DATA_SOURCE || 'mock') === 'shopify'
    ? 'idle'
    : 'demo',
};

/**
 * Gets an access token using Shopify Client Credentials.
 * Automatically caches and renews tokens before expiry.
 */
async function getAdminAccessToken(
  config: ShopifyConfig
): Promise<string> {
  // Prefer Client Credentials over the legacy static token.
  if (!config.clientId || !config.clientSecret) {
    if (config.accessToken) {
      return config.accessToken;
    }

    throw new Error('Shopify authentication credentials are missing');
  }

  const cacheKey = `${config.storeDomain}:${config.clientId}`;

  const cached = tokenCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.accessToken;
  }

  const pending = pendingTokenRequests.get(cacheKey);

  if (pending) {
    return pending;
  }

  const request = (async (): Promise<string> => {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: config.clientId,
      client_secret: config.clientSecret,
    });

    const response = await fetch(
      `https://${config.storeDomain}/admin/oauth/access_token`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      }
    );

    const result = (await response.json()) as TokenResponse;

    if (!response.ok || !result.access_token) {
      throw new Error(
        result.error_description ||
        result.error ||
        `Shopify token request failed: HTTP ${response.status}`
      );
    }

    const expiresIn = result.expires_in ?? 86399;

    // Renew 2 minutes before Shopify's token expiry.
    const expiresAt =
      Date.now() + Math.max(1, expiresIn - 120) * 1000;

    tokenCache.set(cacheKey, {
      accessToken: result.access_token,
      expiresAt,
    });

    return result.access_token;
  })();

  pendingTokenRequests.set(cacheKey, request);

  try {
    return await request;
  } finally {
    if (pendingTokenRequests.get(cacheKey) === request) {
      pendingTokenRequests.delete(cacheKey);
    }
  }
}

function invalidateToken(config: ShopifyConfig): void {
  tokenCache.delete(`${config.storeDomain}:${config.clientId}`);
}

export function getSyncStatus(): SyncStatus {
  const config = getShopifyConfig();
  const mode =
    (process.env.DATA_SOURCE || 'mock') === 'shopify'
      ? 'shopify'
      : 'mock';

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
    this.rateLimiter = sharedRateLimiter;
  }

  isConfigured(): boolean {
    return Boolean(
      this.config.storeDomain &&
      (
        (this.config.clientId && this.config.clientSecret) ||
        this.config.accessToken
      )
    );
  }

  getApiVersion(): string {
    return this.config.apiVersion;
  }

  async graphql<T>(
    query: string,
    variables?: Record<string, unknown>,
    options?: {
      cacheKey?: string;
      cacheTtlSeconds?: number;
    }
  ): Promise<T> {
    if (!this.isConfigured()) {
      throw new Error(
        'Shopify credentials are missing. Running in Mock mode.'
      );
    }

    const cacheKey = options?.cacheKey
      ? `${this.config.storeDomain}:${options.cacheKey}`
      : undefined;

    if (cacheKey) {
      const cached = responseCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.data as T;
      }
      const inFlight = pendingGraphqlRequests.get(cacheKey);
      if (inFlight) {
        return inFlight as Promise<T>;
      }
    }

    const endpoint =
      `https://${this.config.storeDomain}` +
      `/admin/api/${this.config.apiVersion}/graphql.json`;

    const executeRequest = async (): Promise<T> => {
      let result: GraphqlResponse<T> | null = null;

      try {
        // Allow up to 5 attempts for HTTP 429, GraphQL "Throttled", or an expired token.
        for (let attempt = 0; attempt < 5; attempt++) {
          await this.rateLimiter.throttle();

          const accessToken = await getAdminAccessToken(this.config);

          const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Shopify-Access-Token': accessToken,
            },
            body: JSON.stringify({ query, variables }),
            cache: 'no-store',
            signal: AbortSignal.timeout(30000),
          });

          if (
            response.status === 401 &&
            attempt === 0 &&
            this.config.clientId &&
            this.config.clientSecret
          ) {
            invalidateToken(this.config);
            continue;
          }

          if (response.status === 429 && attempt < 4) {
            const retryAfter = Math.min(
              10,
              Math.max(
                1,
                Number(response.headers.get('Retry-After') || '2')
              )
            );

            await new Promise((resolve) =>
              setTimeout(resolve, retryAfter * 1000)
            );

            continue;
          }

          if (!response.ok) {
            throw new Error(
              `Shopify API request failed: HTTP ${response.status}`
            );
          }

          const parsed = (await response.json()) as GraphqlResponse<T>;

          // Shopify returns HTTP 200 with errors: [{ message: "Throttled" }] when GraphQL bucket is exhausted
          const isThrottled = parsed.errors?.some((err) =>
            (err.message || '').toLowerCase().includes('throttled')
          );

          if (isThrottled && attempt < 4) {
            const backoffMs = Math.min(6000, 1500 * (attempt + 1));
            await new Promise((resolve) => setTimeout(resolve, backoffMs));
            continue;
          }

          result = parsed;
          break;
        }

        if (!result) {
          throw new Error('Shopify API request failed after retries');
        }

        if (result.errors?.length) {
          throw new Error(
            result.errors
              .map((error) => error.message || 'Unknown GraphQL error')
              .join('; ')
          );
        }

        if (result.data === undefined) {
          throw new Error('Shopify returned no GraphQL data');
        }

        const available =
          result.extensions?.cost?.throttleStatus?.currentlyAvailable;
        const restoreRate =
          result.extensions?.cost?.throttleStatus?.restoreRate || 50;
        const actualCost = result.extensions?.cost?.actualQueryCost;
        const requestedCost = result.extensions?.cost?.requestedQueryCost;

        if (options?.cacheKey) {
          console.info(
            `[Shopify GraphQL] key=${options.cacheKey} cost=${actualCost ?? '?'}/${requestedCost ?? '?'} avail=${available ?? '?'}`
          );
        }

        if (available !== undefined && available < 250) {
          const needed = 300 - available;
          const waitMs = Math.min(2500, Math.max(300, Math.ceil((needed / restoreRate) * 1000)));
          await new Promise((resolve) => setTimeout(resolve, waitMs));
        }

        syncState.status = 'synced';
        syncState.lastSyncAt = new Date().toISOString();
        syncState.lastError = null;

        if (cacheKey) {
          const ttlMs =
            (options?.cacheTtlSeconds ??
              SHOPIFY_CACHE_TTL_SECONDS) * 1000;

          responseCache.set(cacheKey, {
            data: result.data,
            expiresAt: Date.now() + ttlMs,
          });
        }

        return result.data;
      } catch (error) {
        syncState.status = 'error';
        syncState.lastError =
          error instanceof Error ? error.message : 'Unknown Shopify error';

        throw error;
      }
    };

    if (cacheKey) {
      const promise = executeRequest().finally(() => {
        if (pendingGraphqlRequests.get(cacheKey) === promise) {
          pendingGraphqlRequests.delete(cacheKey);
        }
      });
      pendingGraphqlRequests.set(cacheKey, promise);
      return promise;
    }

    return executeRequest();
  }

  /**
   * Cursor-based pagination.
   * Shopify GraphQL connections support up to 250 nodes per page.
   */
  async paginateGraphql<TNode>(
    query: string,
    extractConnection: (data: Record<string, unknown>) => {
      nodes: TNode[];
      pageInfo: PageInfo;
    },
    maxPages = 20,
    variables?: Record<string, unknown>,
    options?: {
      cacheKeyPrefix?: string;
      cacheTtlSeconds?: number;
      pageSize?: number;
    }
  ): Promise<TNode[]> {
    const allNodes: TNode[] = [];
    let cursor: string | null = null;
    const first = options?.pageSize ?? 100;

    for (let page = 0; page < maxPages; page++) {
      const data = await this.graphql<Record<string, unknown>>(
        query,
        {
          ...variables,
          first,
          after: cursor,
        },
        options?.cacheKeyPrefix
          ? {
              cacheKey: `${options.cacheKeyPrefix}:p${page}:${cursor || 'start'}`,
              cacheTtlSeconds: options.cacheTtlSeconds,
            }
          : undefined
      );

      const connection = extractConnection(data);

      allNodes.push(...connection.nodes);

      if (
        !connection.pageInfo.hasNextPage ||
        !connection.pageInfo.endCursor
      ) {
        break;
      }

      cursor = connection.pageInfo.endCursor;
    }

    return allNodes;
  }
}
