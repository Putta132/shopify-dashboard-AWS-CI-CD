import React from 'react';

type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  success: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
  warning: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
  error: 'bg-red-500/10 text-red-400 border-red-500/25',
  info: 'bg-blue-500/10 text-blue-400 border-blue-500/25',
  neutral: 'bg-gray-500/10 text-gray-400 border-gray-500/25',
};

export function Badge({ children, variant = 'neutral', size = 'sm' }: BadgeProps) {
  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';
  return (
    <span className={`inline-flex items-center font-medium rounded-full border capitalize ${VARIANT_CLASSES[variant]} ${sizeClass}`}>
      {children}
    </span>
  );
}

export function getStatusBadgeVariant(status: string): BadgeVariant {
  switch (status.toLowerCase()) {
    case 'paid':
    case 'fulfilled':
    case 'active':
    case 'in-stock':
      return 'success';
    case 'pending':
    case 'unfulfilled':
    case 'partial':
    case 'partially_paid':
    case 'partially_refunded':
    case 'low-stock':
    case 'draft':
      return 'warning';
    case 'refunded':
    case 'cancelled':
    case 'voided':
    case 'out-of-stock':
      return 'error';
    case 'restocked':
      return 'info';
    default:
      return 'neutral';
  }
}
