import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BellRing,
  Building2,
  Factory,
  FileUp,
  Heart,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Package,
  ReceiptText,
  Recycle,
  RotateCcw,
  Search,
  Settings,
  Siren,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { useSparePulse } from '../../context/SparePulseContext';
import { DemoDataBadge, SyncStatusDot } from '../ui/Badges';
import { NotificationBell } from '../ui/NotificationBell';
import { ThemeToggle } from '../ui/ThemeToggle';
import { SparePulseLogo } from '../ui/SparePulseLogo';

interface NavEntry {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  urgent?: boolean;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    organisation,
    connectionState,
    lastSyncedAt,
    isDemoSession,
    requests,
    logout,
    resetDemoData,
    error,
    clearError,
  } = useSparePulse();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  if (!user) return null;

  const activeAlertCount = requests.filter(
    (r) => r.status === 'Open' || r.status === 'Supplier Notified' || r.status === 'Escalated'
  ).length;

  const factoryNav: NavEntry[] = [
    { to: '/overview', label: 'Overview', icon: LayoutDashboard },
    { to: '/request/find', label: 'Find Spare Parts', icon: Search },
    { to: '/request/matches', label: 'AI Matches', icon: Sparkles },
    {
      to: '/request/urgent',
      label: 'Urgent Requests',
      icon: Siren,
      badge: activeAlertCount || undefined,
      urgent: activeAlertCount > 0,
    },
    { to: '/request/network', label: 'Supplier Network', icon: Map },
    { to: '/request/wishlist', label: 'Saved Wishlist', icon: Heart },
    { to: '/dead-stock', label: 'Dead Stock Discovery', icon: Recycle },
    { to: '/transactions', label: 'Transactions', icon: ReceiptText },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const supplierNav: NavEntry[] = [
    { to: '/overview', label: 'Overview', icon: LayoutDashboard },
    {
      to: '/supplier/alerts',
      label: 'Incoming Emergency Alerts',
      icon: BellRing,
      badge: activeAlertCount || undefined,
      urgent: activeAlertCount > 0,
    },
    { to: '/supplier/inventory', label: 'My Inventory', icon: Package },
    { to: `/store/${user.orgId}`, label: 'My Storefront', icon: Store },
    { to: '/supplier/upload', label: 'Upload Inventory', icon: FileUp },
    { to: '/dead-stock', label: 'Dead Stock Discovery', icon: Recycle },
    { to: '/transactions', label: 'Transactions', icon: ReceiptText },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const navItems = user.role === 'factory' ? factoryNav : supplierNav;

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const sidebar = (
    <div
      className="flex flex-col justify-between h-full w-64 shrink-0 border-r"
      style={{
        backgroundColor: 'var(--sp-sidebar)',
        borderColor: 'var(--sp-sidebar-border)',
        color: 'var(--sp-sidebar-text)',
      }}
    >
      <div className="min-h-0 flex flex-col">
        {/* Top brand + verified cluster badge */}
        <div
          className="h-16 px-4 flex items-center justify-between border-b shrink-0"
          style={{ borderColor: 'var(--sp-sidebar-border)' }}
        >
          <button
            type="button"
            onClick={() => navigate('/overview')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <SparePulseLogo size={34} dark showText subtitle="Hingna MIDC / MIHAN" />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded cursor-pointer"
            style={{ color: 'var(--sp-sidebar-muted)' }}
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation links */}
        <nav aria-label="Main navigation" className="px-3 py-3 space-y-0.5 overflow-y-auto flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] font-medium"
                style={({ isActive }) => ({
                  backgroundColor: isActive ? 'var(--sp-sidebar-active)' : 'transparent',
                  color: isActive ? 'var(--sp-sidebar-text)' : 'var(--sp-sidebar-muted)',
                  fontWeight: isActive ? 600 : 500,
                  borderLeft: isActive ? '3px solid var(--sp-blue)' : '3px solid transparent',
                })}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${item.urgent ? 'text-orange-400' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold font-mono ${
                      item.urgent ? 'animate-pulse' : ''
                    }`}
                    style={{
                      backgroundColor: item.urgent ? 'var(--sp-urgent)' : 'var(--sp-blue)',
                      color: '#fff',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Business Name + Role Badge + Logout */}
      <div className="p-3.5 border-t space-y-2.5 shrink-0" style={{ borderColor: 'var(--sp-sidebar-border)' }}>
        <div
          className="rounded-lg p-2.5 border"
          style={{
            backgroundColor: 'var(--sp-sidebar-active)',
            borderColor: 'var(--sp-sidebar-border)',
          }}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider">
              {user.role === 'factory' ? (
                <>
                  <Factory className="w-3 h-3 text-blue-400" aria-hidden="true" />
                  <span className="text-blue-300">Factory</span>
                </>
              ) : (
                <>
                  <Building2 className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-300">Supplier</span>
                </>
              )}
            </span>
            <span className="text-[10px] font-medium" style={{ color: 'var(--sp-sidebar-muted)' }}>
              {organisation?.verificationStatus === 'verified' ? 'Verified' : 'Pending'}
            </span>
          </div>
          <p className="text-xs font-bold truncate mt-1">
            {organisation?.name || user.displayName}
          </p>
          <p className="text-[11px] truncate" style={{ color: 'var(--sp-sidebar-muted)' }}>
            {user.displayName}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {isDemoSession && (
            <button
              type="button"
              onClick={resetDemoData}
              className="flex-1 flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium border cursor-pointer hover:opacity-90"
              style={{
                borderColor: 'var(--sp-sidebar-border)',
                color: 'var(--sp-sidebar-muted)',
              }}
              title="Reset seed demo data"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer hover:opacity-90"
            style={{
              backgroundColor: 'var(--sp-sidebar-active)',
              color: 'var(--sp-sidebar-text)',
            }}
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Logout
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: 'var(--sp-bg)' }}>
      <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen">{sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full">{sidebar}</aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className="sticky top-0 z-30 h-16 px-4 sm:px-6 flex items-center justify-between gap-3 border-b backdrop-blur"
          style={{
            backgroundColor: 'var(--sp-surface)',
            borderColor: 'var(--sp-border)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold truncate">
                  {organisation?.name || 'SparePulse Workspace'}
                </span>
                {isDemoSession && <DemoDataBadge label="MIDC Demo" />}
              </div>
              <p className="text-[11px] truncate hidden sm:block" style={{ color: 'var(--sp-text-muted)' }}>
                Fast. Local. Back Online. ·{' '}
                {user.role === 'factory'
                  ? 'Factory Buyer Workspace'
                  : 'Supplier / Dealer Operations'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <SyncStatusDot state={connectionState} isDemo={isDemoSession} lastSyncedAt={lastSyncedAt} />
            <NotificationBell />
            <ThemeToggle compact />
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="mx-4 sm:mx-6 mt-4 rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium"
            style={{
              backgroundColor: 'var(--sp-urgent-soft)',
              borderColor: 'var(--sp-urgent)',
              color: 'var(--sp-urgent-text)',
            }}
          >
            <span>{error}</span>
            <button type="button" onClick={clearError} className="p-1 cursor-pointer" aria-label="Dismiss error">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-[1460px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
