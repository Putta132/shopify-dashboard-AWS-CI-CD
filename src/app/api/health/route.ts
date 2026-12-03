import { NextResponse } from 'next/server';
import { getSyncStatus, ShopifyAdminClient } from '@/lib/shopify/client';

export async function GET() {
  const sync = getSyncStatus();
  const client = new ShopifyAdminClient();

  return NextResponse.json({
    status: 'ok',
    service: 'ryders-arena-bi-dashboard',
    dataSource: process.env.DATA_SOURCE || 'mock',
    authEnabled: process.env.DASHBOARD_AUTH_ENABLED === 'true',
    shopifyConfigured: client.isConfigured(),
    sync,
    timestamp: new Date().toISOString(),
  });
}
