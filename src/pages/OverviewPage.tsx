import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Package,
  ShieldCheck,
  Siren,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSparePulse } from '../context/SparePulseContext';
import { formatRelativeTime } from '../lib/format';
import {
  DemoDataBadge,
  FreshnessBadge,
  RequestStatusBadge,
  UrgencyBadge,
  VerificationBadge,
} from '../components/ui/Badges';

export function OverviewPage() {
  const { user, organisation, inventory, requests, matches, organisations, auditLogs } =
    useSparePulse();

  const isFactory = user?.role === 'factory';

  const activeReqs = requests.filter(
    (r) => r.status === 'Open' || r.status === 'Supplier Notified' || r.status === 'Escalated'
  );
  const fulfilledReqs = requests.filter(
    (r) => r.status === 'Completed' || r.status === 'Delivered' || r.status === 'Accepted'
  );

  const visibleInventory = useMemo(
    () => (isFactory ? inventory : inventory.filter((i) => i.orgId === user?.orgId)),
    [isFactory, inventory, user?.orgId]
  );

  const freshnessCounts = useMemo(() => {
    const map = {
      'Recently Confirmed': 0,
      'Confirmation Needed': 0,
      Reserved: 0,
      Unavailable: 0,
    };
    visibleInventory.forEach((i) => {
      map[i.freshness] += 1;
    });
    return map;
  }, [visibleInventory]);

  const chartData = useMemo(() => {
    const byCat = new Map<string, { category: string; available: number; reserved: number }>();
    visibleInventory.forEach((item) => {
      const cur = byCat.get(item.category) || { category: item.category, available: 0, reserved: 0 };
      cur.available += Math.max(0, item.quantity - item.reservedQty);
      cur.reserved += item.reservedQty;
      byCat.set(item.category, cur);
    });
    return Array.from(byCat.values());
  }, [visibleInventory]);

  const nearbySuppliers = useMemo(
    () => organisations.filter((o) => o.role === 'supplier').slice(0, 4),
    [organisations]
  );

  return (
    <div className="space-y-6">
      {/* Welcome bar */}
      <section className="sp-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-extrabold tracking-tight">
              Welcome, {organisation?.name || user?.displayName}
            </h1>
            <DemoDataBadge label="Hingna MIDC Cluster" />
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--sp-text-muted)' }}>
            {isFactory
              ? 'Monitor live requests, stock freshness, and verified nearby sources across Nagpur.'
              : 'Respond to emergency factory requests and keep stock confirmation timestamps current.'}
          </p>
        </div>

        {isFactory ? (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/request/find"
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold text-white shadow-sm hover:opacity-95"
              style={{ backgroundColor: 'var(--sp-urgent)' }}
            >
              <Siren className="w-4 h-4 animate-pulse" aria-hidden="true" />
              PRODUCTION STOPPED? FIND PARTS NOW
            </Link>
            <Link
              to="/request/urgent"
              className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold hover:opacity-90"
              style={{ borderColor: 'var(--sp-border-strong)', backgroundColor: 'var(--sp-surface-subtle)' }}
            >
              + Urgent Request
            </Link>
          </div>
        ) : (
          <Link
            to="/supplier/alerts"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95"
            style={{ backgroundColor: activeReqs.length > 0 ? 'var(--sp-urgent)' : 'var(--sp-emerald)' }}
          >
            <span className={`w-2.5 h-2.5 rounded-full bg-white ${activeReqs.length > 0 ? 'animate-ping' : ''}`} />
            <BellRing className="w-4 h-4" aria-hidden="true" />
            Live Incoming Alerts ({activeReqs.length})
          </Link>
        )}
      </section>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sp-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--sp-text-muted)' }}>
            <span>Total Inventory Items</span>
            <Package className="w-4 h-4" style={{ color: 'var(--sp-blue)' }} />
          </div>
          <div className="text-2xl font-extrabold font-mono mt-2">{visibleInventory.length}</div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--sp-text-muted)' }}>
            {isFactory ? 'Across MIDC cluster' : 'In your org catalog'}
          </div>
        </div>

        <div className="sp-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--sp-text-muted)' }}>
            <span>Active Requests</span>
            <Siren className="w-4 h-4" style={{ color: 'var(--sp-urgent)' }} />
          </div>
          <div className="text-2xl font-extrabold font-mono mt-2">{activeReqs.length}</div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--sp-urgent-text)' }}>
            15-min emergency SLA
          </div>
        </div>

        <div className="sp-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--sp-text-muted)' }}>
            <span>Matches Found</span>
            <Sparkles className="w-4 h-4" style={{ color: 'var(--sp-blue)' }} />
          </div>
          <div className="text-2xl font-extrabold font-mono mt-2">{matches.length}</div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--sp-blue-text)' }}>
            Explainable 100-pt ranking
          </div>
        </div>

        <div className="sp-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--sp-text-muted)' }}>
            <span>Requests Fulfilled</span>
            <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--sp-emerald)' }} />
          </div>
          <div className="text-2xl font-extrabold font-mono mt-2">{fulfilledReqs.length}</div>
          <div className="text-[11px] mt-0.5" style={{ color: 'var(--sp-emerald-text)' }}>
            Accepted / In Transit / Completed
          </div>
        </div>
      </section>

      {/* Main grid: Chart + Stock Freshness */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="sp-card rounded-2xl p-5 lg:col-span-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-extrabold">Inventory Utilization by Category</h2>
              <p className="text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                Available vs Reserved units across active SKUs
              </p>
            </div>
            <DemoDataBadge />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--sp-border)" />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: 'var(--sp-text-muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--sp-text-muted)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--sp-surface)',
                    borderColor: 'var(--sp-border)',
                    borderRadius: 10,
                    color: 'var(--sp-text)',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="available" name="Available" fill="#10B981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="reserved" name="Reserved" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="sp-card rounded-2xl p-5 lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--sp-emerald)' }} />
              Stock Freshness Summary
            </h2>
          </div>
          <div className="space-y-3">
            {(Object.keys(freshnessCounts) as Array<keyof typeof freshnessCounts>).map((state) => {
              const count = freshnessCounts[state];
              const pct = visibleInventory.length
                ? Math.round((count / visibleInventory.length) * 100)
                : 0;
              return (
                <div key={state} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <FreshnessBadge state={state} />
                    <span className="text-xs font-mono font-bold">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--sp-surface-subtle)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor:
                          state === 'Recently Confirmed'
                            ? '#10B981'
                            : state === 'Confirmation Needed'
                              ? '#D97706'
                              : state === 'Reserved'
                                ? '#2563EB'
                                : '#DC2626',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom grid: Recent Requests, Nearby Verified Sources, Recent Activity Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="sp-card rounded-2xl overflow-hidden lg:col-span-5">
          <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--sp-border)' }}>
            <h2 className="text-sm font-extrabold">Recent Requests</h2>
            <Link to={isFactory ? '/request/urgent' : '/supplier/alerts'} className="text-xs font-bold inline-flex items-center gap-1" style={{ color: 'var(--sp-blue-text)' }}>
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--sp-border)' }}>
            {requests.slice(0, 4).map((r) => (
              <div key={r.id} className="px-5 py-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{r.partName}</div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <UrgencyBadge urgency={r.urgency} />
                    <span className="text-[10px] font-mono" style={{ color: 'var(--sp-text-muted)' }}>
                      ×{r.quantity} · {formatRelativeTime(r.createdAt)}
                    </span>
                  </div>
                </div>
                <RequestStatusBadge status={r.status} />
              </div>
            ))}
          </div>
        </section>

        <section className="sp-card rounded-2xl overflow-hidden lg:col-span-4">
          <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--sp-border)' }}>
            <h2 className="text-sm font-extrabold">Nearby Verified Sources</h2>
            {isFactory && (
              <Link to="/request/network" className="text-xs font-bold" style={{ color: 'var(--sp-blue-text)' }}>
                Map
              </Link>
            )}
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--sp-border)' }}>
            {nearbySuppliers.map((sup) => (
              <div key={sup.id} className="px-5 py-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{sup.name}</div>
                  <div className="text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                    {sup.zone} · Avg {sup.avgResponseMin} min · ★ {sup.rating}
                  </div>
                </div>
                <VerificationBadge status={sup.verificationStatus} />
              </div>
            ))}
          </div>
        </section>

        <section className="sp-card rounded-2xl overflow-hidden lg:col-span-3">
          <div className="px-5 py-3.5 border-b flex items-center gap-1.5" style={{ borderColor: 'var(--sp-border)' }}>
            <Activity className="w-4 h-4" style={{ color: 'var(--sp-blue)' }} />
            <h2 className="text-sm font-extrabold">Recent Activity</h2>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--sp-border)' }}>
            {auditLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="px-4 py-3 space-y-0.5">
                <div className="text-[11px] font-medium leading-snug">{log.summary}</div>
                <div className="text-[10px]" style={{ color: 'var(--sp-text-muted)' }}>
                  {log.actorName} · {formatRelativeTime(log.createdAt)}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
