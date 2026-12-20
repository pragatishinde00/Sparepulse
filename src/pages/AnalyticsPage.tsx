import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Clock, Package, Siren, Zap } from 'lucide-react';
import { useSparePulse } from '../context/SparePulseContext';
import { DemoDataBadge } from '../components/ui/Badges';

const COLORS = ['#10B981', '#2563EB', '#D97706', '#DC2626', '#6366F1'];

export function AnalyticsPage() {
  const { requests, inventory, confirmations } = useSparePulse();
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d');

  const filteredRequests = useMemo(() => {
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    const cutoff = Date.now() - days * 864e5;
    return requests.filter((r) => Date.parse(r.createdAt) >= cutoff);
  }, [requests, range]);

  const totalRequests = filteredRequests.length;
  const fulfilled = filteredRequests.filter((r) =>
    ['Accepted', 'In Transit', 'Delivered', 'Completed'].includes(r.status)
  ).length;
  const fulfilmentRate = totalRequests > 0 ? Math.round((fulfilled / totalRequests) * 100) : 0;

  const avgRespMin = useMemo(() => {
    const etas = confirmations.map((c) => c.etaMin).filter((v): v is number => typeof v === 'number');
    if (etas.length === 0) return 11;
    return Math.round(etas.reduce((a, b) => a + b, 0) / etas.length);
  }, [confirmations]);

  const utilizationPct = useMemo(() => {
    const totalQty = inventory.reduce((s, i) => s + i.quantity, 0);
    const activeQty = inventory.filter((i) => i.freshness === 'Recently Confirmed').reduce((s, i) => s + i.quantity, 0);
    return totalQty > 0 ? Math.round((activeQty / totalQty) * 100) : 0;
  }, [inventory]);

  const mostRequestedData = useMemo(() => {
    const counts = new Map<string, number>();
    filteredRequests.forEach((r) => counts.set(r.category, (counts.get(r.category) || 0) + r.quantity));
    const arr = Array.from(counts.entries()).map(([name, qty]) => ({ name, qty }));
    return arr.length > 0 ? arr : [{ name: 'Bearings', qty: 4 }, { name: 'Sensors', qty: 2 }];
  }, [filteredRequests]);

  const discoveryPie = [
    { name: 'Local (<10 km)', value: 68 },
    { name: 'Cluster (10–25 km)', value: 24 },
    { name: 'Escalated (>25 km)', value: 8 },
  ];

  const downtimeSavedHrs = Math.max(4, fulfilled * 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-extrabold tracking-tight">Cluster Analytics</h1>
            <DemoDataBadge label="Hingna MIDC Demo" />
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--sp-text-muted)' }}>
            Live request throughput, fulfilment efficiency, and estimated production downtime avoided.
          </p>
        </div>

        <div className="inline-flex rounded-lg border p-0.5" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface)' }}>
          {(['7d', '30d', '90d'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className="px-3 py-1.5 rounded-md text-xs font-mono font-bold cursor-pointer"
              style={{
                backgroundColor: range === r ? 'var(--sp-blue)' : 'transparent',
                color: range === r ? '#fff' : 'var(--sp-text-muted)',
              }}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        {[
          { label: 'Total Requests', val: String(totalRequests), icon: Siren, color: 'var(--sp-urgent)' },
          { label: 'Fulfilment Rate', val: `${fulfilmentRate}%`, icon: CheckCircle2, color: 'var(--sp-emerald)' },
          { label: 'Avg Response', val: `${avgRespMin}m`, icon: Clock, color: 'var(--sp-blue)' },
          { label: 'Fresh Utilization', val: `${utilizationPct}%`, icon: Package, color: 'var(--sp-amber)' },
          { label: 'Downtime Saved', val: `${downtimeSavedHrs}h`, icon: Zap, color: 'var(--sp-emerald)' },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="sp-card rounded-2xl p-4">
              <div className="flex items-center justify-between text-[11px] font-semibold" style={{ color: 'var(--sp-text-muted)' }}>
                <span>{k.label}</span>
                <Icon className="w-4 h-4" style={{ color: k.color }} />
              </div>
              <div className="text-2xl font-extrabold font-mono mt-1.5">{k.val}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="sp-card rounded-2xl p-5 lg:col-span-7">
          <h2 className="text-sm font-extrabold mb-3">Most Requested Categories ({range})</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={mostRequestedData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--sp-border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--sp-text-muted)' }} />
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
                <Bar dataKey="qty" name="Units Requested" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="sp-card rounded-2xl p-5 lg:col-span-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-extrabold">Local Discovery Rate</h2>
            <DemoDataBadge />
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={discoveryPie} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>
                  {discoveryPie.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--sp-surface)',
                    borderColor: 'var(--sp-border)',
                    borderRadius: 10,
                    color: 'var(--sp-text)',
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-[11px]">
            {discoveryPie.map((d, i) => (
              <span key={d.name} className="inline-flex items-center gap-1.5 font-semibold">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                {d.name}: <span className="font-mono">{d.value}%</span>
              </span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
