import { DataProvider } from './provider';
import { mockProvider } from './mock-provider';
import { shopifyProvider } from './shopify-provider';

/**
 * Factory that returns the active DataProvider.
 * Uses MockDataProvider when DATA_SOURCE=mock (default).
 * Uses ShopifyDataProvider when DATA_SOURCE=shopify (never silently falls back to mock).
 */
export function getDataProvider(): DataProvider {
  const dataSource = process.env.DATA_SOURCE || 'mock';
  if (dataSource === 'shopify') {
    return shopifyProvider;
  }
  return mockProvider;
}
