'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  TrendingUp,
  Package,
  Warehouse,
  ShoppingCart,
  Users,
  FileBarChart,
  Settings,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import { useDashboardContext } from '@/components/providers/DashboardContext';

export const NAV_ITEMS = [
  { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Sales Analytics', href: '/dashboard/sales', icon: TrendingUp },
  { label: 'Product Analytics', href: '/dashboard/products', icon: Package },
  { label: 'Inventory Management', href: '/dashboard/inventory', icon: Warehouse },
  { label: 'Orders', href: '/dashboard/orders', icon: ShoppingCart },
  { label: 'Customer Analytics', href: '/dashboard/customers', icon: Users },
  { label: 'Reports', href: '/dashboard/reports', icon: FileBarChart },
  { label: 'Settings', href: '/dashboard/settings', icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({ collapsed, onToggleCollapse }: SidebarProps) {
  const pathname = usePathname();
  const { isMockData } = useDashboardContext();

  return (
    <aside
      className={`hidden lg:flex flex-col border-r border-[#1f2937]/70 bg-[#111111] transition-all duration-300 shrink-0 ${
        collapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Branding */}
      <div className="flex h-16 items-center justify-between border-b border-[#1f2937]/70 px-4">
        <Link href="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-black text-sm tracking-tighter">
            RA
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight text-white truncate">RYDERS ARENA</div>
              <div className="text-[10px] uppercase tracking-widest text-emerald-400 font-medium">
                BI Analytics
              </div>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="rounded-lg p-1.5 text-gray-400 hover:bg-[#1a1a1a] hover:text-white transition-colors"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === '/dashboard'
              ? pathname === '/dashboard'
              : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium transition-all ${
                isActive
                  ? 'bg-emerald-500/10 text-emerald-400 border-l-2 border-emerald-500'
                  : 'text-gray-400 hover:bg-[#1a1a1a] hover:text-gray-100'
              } ${collapsed ? 'justify-center px-2' : ''}`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-400' : 'text-gray-400'}`} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Status */}
      <div className="border-t border-[#1f2937]/70 p-3">
        {!collapsed ? (
          <div className="rounded-lg bg-[#161616] border border-[#2a2a2a] p-3">
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${isMockData ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
              <span className={`text-[11px] font-semibold ${isMockData ? 'text-amber-300' : 'text-emerald-300'}`}>
                {isMockData ? 'Demo Mode Active' : 'Live Shopify Connected'}
              </span>
            </div>
            <p className="mt-1 text-[10px] text-gray-500 leading-relaxed">
              {isMockData
                ? 'Simulated Indian motorcycle catalog & Shopify data.'
                : 'Synced via Shopify Admin GraphQL API.'}
            </p>
            <div className="mt-2 flex items-center gap-1 text-[10px] text-emerald-400">
              <ShieldCheck className="w-3 h-3" />
              <span>Read-Only Architecture</span>
            </div>
          </div>
        ) : (
          <div className="flex justify-center" title={isMockData ? 'Demo Mode Active' : 'Live Shopify Connected'}>
            <span className={`h-2.5 w-2.5 rounded-full ${isMockData ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
          </div>
        )}
      </div>
    </aside>
  );
}
