import { describe, expect, it } from 'vitest';
import { GET as getHealth } from '@/app/api/health/route';
import {
  DEFAULT_SHOPIFY_API_VERSION,
  getShopifyConfig,
  REQUIRED_SHOPIFY_READ_SCOPES,
} from '@/lib/shopify/config';
import {
  formatINR,
  formatINRCompact,
  formatNumberIN,
  parseINR,
} from '@/lib/utils/currency';

describe('Currency utilities', () => {
  it('formats INR amounts with Indian grouping', () => {
    expect(formatINR(125000)).toContain('1,25,000');
    expect(formatNumberIN(1000000)).toBe('10,00,000');
  });

  it('formats compact INR values for Cr, L, and K', () => {
    expect(formatINRCompact(25000000)).toBe('₹2.50 Cr');
    expect(formatINRCompact(450000)).toBe('₹4.50 L');
    expect(formatINRCompact(12500)).toBe('₹12.5K');
    expect(formatINRCompact(-150000)).toBe('-₹1.50 L');
  });

  it('parses formatted INR strings back to numbers', () => {
    expect(parseINR('₹1,25,000')).toBe(125000);
  });
});

describe('Shopify configuration', () => {
  it('uses default API version and required read scopes', () => {
    const config = getShopifyConfig({
      storeDomain: 'rydersarena.myshopify.com',
      clientId: 'test-client-id',
      clientSecret: 'test-secret',
    });

    expect(config.storeDomain).toBe('rydersarena.myshopify.com');
    expect(config.apiVersion).toBe(DEFAULT_SHOPIFY_API_VERSION);
    expect(REQUIRED_SHOPIFY_READ_SCOPES).toContain('read_orders');
    expect(REQUIRED_SHOPIFY_READ_SCOPES).toContain('read_inventory');
  });
});

describe('Health API route', () => {
  it('returns 200 ok payload for CI/CD smoke checks', async () => {
    const response = await getHealth();
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.status).toBe('ok');
    expect(body.service).toBe('ryders-arena-bi-dashboard');
    expect(typeof body.timestamp).toBe('string');
  });
});
