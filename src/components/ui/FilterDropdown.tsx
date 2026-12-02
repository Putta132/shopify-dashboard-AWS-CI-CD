'use client';

import React from 'react';

interface FilterDropdownProps {
  label: string;
  value: string;
  options: readonly string[] | { value: string; label: string }[];
  onChange: (value: string) => void;
  allLabel?: string;
}

export function FilterDropdown({
  label,
  value,
  options,
  onChange,
  allLabel = 'All',
}: FilterDropdownProps) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[11px] font-medium uppercase tracking-wider text-gray-500">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-[#2a2a2a] bg-[#141414] px-3 py-2 text-xs text-gray-200 focus:border-emerald-500/60 focus:outline-none transition-colors"
      >
        <option value="all">{allLabel}</option>
        {options.map((opt) => {
          const val = typeof opt === 'string' ? opt : opt.value;
          const lbl = typeof opt === 'string' ? opt : opt.label;
          return (
            <option key={val} value={val}>
              {lbl}
            </option>
          );
        })}
      </select>
    </div>
  );
}
