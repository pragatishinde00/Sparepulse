import React from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext';
import { SparePulseProvider, useSparePulse } from './context/SparePulseContext';
import { AppShell } from './components/layout/AppShell';
import { ToastStack } from './components/ui/ToastStack';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { OverviewPage } from './pages/OverviewPage';
import { FindPartsPage } from './pages/FindPartsPage';
import { AiMatchesPage } from './pages/AiMatchesPage';
import { UrgentRequestPage } from './pages/UrgentRequestPage';
import { SupplierNetworkPage } from './pages/SupplierNetworkPage';
import { IncomingAlertsPage } from './pages/IncomingAlertsPage';
import { MyInventoryPage } from './pages/MyInventoryPage';
import { UploadInventoryPage } from './pages/UploadInventoryPage';
import { DeadStockPage } from './pages/DeadStockPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { StorefrontPage } from './pages/StorefrontPage';
import { WishlistPage } from './pages/WishlistPage';
import type { UserRole } from './types';

function Loader() {
  return (
    <div
      className="min-h-screen flex items-center justify-center text-sm font-semibold"
      style={{ backgroundColor: 'var(--sp-bg)', color: 'var(--sp-text-muted)' }}
    >
      Loading SparePulse...
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, authLoading } = useSparePulse();
  if (authLoading) return <Loader />;
  if (!user) return <Navigate to="/" replace />;
  return (
    <AppShell>
      <ErrorBoundary>{children}</ErrorBoundary>
    </AppShell>
  );
}

function RequireRole({ role, children }: { role: UserRole; children: React.ReactNode }) {
  const { user, authLoading } = useSparePulse();
  if (authLoading) return <Loader />;
  if (!user) return <Navigate to={`/login/${role}`} replace />;

  if (user.role !== role) {
    return (
      <AppShell>
        <div className="sp-card rounded-2xl max-w-lg mx-auto mt-10 p-8 text-center space-y-4">
          <span
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'var(--sp-urgent-soft)', color: 'var(--sp-urgent)' }}
          >
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </span>
          <h1 className="text-lg font-extrabold">Access Denied — Strict Role Isolation</h1>
          <p className="text-sm" style={{ color: 'var(--sp-text-secondary)' }}>
            Your account is locked to{' '}
            <strong>{user.role === 'factory' ? 'Factory (Buyer)' : 'Supplier (Seller)'}</strong>.
            You cannot open{' '}
            <strong>{role === 'factory' ? 'Factory buyer (/request/*)' : 'Supplier (/supplier/*)'}</strong>{' '}
            routes without signing out and logging in with the matching business role.
          </p>
          <Link
            to="/overview"
            className="inline-flex rounded-lg px-4 py-2 text-sm font-bold text-white"
            style={{ backgroundColor: 'var(--sp-blue)' }}
          >
            Back to Overview
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <ErrorBoundary>{children}</ErrorBoundary>
    </AppShell>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <SparePulseProvider>
        <BrowserRouter>
          <ErrorBoundary>
            <Routes>
              <Route path="/" element={<LandingPage />} />

              {/* Strict separate role authentication routes */}
              <Route path="/login/factory" element={<AuthPage role="factory" initialMode="login" />} />
              <Route path="/register/factory" element={<AuthPage role="factory" initialMode="register" />} />
              <Route path="/login/supplier" element={<AuthPage role="supplier" initialMode="login" />} />
              <Route path="/register/supplier" element={<AuthPage role="supplier" initialMode="register" />} />
              <Route path="/auth/factory" element={<Navigate to="/login/factory" replace />} />
              <Route path="/auth/supplier" element={<Navigate to="/login/supplier" replace />} />

              {/* Shared authenticated workspace routes */}
              <Route path="/overview" element={<RequireAuth><OverviewPage /></RequireAuth>} />
              <Route path="/dead-stock" element={<RequireAuth><DeadStockPage /></RequireAuth>} />
              <Route path="/transactions" element={<RequireAuth><TransactionsPage /></RequireAuth>} />
              <Route path="/analytics" element={<RequireAuth><AnalyticsPage /></RequireAuth>} />
              <Route path="/settings" element={<RequireAuth><SettingsPage /></RequireAuth>} />
              <Route path="/store/:orgId" element={<RequireAuth><StorefrontPage /></RequireAuth>} />

              {/* Strictly Factory Buyer routes (/request/*) */}
              <Route path="/request/find" element={<RequireRole role="factory"><FindPartsPage /></RequireRole>} />
              <Route path="/request/matches" element={<RequireRole role="factory"><AiMatchesPage /></RequireRole>} />
              <Route path="/request/urgent" element={<RequireRole role="factory"><UrgentRequestPage /></RequireRole>} />
              <Route path="/request/network" element={<RequireRole role="factory"><SupplierNetworkPage /></RequireRole>} />
              <Route path="/request/wishlist" element={<RequireRole role="factory"><WishlistPage /></RequireRole>} />
              <Route path="/factory" element={<Navigate to="/request/find" replace />} />

              {/* Strictly Supplier Seller routes (/supplier/*) */}
              <Route path="/supplier/alerts" element={<RequireRole role="supplier"><IncomingAlertsPage /></RequireRole>} />
              <Route path="/supplier/inventory" element={<RequireRole role="supplier"><MyInventoryPage /></RequireRole>} />
              <Route path="/supplier/upload" element={<RequireRole role="supplier"><UploadInventoryPage /></RequireRole>} />
              <Route path="/supplier" element={<Navigate to="/supplier/alerts" replace />} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ErrorBoundary>
          <ToastStack />
        </BrowserRouter>
      </SparePulseProvider>
    </ThemeProvider>
  );
}
