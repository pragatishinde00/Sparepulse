import { useMemo, useState } from 'react';
import { CheckCircle2, Lock, Phone, Recycle, Sparkles } from 'lucide-react';
import { useSparePulse } from '../context/SparePulseContext';
import { formatInr } from '../lib/format';
import { ConditionBadge, DemoDataBadge, FreshnessBadge } from '../components/ui/Badges';

export function DeadStockPage() {
  const { inventory, requests, revealedContacts, revealContact } = useSparePulse();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const opportunities = useMemo(() => {
    const surplus = inventory.filter((i) => i.daysIdle >= 90 || i.condition === 'Unused Surplus');
    return surplus.map((item) => {
      const matchingReq = requests.find(
        (r) =>
          r.category === item.category ||
          (r.partNumber && item.partNumber && r.partNumber.includes(item.partNumber.split('-')[1] || '___'))
      );
      return {
        item,
        matchingReq,
        estValue: item.quantity * item.unitPrice,
      };
    });
  }, [inventory, requests]);

  const totalIdleCapital = opportunities.reduce((sum, o) => sum + o.estValue, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-extrabold tracking-tight flex items-center gap-2">
              <Recycle className="w-5 h-5" style={{ color: 'var(--sp-emerald)' }} />
              Dead Stock Discovery
            </h1>
            <DemoDataBadge />
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--sp-text-muted)' }}>
            Pairs unused, excess, or long-stored spares (90+ idle days) with active local requirements across the cluster.
          </p>
        </div>
        <div className="sp-card rounded-xl px-4 py-2 text-right">
          <div className="text-[10px] font-bold uppercase" style={{ color: 'var(--sp-text-muted)' }}>
            Recoverable Demo Stock
          </div>
          <div className="text-lg font-extrabold font-mono" style={{ color: 'var(--sp-emerald-text)' }}>
            {formatInr(totalIdleCapital)}
          </div>
        </div>
      </div>

      {opportunities.length === 0 ? (
        <div className="sp-card rounded-2xl p-10 text-center text-xs" style={{ color: 'var(--sp-text-muted)' }}>
          No long-stored surplus items identified right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {opportunities.map(({ item, matchingReq, estValue }) => {
            const contact = revealedContacts[item.orgId];
            const isOpen = expandedId === item.id;
            return (
              <article key={item.id} className="sp-card rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <ConditionBadge condition={item.condition} />
                    <FreshnessBadge state={item.freshness} />
                  </div>
                  <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded" style={{ backgroundColor: 'var(--sp-amber-soft)', color: 'var(--sp-amber-text)' }}>
                    Idle {item.daysIdle}d
                  </span>
                </div>

                <div>
                  <h2 className="text-sm font-extrabold">{item.partName}</h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--sp-text-muted)' }}>
                    <span className="font-mono">{item.partNumber}</span> · Held by <strong>{item.supplierName}</strong> ({item.zone})
                  </p>
                </div>

                <div className="rounded-xl p-3 border text-xs flex items-center justify-between gap-2" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border)' }}>
                  <div>
                    <div className="font-mono font-bold">{item.quantity} unit(s) · {formatInr(estValue)} total</div>
                    <div className="text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                      {matchingReq ? (
                        <span className="inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--sp-blue-text)' }}>
                          <Sparkles className="w-3 h-3" /> Matched demand: {matchingReq.factoryName}
                        </span>
                      ) : (
                        'Open for cluster-wide peer transfer'
                      )}
                    </div>
                  </div>
                </div>

                {isOpen && (
                  <div className="text-xs rounded-lg p-3 border space-y-1" style={{ backgroundColor: 'var(--sp-blue-soft)', borderColor: 'var(--sp-blue)', color: 'var(--sp-blue-text)' }}>
                    <div className="font-bold">Opportunity Details</div>
                    <p>{item.description || 'Unused surplus spare ready for cluster transfer. Verify physical seal/packaging before pickup.'}</p>
                    <p className="font-mono text-[11px]">
                      Suggested exchange: Borrow &amp; Replace or Surplus Discount (−15%)
                    </p>
                  </div>
                )}

                {contact && (
                  <div className="rounded-lg border px-3 py-2 text-xs flex items-center justify-between" style={{ backgroundColor: 'var(--sp-emerald-soft)', borderColor: 'var(--sp-emerald)', color: 'var(--sp-emerald-text)' }}>
                    <span className="inline-flex items-center gap-1.5 font-semibold"><CheckCircle2 className="w-3.5 h-3.5" />{contact.contactPerson}</span>
                    <a href={`tel:${contact.phone}`} className="font-mono font-bold underline inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" />{contact.phone}
                    </a>
                  </div>
                )}

                <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--sp-border)' }}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : item.id)}
                    className="text-xs font-bold cursor-pointer underline"
                    style={{ color: 'var(--sp-blue-text)' }}
                  >
                    {isOpen ? 'Hide Opportunity' : 'View Opportunity'}
                  </button>
                  {!contact && (
                    <button
                      type="button"
                      onClick={() => revealContact(item.orgId, item.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--sp-emerald)' }}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Initiate Exchange / Contact
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
