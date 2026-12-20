import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, MapPin, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { useSparePulse } from '../context/SparePulseContext';
import { MIDC_ZONE_PRESETS } from '../data/seedData';
import { rankInventory } from '../lib/ranking';
import { formatInr } from '../lib/format';
import { FreshnessBadge, MatchLabelBadge } from '../components/ui/Badges';

export function AiMatchesPage() {
  const { inventory, organisation } = useSparePulse();
  const navigate = useNavigate();
  const loc = useLocation();
  const state = (loc.state as { itemId?: string; query?: string; partNumber?: string } | null) || {};

  const originLat = organisation?.lat ?? MIDC_ZONE_PRESETS[0].lat;
  const originLng = organisation?.lng ?? MIDC_ZONE_PRESETS[0].lng;

  const ranked = useMemo(
    () =>
      rankInventory(inventory, {
        query: state.query || 'SKF 6205 bearing',
        partNumber: state.partNumber || 'SKF-6205-2RS1',
        category: 'Bearings',
        quantity: 2,
        requiredSpecs: {
          Bore: '25 mm',
          OD: '52 mm',
          Width: '15 mm',
          Seal: '2RS1 Rubber Contact',
          Clearance: 'CN Normal',
          Speed: '8,500 rpm',
        },
        factoryLat: originLat,
        factoryLng: originLng,
        maxRadiusKm: 25,
      }),
    [inventory, originLat, originLng, state.query, state.partNumber]
  );

  const [selectedId, setSelectedId] = useState<string | null>(state.itemId || ranked[0]?.item.id || null);
  const selected = ranked.find((r) => r.item.id === selectedId) || ranked[0];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight flex items-center gap-2">
          <Sparkles className="w-5 h-5" style={{ color: 'var(--sp-blue)' }} />
          AI Matching Results &amp; Spec Comparison
        </h1>
        <p className="text-xs mt-1" style={{ color: 'var(--sp-text-muted)' }}>
          Side-by-side Required vs Available specification audit. Mismatches are highlighted before
          any request is sent.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Candidate selector list */}
        <div className="lg:col-span-4 space-y-2.5">
          {ranked.map((m) => {
            const active = selected?.item.id === m.item.id;
            return (
              <button
                key={m.item.id}
                type="button"
                onClick={() => setSelectedId(m.item.id)}
                className="sp-card w-full text-left rounded-2xl p-4 cursor-pointer space-y-2"
                style={{
                  borderColor: active ? 'var(--sp-blue)' : 'var(--sp-border)',
                  boxShadow: active ? '0 0 0 2px var(--sp-blue-soft)' : undefined,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <MatchLabelBadge label={m.matchLabel} />
                  <span className="font-mono text-xs font-extrabold">{m.score.totalScore}/100</span>
                </div>
                <div className="text-sm font-bold leading-snug">{m.item.partName}</div>
                <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                  <span>{m.item.supplierName}</span>
                  <span className="font-mono">{m.distanceKm.toFixed(1)} km</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Comparison Table */}
        <div className="lg:col-span-8">
          {!selected ? (
            <div className="sp-card rounded-2xl p-10 text-center text-xs" style={{ color: 'var(--sp-text-muted)' }}>
              No candidate selected.
            </div>
          ) : (
            <div className="sp-card rounded-2xl overflow-hidden">
              <div className="p-5 border-b space-y-3" style={{ borderColor: 'var(--sp-border)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <MatchLabelBadge label={selected.matchLabel} />
                    <FreshnessBadge state={selected.freshness} />
                  </div>
                  <span className="font-mono text-sm font-extrabold" style={{ color: 'var(--sp-blue-text)' }}>
                    Confidence {selected.score.totalScore}%
                  </span>
                </div>
                <div>
                  <h2 className="text-lg font-extrabold">{selected.item.partName}</h2>
                  <p className="text-xs mt-0.5 flex flex-wrap items-center gap-3" style={{ color: 'var(--sp-text-muted)' }}>
                    <span className="font-mono font-semibold">{selected.item.partNumber}</span>
                    <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{selected.distanceKm.toFixed(1)} km · ~{selected.etaMin} min</span>
                    <span className="font-mono font-bold" style={{ color: 'var(--sp-text)' }}>{formatInr(selected.item.unitPrice)} / unit</span>
                    {selected.item.verified && <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold"><ShieldCheck className="w-3.5 h-3.5" />Verified Org</span>}
                  </p>
                </div>

                {selected.score.warnings.length > 0 && (
                  <div className="rounded-xl p-3 space-y-1 border text-xs" style={{ backgroundColor: 'var(--sp-urgent-soft)', borderColor: 'var(--sp-urgent)', color: 'var(--sp-urgent-text)' }}>
                    <div className="font-extrabold flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      Engineering Verification Warnings
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5">
                      {selected.score.warnings.map((w, i) => <li key={i}>{w}</li>)}
                    </ul>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border)', color: 'var(--sp-text-muted)' }}>
                      <th className="py-2.5 px-5 font-bold">Parameter</th>
                      <th className="py-2.5 px-5 font-bold">Required Spec</th>
                      <th className="py-2.5 px-5 font-bold">Available Spec</th>
                      <th className="py-2.5 px-5 font-bold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.specComparison.map((row) => (
                      <tr key={row.parameter} className="border-b last:border-b-0" style={{ borderColor: 'var(--sp-border)' }}>
                        <td className="py-3 px-5 font-semibold">{row.parameter}</td>
                        <td className="py-3 px-5 font-mono">{row.required}</td>
                        <td className="py-3 px-5 font-mono font-bold">{row.available}</td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          {row.status === 'Exact Match' ? (
                            <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--sp-emerald-text)' }}>
                              <CheckCircle2 className="w-3.5 h-3.5" /> Exact Match
                            </span>
                          ) : row.status === 'Compatible' ? (
                            <span className="font-semibold" style={{ color: 'var(--sp-blue-text)' }}>Compatible</span>
                          ) : row.status === 'Mismatch' ? (
                            <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--sp-urgent-text)' }}>
                              <AlertTriangle className="w-3.5 h-3.5" /> Mismatch
                            </span>
                          ) : (
                            <span style={{ color: 'var(--sp-text-muted)' }}>Check Required</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-4 border-t flex flex-wrap items-center justify-end gap-2.5" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}>
                <button
                  type="button"
                  onClick={() => navigate('/request/network', { state: { orgId: selected.item.orgId } })}
                  className="rounded-lg border px-3.5 py-2 text-xs font-bold cursor-pointer"
                  style={{ borderColor: 'var(--sp-border-strong)', backgroundColor: 'var(--sp-surface)' }}
                >
                  View Supplier
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigate('/request/urgent', {
                      state: {
                        partName: selected.item.partName,
                        partNumber: selected.item.partNumber,
                        category: selected.item.category,
                      },
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--sp-urgent)' }}
                >
                  <Send className="w-3.5 h-3.5" />
                  Send Emergency Request
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
