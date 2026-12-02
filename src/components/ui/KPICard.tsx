'use client';

import React, { useState } from 'react';
import { ArrowUpRight, ArrowDownRight, Minus, Info } from 'lucide-react';

interface KPICardProps {
  title: string;
  value: string | number;
  previousValue?: string | number;
  change?: number | null;
  changeType?: 'increase' | 'decrease' | 'neutral';
  tooltip: string;
  icon: React.ReactNode;
  invertTrendColor?: boolean; // e.g., for Low Stock / Out of Stock where decrease is good
}

export function KPICard({
  title,
  value,
  previousValue,
  change,
  changeType = 'neutral',
  tooltip,
  icon,
  invertTrendColor = false,
}: KPICardProps) {
  const [showTip, setShowTip] = useState(false);

  const isPositive = changeType === 'increase';
  const isNegative = changeType === 'decrease';

  let badgeColor = 'text-gray-400 bg-gray-500/10 border-gray-500/20';
  if (isPositive) {
    badgeColor = invertTrendColor
      ? 'text-red-400 bg-red-500/10 border-red-500/20'
      : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
  } else if (isNegative) {
    badgeColor = invertTrendColor
      ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
      : 'text-red-400 bg-red-500/10 border-red-500/20';
  }

  return (
    <div className="group relative rounded-xl bg-[#111111] border border-[#1f2937]/70 p-3.5 sm:p-5 transition-all duration-200 hover:border-emerald-500/40 hover:bg-[#141414] shadow-lg shadow-black/20">
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[11px] sm:text-xs font-medium uppercase tracking-wider text-gray-400 leading-tight">
            {title}
          </span>
          <div className="relative shrink-0">
            <button
              type="button"
              onMouseEnter={() => setShowTip(true)}
              onMouseLeave={() => setShowTip(false)}
              onClick={() => setShowTip(!showTip)}
              aria-label={`Info about ${title}`}
              className="text-gray-500 hover:text-emerald-400 transition-colors p-0.5"
            >
              <Info className="w-3.5 h-3.5" />
            </button>
            {showTip && (
              <div className="absolute left-1/2 -translate-x-1/2 sm:left-0 sm:translate-x-0 bottom-full mb-2 z-50 w-52 sm:w-60 rounded-lg bg-[#1a1a1a] border border-[#2a2a2a] p-2.5 text-[11px] sm:text-xs text-gray-200 shadow-xl">
                {tooltip}
              </div>
            )}
          </div>
        </div>
        <div className="flex h-7 w-7 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          {icon}
        </div>
      </div>

      <div className="mt-2 sm:mt-3 flex flex-wrap items-baseline justify-between gap-1.5">
        <p className="text-lg sm:text-2xl font-bold tracking-tight text-white">{value}</p>
        {change !== undefined && change !== null && (
          <span className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-xs font-medium ${badgeColor}`}>
            {isPositive && <ArrowUpRight className="w-3 h-3" />}
            {isNegative && <ArrowDownRight className="w-3 h-3" />}
            {changeType === 'neutral' && <Minus className="w-3 h-3" />}
            {Math.abs(change).toFixed(1)}%
          </span>
        )}
      </div>

      {previousValue !== undefined && (
        <p className="mt-1 sm:mt-1.5 text-[11px] sm:text-xs text-gray-500 truncate">
          Prev: <span className="text-gray-400 font-medium">{previousValue}</span>
        </p>
      )}
    </div>
  );
}
