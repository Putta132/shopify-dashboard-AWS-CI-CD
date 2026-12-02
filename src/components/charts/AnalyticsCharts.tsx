'use client';

import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { formatINR, formatINRCompact } from '@/lib/utils/currency';
import { CHART_COLORS } from '@/lib/utils/constants';

interface ChartContainerProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}

export function ChartCard({ title, subtitle, children, action }: ChartContainerProps) {
  return (
    <div className="rounded-xl bg-[#111111] border border-[#1f2937]/70 p-5 shadow-lg shadow-black/20">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

const DarkTooltipStyle = {
  backgroundColor: '#161616',
  border: '1px solid #2a2a2a',
  borderRadius: '8px',
  color: '#f9fafb',
  fontSize: '12px',
};

export function RevenueComparisonChart({
  data,
  showComparison = true,
}: {
  data: { label: string; value: number; previousValue?: number }[];
  showComparison?: boolean;
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={CHART_COLORS.primary} stopOpacity={0.35} />
              <stop offset="95%" stopColor={CHART_COLORS.primary} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis dataKey="label" stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis
            stroke="#6b7280"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => formatINRCompact(Number(v))}
          />
          <Tooltip
            contentStyle={DarkTooltipStyle}
            formatter={(value: unknown, name: unknown) => [
              formatINR(Number(value)),
              name === 'value' ? 'Current Period' : 'Previous Period',
            ]}
          />
          {showComparison && (
            <Legend
              formatter={(val) => (val === 'value' ? 'Current Period' : 'Previous Period')}
              wrapperStyle={{ fontSize: '11px', color: '#9ca3af' }}
            />
          )}
          <Area
            type="monotone"
            dataKey="value"
            stroke={CHART_COLORS.primary}
            strokeWidth={2}
            fill="url(#revGrad)"
          />
          {showComparison && (
            <Area
              type="monotone"
              dataKey="previousValue"
              stroke="#6b7280"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              fill="transparent"
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function OrdersBarChart({ data }: { data: { label: string; value: number }[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis dataKey="label" stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip
            contentStyle={DarkTooltipStyle}
            formatter={(value: unknown) => [Number(value), 'Orders']}
          />
          <Bar dataKey="value" fill={CHART_COLORS.primary} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HorizontalBreakdownChart({
  data,
  valueFormatter = (v: number) => formatINR(v),
  barColor = CHART_COLORS.primary,
}: {
  data: { name: string; value: number; count?: number }[];
  valueFormatter?: (v: number) => string;
  barColor?: string;
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data.slice(0, 8)} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} horizontal={false} />
          <XAxis
            type="number"
            stroke="#6b7280"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => formatINRCompact(Number(v))}
          />
          <YAxis
            type="category"
            dataKey="name"
            stroke="#9ca3af"
            fontSize={11}
            width={130}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={DarkTooltipStyle}
            formatter={(value: unknown) => [valueFormatter(Number(value)), 'Revenue']}
          />
          <Bar dataKey="value" fill={barColor} radius={[0, 4, 4, 0]} barSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function OrderStatusDonutChart({
  data,
}: {
  data: { status: string; count: number; color: string }[];
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="status"
            cx="50%"
            cy="50%"
            innerRadius={58}
            outerRadius={88}
            paddingAngle={3}
          >
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.color} stroke="none" />
            ))}
          </Pie>
          <Tooltip
            contentStyle={DarkTooltipStyle}
            formatter={(value: unknown, name: unknown) => [Number(value), String(name)]}
          />
          <Legend wrapperStyle={{ fontSize: '12px', color: '#9ca3af' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CustomerRetentionChart({
  data,
}: {
  data: { label: string; newCustomers: number; returningCustomers: number }[];
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis dataKey="label" stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis stroke="#6b7280" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip contentStyle={DarkTooltipStyle} />
          <Legend wrapperStyle={{ fontSize: '11px', color: '#9ca3af' }} />
          <Bar dataKey="newCustomers" name="New Customers" stackId="a" fill="#3b82f6" radius={[0, 0, 0, 0]} />
          <Bar dataKey="returningCustomers" name="Returning Customers" stackId="a" fill="#10b981" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
