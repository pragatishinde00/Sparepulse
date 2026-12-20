import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, List, Map, MapPin, Package, ShieldCheck, Store } from 'lucide-react';
import { useSparePulse } from '../context/SparePulseContext';
import { MIDC_ZONE_PRESETS } from '../data/seedData';
import { haversineKm } from '../lib/ranking';
import { computeSupplierReliability } from '../lib/reliability';
import { ClusterMap } from '../components/map/ClusterMap';
import { VerificationBadge } from '../components/ui/Badges';

export function SupplierNetworkPage() {
  const { organisations, organisation, inventory, confirmations, requests } = useSparePulse();
  const [view, setView] = useState<'map' | 'list'>('map');
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);

  const originLat = organisation?.lat ?? MIDC_ZONE_PRESETS[0].lat;
  const originLng = organisation?.lng ?? MIDC_ZONE_PRESETS[0].lng;

  const partners = useMemo(
    () =>
      organisations
        .filter((o) => o.id !== organisation?.id)
        .map((o) => ({
          ...o,
          distanceKm: haversineKm(originLat, originLng, o.lat, o.lng),
          reliability: computeSupplierReliability(o.id, inventory, confirmations, requests),
        }))
        .sort((a, b) => a.distanceKm - b.distanceKm),
    [organisations, organisation?.id, originLat, originLng, inventory, confirmations, requests]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">Supplier Network</h1>
          <p className="text-xs mt-1" style={{ color: 'var(--sp-text-muted)' }}>
            Verified factories, dealers, and repair shops across Hingna MIDC &amp; MIHAN Nagpur.
          </p>
        </div>

        <div className="inline-flex rounded-lg border p-0.5" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface)' }}>
          <button
            type="button"
            onClick={() => setView('map')}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold cursor-pointer"
            style={{ backgroundColor: view === 'map' ? 'var(--sp-blue)' : 'transparent', color: view === 'map' ? '#fff' : 'var(--sp-text-muted)' }}
          >
            <Map className="w-3.5 h-3.5" /> Map + Cards
          </button>
          <button
            type="button"
            onClick={() => setView('list')}
            className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold cursor-pointer"
            style={{ backgroundColor: view === 'list' ? 'var(--sp-blue)' : 'transparent', color: view === 'list' ? '#fff' : 'var(--sp-text-muted)' }}
          >
            <List className="w-3.5 h-3.5" /> List View
          </button>
        </div>
      </div>

      {view === 'map' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-5 space-y-3">
            {partners.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedOrgId(p.id)}
                className="sp-card w-full text-left rounded-2xl p-4 cursor-pointer space-y-2"
                style={{
                  borderColor: selectedOrgId === p.id ? 'var(--sp-blue)' : 'var(--sp-border)',
                  boxShadow: selectedOrgId === p.id ? '0 0 0 2px var(--sp-blue-soft)' : undefined,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold">{p.name}</div>
                    <div className="text-[11px] uppercase font-semibold" style={{ color: 'var(--sp-text-muted)' }}>
                      {p.orgType.replace('_', ' ')} · {p.zone}
                    </div>
                  </div>
                  <VerificationBadge status={p.verificationStatus} />
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono" style={{ color: 'var(--sp-text-secondary)' }}>
                  <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{p.distanceKm.toFixed(1)} km</span>
                  <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{p.avgResponseMin}m avg</span>
                  <span className="inline-flex items-center gap-1"><Package className="w-3.5 h-3.5" />{p.availablePartCount} SKUs</span>
                  <span className="inline-flex items-center gap-1" style={{ color: 'var(--sp-emerald-text)' }}><ShieldCheck className="w-3.5 h-3.5" />{p.reliability.score}/100 {p.reliability.isProvisional ? '(Prov.)' : ''}</span>
                </div>
                <div className="pt-1 flex justify-end">
                  <Link
                    to={`/store/${p.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-[11px] font-bold underline"
                    style={{ color: 'var(--sp-blue-text)' }}
                  >
                    <Store className="w-3 h-3" /> Visit Storefront
                  </Link>
                </div>
              </button>
            ))}
          </div>

          <div className="xl:col-span-7 xl:sticky xl:top-20">
            <ClusterMap
              mode="organisations"
              centerLat={originLat}
              centerLng={originLng}
              centerLabel={organisation?.address || 'Origin'}
              radiusKm={15}
              organisations={partners}
              selectedOrgId={selectedOrgId}
              onSelectOrg={(id) => setSelectedOrgId(id)}
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {partners.map((p) => (
            <div key={p.id} className="sp-card rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold">{p.name}</h2>
                  <p className="text-xs" style={{ color: 'var(--sp-text-muted)' }}>
                    {p.orgType.replace('_', ' ')} · {p.address}
                  </p>
                </div>
                <VerificationBadge status={p.verificationStatus} />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t text-xs font-mono" style={{ borderColor: 'var(--sp-border)' }}>
                <span>Distance: <strong>{p.distanceKm.toFixed(1)} km</strong></span>
                <span>Avg Reply: <strong>{p.avgResponseMin} min</strong></span>
                <span>Parts: <strong>{p.availablePartCount}</strong></span>
                <span>Reliability: <strong>{p.reliability.score}/100</strong></span>
              </div>
              <Link to={`/store/${p.id}`} className="inline-flex items-center gap-1 text-xs font-bold underline" style={{ color: 'var(--sp-blue-text)' }}>
                <Store className="w-3.5 h-3.5" /> Open Storefront
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
