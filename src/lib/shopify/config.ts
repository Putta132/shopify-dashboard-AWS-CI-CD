/**
 * Central Shopify Admin API Configuration (Server-Side Only)
 *
 * Shopify releases stable Admin API versions quarterly (January, April, July, October)
 * and supports each stable version for 12 months.
 * Update DEFAULT_SHOPIFY_API_VERSION here to change it centrally across the entire app.
 */
export const DEFAULT_SHOPIFY_API_VERSION = '2026-10';

export const REQUIRED_SHOPIFY_READ_SCOPES = [
  'read_products',
  'read_orders',
  'read_customers',
  'read_inventory',
  'read_locations',
] as const;

export const SHOPIFY_CACHE_TTL_SECONDS = 300; // 5 minutes server-side cache

export interface ShopifyConfig {
  storeDomain: string;
  accessToken: string;
  apiVersion: string;
}

export interface SyncStatus {
  mode: 'mock' | 'shopify';
  status: 'demo' | 'idle' | 'syncing' | 'synced' | 'error';
  apiVersion: string;
  lastSyncAt: string | null;
  lastError: string | null;
  cacheTtlSeconds: number;
}

export function getShopifyConfig(overrides?: Partial<ShopifyConfig>): ShopifyConfig {
  return {
    storeDomain: overrides?.storeDomain || process.env.SHOPIFY_STORE_DOMAIN || '',
    accessToken: overrides?.accessToken || process.env.SHOPIFY_ADMIN_ACCESS_TOKEN || '',
    apiVersion: overrides?.apiVersion || process.env.SHOPIFY_API_VERSION || DEFAULT_SHOPIFY_API_VERSION,
  };
}
