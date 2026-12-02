'use client';

import React from 'react';
import { Calendar } from 'lucide-react';
import { DATE_RANGES } from '@/lib/utils/constants';
import { toLocalDateKey } from '@/lib/utils/dates';
import { useDashboardContext } from '@/components/providers/DashboardContext';

export function DateRangePicker() {
  const { dateRange, setDateRange, customFrom, setCustomFrom, customTo, setCustomTo } = useDashboardContext();

  const handleRangeChange = (val: string) => {
    setDateRange(val);
    if (val === 'custom' && (!customFrom || !customTo)) {
      const end = new Date();
      const start = new Date();
      start.setDate(start.getDate() - 30);
      setCustomFrom(toLocalDateKey(start));
      setCustomTo(toLocalDateKey(end));
    }
  };

  return (
    <div className="relative flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-2 rounded-lg border border-[#2a2a2a] bg-[#161616] px-2.5 sm:px-3 py-1.5">
        <Calendar className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <select
          aria-label="Select date range"
          value={dateRange}
          onChange={(e) => handleRangeChange(e.target.value)}
          className="bg-transparent text-xs font-medium text-gray-200 focus:outline-none cursor-pointer"
        >
          {DATE_RANGES.map((r) => (
            <option key={r.value} value={r.value} className="bg-[#161616] text-white">
              {r.label}
            </option>
          ))}
          <option value="custom" className="bg-[#161616] text-white">
            Custom Range
          </option>
        </select>
      </div>

      {dateRange === 'custom' && (
        <div className="flex items-center gap-1.5 rounded-lg border border-[#2a2a2a] bg-[#161616] px-2 py-1">
          <input
            type="date"
            aria-label="Custom start date"
            value={customFrom}
            onChange={(e) => setCustomFrom(e.target.value)}
            className="bg-transparent text-[11px] sm:text-xs text-gray-200 focus:outline-none w-28 sm:w-auto"
          />
          <span className="text-gray-500 text-xs">–</span>
          <input
            type="date"
            aria-label="Custom end date"
            value={customTo}
            onChange={(e) => setCustomTo(e.target.value)}
            className="bg-transparent text-[11px] sm:text-xs text-gray-200 focus:outline-none w-28 sm:w-auto"
          />
        </div>
      )}
    </div>
  );
}
