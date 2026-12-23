'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  X,
  Server,
  AlertTriangle,
  ShieldAlert,
  Settings,
  Activity,
} from 'lucide-react';

const navItems = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/services', label: 'Services', icon: Server },
  { href: '/alerts', label: 'Alerts', icon: AlertTriangle },
  { href: '/incidents', label: 'Incidents', icon: ShieldAlert },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ open = false, onClose }: { open?: boolean; onClose?: () => void }) {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Primary navigation"
      className={cn(
        'fixed left-0 top-0 z-40 h-screen w-64 max-w-[85vw] border-r border-sentinel-border bg-sentinel-surface/95 backdrop-blur-xl flex flex-col transition-transform duration-300 lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full'
      )}
    >
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-sentinel-border">
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-sentinel-accent/10 border border-sentinel-accent/20">
          <Activity className="w-5 h-5 text-sentinel-accent" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-bold text-white tracking-tight">Sentinel</h1>
          <p className="text-[10px] text-sentinel-text-dim uppercase tracking-[0.2em]">
            Infrastructure Monitor
          </p>
        </div>
        <button
          onClick={onClose}
          aria-label="Close navigation menu"
          className="p-2 rounded-lg hover:bg-sentinel-card transition-colors lg:hidden"
        >
          <X className="w-5 h-5 text-sentinel-text-muted" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                isActive
                  ? 'bg-sentinel-accent/10 text-sentinel-accent border border-sentinel-accent/20 shadow-lg shadow-sentinel-accent/5'
                  : 'text-sentinel-text-muted hover:text-sentinel-text hover:bg-sentinel-card'
              )}
            >
              <Icon className={cn('w-5 h-5 flex-shrink-0', isActive && 'text-sentinel-accent')} />
              <span>{item.label}</span>
              {item.label === 'Alerts' && (
                <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-severity-critical/20 text-[10px] font-bold text-severity-critical">
                  !
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-4 py-4 border-t border-sentinel-border">
        <div className="flex items-center gap-2 text-xs text-sentinel-text-dim">
          <div className="h-2 w-2 rounded-full bg-status-healthy animate-pulse" />
          <span>System Operational</span>
        </div>
        <p className="text-[10px] text-sentinel-text-dim mt-1">v1.0.0 — 26 services</p>
      </div>
    </aside>
  );
}
