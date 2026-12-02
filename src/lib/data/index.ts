import { DataProvider } from './provider';
import { mockProvider } from './mock-provider';

/**
 * Factory that returns the active DataProvider.
 * Uses MockDataProvider by default until SHOPIFY_STORE_DOMAIN and
 * SHOPIFY_ADMIN_ACCESS_TOKEN are configured and DATA_SOURCE=shopify is set.
 */
export function getDataProvider(): DataProvider {
  const dataSource = process.env.DATA_SOURCE || 'mock';
  if (dataSource === 'shopify' && process.env.SHOPIFY_STORE_DOMAIN && process.env.SHOPIFY_ADMIN_ACCESS_TOKEN) {
    // Future: return shopifyProvider once store authorization is granted
    return mockProvider;
  }
  return mockProvider;
}
