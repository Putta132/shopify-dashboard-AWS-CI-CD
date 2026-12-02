import { NextResponse } from 'next/server';
import { getSyncStatus } from '@/lib/shopify/client';

export async function GET() {
  const sync = getSyncStatus();

  return NextResponse.json({
    status: 'ok',
    service: 'ryders-arena-bi-dashboard',
    dataSource: process.env.DATA_SOURCE || 'mock',
    authEnabled: process.env.DASHBOARD_AUTH_ENABLED === 'true',
    shopifyConfigured: Boolean(process.env.SHOPIFY_STORE_DOMAIN && process.env.SHOPIFY_ADMIN_ACCESS_TOKEN),
    sync,
    timestamp: new Date().toISOString(),
  });
}
