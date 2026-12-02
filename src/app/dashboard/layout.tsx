'use client';

import React, { useState } from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { MobileNav } from '@/components/layout/MobileNav';
import { DashboardProvider } from '@/components/providers/DashboardContext';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <DashboardProvider>
      <div className="flex min-h-screen bg-[#0a0a0a] text-gray-100">
        <Sidebar
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((prev) => !prev)}
        />
        <MobileNav open={mobileOpen} onClose={() => setMobileOpen(false)} />

        <div className="flex flex-1 flex-col min-w-0">
          <Header onOpenMobileMenu={() => setMobileOpen(true)} />
          <main className="flex-1 p-3 sm:p-4 lg:p-6 overflow-x-hidden">
            <div className="mx-auto max-w-7xl space-y-4 sm:space-y-6">{children}</div>
          </main>
        </div>
      </div>
    </DashboardProvider>
  );
}
