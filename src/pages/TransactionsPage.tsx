import { useMemo, useState } from 'react';
import { History, ReceiptText, Search } from 'lucide-react';
import { useSparePulse } from '../context/SparePulseContext';
import { formatRelativeTime, formatShortDateTime } from '../lib/format';
import { DemoDataBadge, RequestStatusBadge } from '../components/ui/Badges';
import type { RequestStatus } from '../types';

export function TransactionsPage() {
  const { requests, organisations, auditLogs, updateRequestStatus, user } = useSparePulse();
  const [statusFilter, setStatusFilter] = useState<RequestStatus | 'All'>('All');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (q && !`${r.partName} ${r.partNumber} ${r.factoryName}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [requests, statusFilter, query]);

  const orgName = (id: string | null) =>
    id ? organisations.find((o) => o.id === id)?.name || id : 'Awaiting match';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-extrabold tracking-tight">Transactions Lifecycle</h1>
            <DemoDataBadge />
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--sp-text-muted)' }}>
            Pending → Notified → Accepted → In Transit → Delivered → Completed / Declined
          </p>
        </div>
      </div>

      <section className="sp-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}>
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--sp-text-muted)' }} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search part, SKU, factory..."
              className="w-full rounded-lg border pl-9 pr-3 py-1.5 text-xs"
              style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}
            />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as RequestStatus | 'All')} className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold" style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)', color: 'var(--sp-text)' }}>
            <option value="All">All Stages</option>
            {(['Open', 'Supplier Notified', 'Accepted', 'In Transit', 'Delivered', 'Completed', 'Declined', 'Escalated'] as RequestStatus[]).map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border)', color: 'var(--sp-text-muted)' }}>
                <th className="py-2.5 px-4 font-bold">Part / SKU</th>
                <th className="py-2.5 px-4 font-bold">Mode</th>
                <th className="py-2.5 px-4 font-bold">{user?.role === 'factory' ? 'Supplier' : 'Factory'}</th>
                <th className="py-2.5 px-4 font-bold">Qty</th>
                <th className="py-2.5 px-4 font-bold">Lifecycle Stage</th>
                <th className="py-2.5 px-4 font-bold">Created</th>
                <th className="py-2.5 px-4 font-bold text-right">Advance</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs" style={{ color: 'var(--sp-text-muted)' }}>
                    <ReceiptText className="w-7 h-7 mx-auto mb-2 opacity-50" />
                    No transactions match this filter.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--sp-border)' }}>
                    <td className="py-3 px-4">
                      <div className="font-bold">{r.partName}</div>
                      <div className="font-mono text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>{r.partNumber || 'No P/N'}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-bold"
                        style={{
                          backgroundColor: r.exchangeMode === 'borrow_replace' ? 'var(--sp-blue-soft)' : 'var(--sp-surface-subtle)',
                          color: r.exchangeMode === 'borrow_replace' ? 'var(--sp-blue-text)' : 'var(--sp-text-secondary)',
                        }}
                      >
                        {r.exchangeMode === 'borrow_replace' ? 'Borrow & Replace' : 'Buy Now'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {user?.role === 'factory'
                        ? orgName(r.acceptedSupplierOrgId || r.notifiedSupplierOrgIds[0] || null)
                        : r.factoryName}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold">{r.quantity}</td>
                    <td className="py-3 px-4"><RequestStatusBadge status={r.status} /></td>
                    <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap" style={{ color: 'var(--sp-text-muted)' }}>
                      {formatShortDateTime(r.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {r.status === 'Accepted' && (
                        <button type="button" onClick={() => updateRequestStatus(r.id, 'In Transit')} className="text-[11px] font-bold underline cursor-pointer" style={{ color: 'var(--sp-blue-text)' }}>
                          Dispatch →
                        </button>
                      )}
                      {r.status === 'In Transit' && (
                        <button type="button" onClick={() => updateRequestStatus(r.id, 'Delivered')} className="text-[11px] font-bold underline cursor-pointer" style={{ color: 'var(--sp-emerald-text)' }}>
                          Mark Delivered →
                        </button>
                      )}
                      {r.status === 'Delivered' && (
                        <button type="button" onClick={() => updateRequestStatus(r.id, 'Completed')} className="text-[11px] font-bold underline cursor-pointer" style={{ color: 'var(--sp-emerald-text)' }}>
                          Complete →
                        </button>
                      )}
                      {!['Accepted', 'In Transit', 'Delivered'].includes(r.status) && (
                        <span style={{ color: 'var(--sp-text-muted)' }}>—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Immutable Audit Trail */}
      <section className="sp-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b flex items-center gap-2" style={{ borderColor: 'var(--sp-border)' }}>
          <History className="w-4 h-4" style={{ color: 'var(--sp-blue)' }} />
          <h2 className="text-sm font-extrabold">Append-Only Audit Trail</h2>
        </div>
        <div className="divide-y" style={{ borderColor: 'var(--sp-border)' }}>
          {auditLogs.slice(0, 8).map((log) => (
            <div key={log.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded mr-2" style={{ backgroundColor: 'var(--sp-surface-subtle)', color: 'var(--sp-text-secondary)' }}>
                  {log.action}
                </span>
                <span>{log.summary}</span>
              </div>
              <span className="text-[11px] font-mono" style={{ color: 'var(--sp-text-muted)' }}>
                {log.actorName} · {formatRelativeTime(log.createdAt)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
