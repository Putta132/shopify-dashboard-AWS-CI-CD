'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';
import { useDashboardContext } from '@/components/providers/DashboardContext';

export function DemoBanner() {
  const { isMockData } = useDashboardContext();

  if (!isMockData) {
    return null;
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-1.5 sm:px-4 sm:py-2 text-[11px] sm:text-xs">
      <div className="flex items-center gap-2 text-amber-300 min-w-0">
        <Sparkles className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate sm:whitespace-normal">
          <strong className="font-semibold">Demo Data:</strong>{' '}
          <span className="sm:hidden">Simulated Indian motorcycle store analytics.</span>
          <span className="hidden sm:inline">
            Displaying realistic mock Indian motorcycle catalog &amp; Shopify analytics. Connect your Shopify Admin API token in Settings when ready.
          </span>
        </span>
      </div>
      <span className="hidden sm:inline-block shrink-0 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
        Read-Only Preview
      </span>
    </div>
  );
}
