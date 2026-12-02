import React from 'react';

export function KPISkeletonGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-5 animate-pulse">
          <div className="flex justify-between items-center">
            <div className="h-3 w-24 bg-[#1f2937] rounded" />
            <div className="h-9 w-9 bg-[#1f2937] rounded-lg" />
          </div>
          <div className="mt-4 h-7 w-32 bg-[#1f2937] rounded" />
          <div className="mt-2 h-3 w-20 bg-[#1f2937] rounded" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton({ height = 'h-72' }: { height?: string }) {
  return (
    <div className={`rounded-xl bg-[#111111] border border-[#1f2937]/70 p-5 animate-pulse ${height}`}>
      <div className="h-4 w-40 bg-[#1f2937] rounded mb-4" />
      <div className="h-full w-full bg-[#1a1a1a] rounded-lg" />
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-5 animate-pulse space-y-3">
      <div className="h-4 w-48 bg-[#1f2937] rounded mb-4" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 w-full bg-[#1a1a1a] rounded-lg" />
      ))}
    </div>
  );
}
