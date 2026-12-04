'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { getClientCache, setClientCache } from '@/lib/utils/client-cache';

interface StockAlertsCount {
  lowStockCount: number;
  outOfStockCount: number;
}

interface DashboardContextValue {
  dateRange: string;
  setDateRange: (range: string) => void;
  customFrom: string;
  setCustomFrom: (d: string) => void;
  customTo: string;
  setCustomTo: (d: string) => void;
  lowStockThreshold: number;
  setLowStockThreshold: (n: number) => void;
  isMockData: boolean;
  stockAlerts: StockAlertsCount | null;
  setStockAlerts: (counts: StockAlertsCount) => void;
}

const DashboardContext = createContext<DashboardContextValue | undefined>(undefined);

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const [dateRange, setDateRange] = useState<string>('30d');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(5);
  const [isMockData, setIsMockData] = useState<boolean>(false);
  const [stockAlerts, setStockAlerts] = useState<StockAlertsCount | null>(null);

  useEffect(() => {
    let active = true;
    const cachedHealth = getClientCache<{ dataSource?: string }>('health');
    const healthPromise = cachedHealth?.dataSource
      ? Promise.resolve(cachedHealth)
      : fetch('/api/health').then((r) => (r.ok ? r.json() : null));

    healthPromise
      .then((json) => {
        if (json?.dataSource) {
          setClientCache('health', { dataSource: json.dataSource }, 5 * 60 * 1000);
          if (active) {
            setIsMockData(json.dataSource !== 'shopify');
          }
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  return (
    <DashboardContext.Provider
      value={{
        dateRange,
        setDateRange,
        customFrom,
        setCustomFrom,
        customTo,
        setCustomTo,
        lowStockThreshold,
        setLowStockThreshold,
        isMockData,
        stockAlerts,
        setStockAlerts,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboardContext() {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error('useDashboardContext must be used inside DashboardProvider');
  }
  return ctx;
}
