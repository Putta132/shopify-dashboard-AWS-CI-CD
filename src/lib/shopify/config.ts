
/**
 * Central Shopify Admin API Configuration
 * Server-side only.
 */

export const DEFAULT_SHOPIFY_API_VERSION = '2026-10';

export const REQUIRED_SHOPIFY_READ_SCOPES = [
  'read_products',
  'read_orders',
  'read_customers',
  'read_inventory',
  'read_locations',
  'read_reports',
] as const;

export const SHOPIFY_CACHE_TTL_SECONDS = 300;

export interface ShopifyConfig {
  storeDomain: string;
  accessToken: string; // Legacy token fallback
  clientId: string;
  clientSecret: string;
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

export function getShopifyConfig(
  overrides?: Partial<ShopifyConfig>
): ShopifyConfig {
  return {
    storeDomain:
      overrides?.storeDomain ??
      process.env.SHOPIFY_STORE_DOMAIN ??
      '',

    accessToken:
      overrides?.accessToken ??
      process.env.SHOPIFY_ADMIN_ACCESS_TOKEN ??
      '',

    clientId:
      overrides?.clientId ??
      process.env.SHOPIFY_CLIENT_ID ??
      '',

    clientSecret:
      overrides?.clientSecret ??
      process.env.SHOPIFY_CLIENT_SECRET ??
      '',

    apiVersion:
      overrides?.apiVersion ??
      process.env.SHOPIFY_API_VERSION ??
      DEFAULT_SHOPIFY_API_VERSION,
  };
}
