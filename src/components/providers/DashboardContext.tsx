'use client';

import React, { createContext, useContext, useState } from 'react';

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
}

const DashboardContext = createContext<DashboardContextValue | undefined>(undefined);

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const [dateRange, setDateRange] = useState<string>('30d');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(5);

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
        isMockData: true,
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
