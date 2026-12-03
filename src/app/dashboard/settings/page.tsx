'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, Store, KeyRound, Database, CheckCircle2, AlertCircle, RefreshCw, Lock } from 'lucide-react';
import { useDashboardContext } from '@/components/providers/DashboardContext';
import { STORE_LOCATION, STORE_URL } from '@/lib/utils/constants';
import { DEFAULT_SHOPIFY_API_VERSION } from '@/lib/shopify/config';
import { formatDateTime } from '@/lib/utils/dates';

interface HealthStatus {
  status: string;
  dataSource: string;
  authEnabled: boolean;
  shopifyConfigured: boolean;
  sync?: {
    mode: string;
    status: string;
    apiVersion: string;
    lastSyncAt: string | null;
    lastError: string | null;
    cacheTtlSeconds: number;
  };
  timestamp: string;
}

export default function SettingsPage() {
  const { lowStockThreshold, setLowStockThreshold } = useDashboardContext();
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => null);
  }, []);

  const handleSaveThreshold = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2500);
  };

  const apiVersion = health?.sync?.apiVersion || DEFAULT_SHOPIFY_API_VERSION;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-white">Dashboard &amp; Shopify Integration Settings</h2>
        <p className="text-xs text-gray-400 mt-0.5">
          Manage store configuration, alert thresholds, sync architecture, and inspect server-side Shopify API readiness.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Store & Connection Status */}
        <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Store className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">Store &amp; API Status</h3>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between rounded-lg bg-[#161616] p-3 border border-[#222]">
              <span className="text-gray-400">Store Name</span>
              <span className="font-medium text-white">Ryders Arena</span>
            </div>
            <div className="flex justify-between rounded-lg bg-[#161616] p-3 border border-[#222]">
              <span className="text-gray-400">Official Storefront</span>
              <a href={STORE_URL} target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline">
                rydersarena.in
              </a>
            </div>
            <div className="flex justify-between rounded-lg bg-[#161616] p-3 border border-[#222]">
              <span className="text-gray-400">Flagship Location</span>
              <span className="text-gray-200">{STORE_LOCATION}</span>
            </div>
            <div className="flex justify-between rounded-lg bg-[#161616] p-3 border border-[#222]">
              <span className="text-gray-400">Active Data Source</span>
              <span className="font-semibold text-amber-400 uppercase">{health?.dataSource || 'mock'}</span>
            </div>
            <div className="flex justify-between items-center rounded-lg bg-[#161616] p-3 border border-[#222]">
              <span className="text-gray-400">Shopify Admin API Token</span>
              {health?.shopifyConfigured ? (
                <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Connected (Server Env)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                  <AlertCircle className="w-3.5 h-3.5" /> Not Connected (Demo Mode)
                </span>
              )}
            </div>
            <div className="flex justify-between items-center rounded-lg bg-[#161616] p-3 border border-[#222]">
              <span className="text-gray-400">Dashboard Authentication</span>
              {health?.authEnabled ? (
                <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                  <Lock className="w-3.5 h-3.5" /> Protected (HMAC Session)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                  <AlertCircle className="w-3.5 h-3.5" /> Public Demo Mode (Enable Auth for Live Data)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Low Stock Threshold Configuration */}
        <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">Inventory Alert Thresholds</h3>
          </div>

          <form onSubmit={handleSaveThreshold} className="space-y-4 text-xs">
            <div>
              <label className="block text-gray-400 mb-1.5">
                Default Low-Stock Threshold (Units per Variant)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(Math.max(1, Number(e.target.value) || 5))}
                className="w-full rounded-lg border border-[#2a2a2a] bg-[#161616] px-3 py-2 text-white focus:border-emerald-500/60 focus:outline-none"
              />
              <p className="mt-1.5 text-[11px] text-gray-500">
                Variants at or below this quantity will trigger low-stock alerts across Overview, Header notifications, and Inventory Management.
              </p>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-black hover:bg-emerald-400 transition-colors"
            >
              Save Threshold
            </button>
            {savedMsg && <span className="ml-3 text-emerald-400">Saved!</span>}
          </form>

          {/* Sync Architecture Status */}
          <div className="pt-4 border-t border-[#1f2937] space-y-2.5 text-xs">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-emerald-400" />
              <h4 className="font-semibold text-white">Data Sync &amp; Cache Status</h4>
            </div>
            <div className="flex justify-between rounded-lg bg-[#161616] p-2.5 border border-[#222]">
              <span className="text-gray-400">Configured API Version</span>
              <span className="font-mono text-emerald-400">{apiVersion}</span>
            </div>
            <div className="flex justify-between rounded-lg bg-[#161616] p-2.5 border border-[#222]">
              <span className="text-gray-400">Sync Status</span>
              <span className="uppercase font-medium text-gray-200">{health?.sync?.status || 'demo'}</span>
            </div>
            <div className="flex justify-between rounded-lg bg-[#161616] p-2.5 border border-[#222]">
              <span className="text-gray-400">Last Synchronization</span>
              <span className="text-gray-300">
                {health?.sync?.lastSyncAt ? formatDateTime(health.sync.lastSyncAt) : 'Not synced yet (Mock Mode)'}
              </span>
            </div>
            <div className="flex justify-between rounded-lg bg-[#161616] p-2.5 border border-[#222]">
              <span className="text-gray-400">Server Cache TTL</span>
              <span className="text-gray-300">{health?.sync?.cacheTtlSeconds ?? 300}s</span>
            </div>
            {health?.sync?.lastError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-red-300">
                Last Sync Error: {health.sync.lastError}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Shopify Integration & Security Architecture Guide */}
      <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">Connecting Production Shopify Store (Post-Authorization)</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-gray-300">
          <div className="rounded-lg bg-[#161616] border border-[#222] p-4 space-y-2">
            <p className="font-semibold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Required Read-Only API Scopes
            </p>
            <ul className="list-disc list-inside space-y-1 text-gray-400">
              <li><code className="text-emerald-400">read_products</code> — Catalog, variants, brands, tags</li>
              <li><code className="text-emerald-400">read_orders</code> — Orders, line items, discounts, refunds</li>
              <li><code className="text-emerald-400">read_inventory</code> — Multi-location stock quantities</li>
              <li><code className="text-emerald-400">read_customers</code> — Anonymized cohort analytics</li>
              <li><code className="text-emerald-400">read_locations</code> — Store &amp; warehouse locations</li>
            </ul>
          </div>
          <div className="rounded-lg bg-[#161616] border border-[#222] p-4 space-y-2">
            <p className="font-semibold text-white">Server-Side Environment Variables</p>
            <p className="text-gray-400">
              Never expose tokens in frontend code or commit <code className="text-amber-300">.env.local</code> to GitHub. Enable authentication before connecting live business data:
            </p>
            <pre className="rounded bg-[#0a0a0a] p-2.5 text-[11px] text-emerald-300 overflow-x-auto">
{`DATA_SOURCE=shopify
DASHBOARD_AUTH_ENABLED=true
SHOPIFY_STORE_DOMAIN=ryders-arena.myshopify.com
SHOPIFY_CLIENT_ID=your_client_id
SHOPIFY_CLIENT_SECRET=shpss_***
SHOPIFY_API_VERSION=${DEFAULT_SHOPIFY_API_VERSION}`}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
