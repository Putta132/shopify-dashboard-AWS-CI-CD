'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, Bell, ExternalLink, Store, AlertTriangle, PackageX, Check, LogOut } from 'lucide-react';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { useDashboardContext } from '@/components/providers/DashboardContext';
import { clearClientCache } from '@/lib/utils/client-cache';
import { NAV_ITEMS } from './Sidebar';
import { STORE_LOCATION, STORE_URL } from '@/lib/utils/constants';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { lowStockThreshold, isMockData, stockAlerts, setStockAlerts } = useDashboardContext();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showStoreMenu, setShowStoreMenu] = useState(false);
  const [alertsDismissed, setAlertsDismissed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const headerRef = useRef<HTMLDivElement>(null);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Proceed to login even if request fails
    } finally {
      clearClientCache();
      router.replace('/login');
    }
  };

  const activeNav = NAV_ITEMS.find((item) =>
    item.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(item.href)
  );
  const pageTitle = activeNav?.label || 'Dashboard';

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
        setShowStoreMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToggleNotifications = () => {
    const nextOpen = !showNotifications;
    setShowNotifications(nextOpen);
    setShowStoreMenu(false);
    // Lazy-load stock alerts only when bell is opened and counts aren't populated yet
    if (nextOpen && !stockAlerts) {
      fetch(`/api/inventory?threshold=${lowStockThreshold}&page=1&pageSize=1`)
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (json?.overview) {
            setStockAlerts({
              lowStockCount: json.overview.lowStockCount || 0,
              outOfStockCount: json.overview.outOfStockCount || 0,
            });
          }
        })
        .catch(() => null);
    }
  };

  const lowStockCount = stockAlerts?.lowStockCount ?? 0;
  const outOfStockCount = stockAlerts?.outOfStockCount ?? 0;
  const alertItemsCount = (lowStockCount > 0 ? 1 : 0) + (outOfStockCount > 0 ? 1 : 0);
  const badgeCount = alertsDismissed ? 0 : alertItemsCount;

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-[#1f2937]/70 bg-[#111111]/95 backdrop-blur px-4 py-2 lg:px-6"
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden rounded-lg p-2 text-gray-400 hover:bg-[#1a1a1a] hover:text-white"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-base sm:text-lg font-semibold text-white tracking-tight">{pageTitle}</h1>
          <p className="hidden sm:block text-[11px] text-gray-500">
            Ryders Arena • Shopify Analytics
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
        <DateRangePicker />

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={handleToggleNotifications}
            aria-label="Notifications"
            className="relative rounded-lg border border-[#2a2a2a] bg-[#161616] p-2 text-gray-400 hover:text-white hover:border-[#3a3a3a] transition-colors"
          >
            <Bell className="w-4 h-4" />
            {badgeCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-black">
                {badgeCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl border border-[#2a2a2a] bg-[#141414] p-3 shadow-2xl z-50">
              <div className="flex items-center justify-between pb-2 border-b border-[#222]">
                <span className="text-xs font-semibold text-white">Store Alerts</span>
                {badgeCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => setAlertsDismissed(true)}
                    className="inline-flex items-center gap-1 text-[10px] text-emerald-400 hover:underline"
                  >
                    <Check className="w-3 h-3" /> Mark read
                  </button>
                ) : (
                  <span className="text-[10px] text-gray-500">All caught up</span>
                )}
              </div>
              <div className="mt-2 space-y-2 text-xs">
                {lowStockCount > 0 && (
                  <Link
                    href="/dashboard/inventory"
                    onClick={() => setShowNotifications(false)}
                    className="flex items-start gap-2.5 rounded-lg p-2 hover:bg-[#1c1c1c] transition-colors"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-gray-200 font-medium">{lowStockCount} Low-Stock Variants</p>
                      <p className="text-gray-500 text-[11px]">At or below {lowStockThreshold} units threshold.</p>
                    </div>
                  </Link>
                )}
                {outOfStockCount > 0 && (
                  <Link
                    href="/dashboard/inventory"
                    onClick={() => setShowNotifications(false)}
                    className="flex items-start gap-2.5 rounded-lg p-2 hover:bg-[#1c1c1c] transition-colors"
                  >
                    <PackageX className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-gray-200 font-medium">{outOfStockCount} Out-of-Stock SKUs</p>
                      <p className="text-gray-500 text-[11px]">Review velocity-based reorder suggestions.</p>
                    </div>
                  </Link>
                )}
                {alertItemsCount === 0 && (
                  <p className="text-[11px] text-gray-500 py-2 text-center">No active inventory alerts.</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Store Info */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowStoreMenu(!showStoreMenu);
              setShowNotifications(false);
            }}
            className="flex items-center gap-2 rounded-lg border border-[#2a2a2a] bg-[#161616] px-2.5 py-1.5 text-xs hover:border-[#3a3a3a] transition-colors"
          >
            <Store className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden md:inline font-medium text-gray-200">rydersarena.in</span>
          </button>

          {showStoreMenu && (
            <div className="absolute right-0 mt-2 w-64 rounded-xl border border-[#2a2a2a] bg-[#141414] p-3 shadow-2xl z-50 text-xs">
              <p className="font-semibold text-white">Ryders Arena</p>
              <p className="text-[11px] text-gray-400 mt-0.5">{STORE_LOCATION}</p>
              <div className="mt-2 pt-2 border-t border-[#222] space-y-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-gray-500">Currency</span>
                  <span className="text-gray-200 font-medium">INR (₹)</span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-gray-500">Platform</span>
                  <span className="text-gray-200 font-medium">Shopify</span>
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-gray-500">API Mode</span>
                  <span className={!isMockData ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
                    {!isMockData ? 'Live Shopify' : 'Demo / Mock'}
                  </span>
                </div>
              </div>
              <a
                href={STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 py-1.5 text-[11px] font-medium text-emerald-400 hover:bg-emerald-500/20 transition-colors"
              >
                Visit Live Storefront
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>

        {/* Logout */}
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          aria-label="Log out"
          title="Log out"
          className="flex items-center gap-1.5 rounded-lg border border-[#2a2a2a] bg-[#161616] px-2.5 py-1.5 text-xs font-medium text-gray-300 hover:border-red-500/40 hover:text-red-300 hover:bg-red-500/10 disabled:opacity-50 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{loggingOut ? 'Logging out...' : 'Log out'}</span>
        </button>
      </div>
    </header>
  );
}
