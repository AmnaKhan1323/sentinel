'use client';

import { useState } from 'react';
import { useSocket } from '@/hooks/useSocket';
import { Search, Bell, Wifi, WifiOff, Menu } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDashboardStore } from '@/store/dashboardStore';

export default function Header({ onMenuClick }: { onMenuClick?: () => void }) {
  const [searchQuery, setSearchQuery] = useState('');
  const { isConnected } = useSocket();
  const alerts = useDashboardStore((s) => s.alerts);
  const unacknowledgedCount = alerts.filter((a) => !a.acknowledged).length;

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-sentinel-border bg-sentinel-surface/80 backdrop-blur-xl">
      <div className="flex items-center gap-3 h-full px-4 sm:px-6">
        <button
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          className="p-2 -ml-1 rounded-lg hover:bg-sentinel-card transition-colors lg:hidden shrink-0"
        >
          <Menu className="h-5 w-5 text-sentinel-text-muted" />
        </button>
        {/* Search */}
        <div className="relative flex-1 min-w-0 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-sentinel-text-dim" />
          <input
            type="text"
            placeholder="Search services, alerts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 pl-10 pr-4 rounded-lg bg-sentinel-card border border-sentinel-border text-sm text-sentinel-text placeholder:text-sentinel-text-dim focus:outline-none focus:ring-2 focus:ring-sentinel-accent/40 focus:border-sentinel-accent/40 transition-all"
          />
        </div>

        {/* Right side */}
        <div className="flex items-center gap-2 sm:gap-4 shrink-0 ml-auto">
          {/* Live indicator */}
          <div
            className={cn(
              'flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border',
              isConnected
                ? 'bg-status-healthy-bg border-status-healthy/20 text-status-healthy'
                : 'bg-status-down-bg border-status-down/20 text-status-down'
            )}
          >
            {isConnected ? (
              <>
                <Wifi className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Live</span>
                <span className="h-1.5 w-1.5 rounded-full bg-status-healthy animate-pulse" />
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Disconnected</span>
              </>
            )}
          </div>

          {/* Notification bell */}
          <button className="relative p-2 rounded-lg hover:bg-sentinel-card transition-colors">
            <Bell className="h-5 w-5 text-sentinel-text-muted" />
            {unacknowledgedCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex items-center justify-center h-5 min-w-[20px] rounded-full bg-severity-critical text-[10px] font-bold text-white px-1">
                {unacknowledgedCount > 99 ? '99+' : unacknowledgedCount}
              </span>
            )}
          </button>

          {/* User avatar placeholder */}
          <div className="hidden sm:flex h-8 w-8 rounded-full bg-gradient-to-br from-sentinel-accent to-purple-500 flex items-center justify-center text-xs font-bold text-white">
            S
          </div>
        </div>
      </div>
    </header>
  );
}
