import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Clock,
  Heart,
  MapPin,
  Package,
  Send,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { useSparePulse } from '../context/SparePulseContext';
import { CATEGORY_IMAGES, MIDC_ZONE_PRESETS } from '../data/seedData';
import { computeSupplierReliability } from '../lib/reliability';
import { haversineKm } from '../lib/ranking';
import { formatInr, formatRelativeTime } from '../lib/format';
import { ConditionBadge, FreshnessBadge, VerificationBadge } from '../components/ui/Badges';
import { ClusterMap } from '../components/map/ClusterMap';

export function StorefrontPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const navigate = useNavigate();
  const {
    user,
    organisation,
    organisations,
    inventory,
    confirmations,
    requests,
    wishlists,
    toggleWishlist,
  } = useSparePulse();

  const shop = organisations.find((o) => o.id === orgId);
  const originLat = organisation?.lat ?? MIDC_ZONE_PRESETS[0].lat;
  const originLng = organisation?.lng ?? MIDC_ZONE_PRESETS[0].lng;

  const shopItems = useMemo(
    () => inventory.filter((i) => i.orgId === orgId && !i.archived && !i.paused),
    [inventory, orgId]
  );

  const reliability = useMemo(
    () =>
      orgId
        ? computeSupplierReliability(orgId, inventory, confirmations, requests)
        : null,
    [orgId, inventory, confirmations, requests]
  );

  if (!shop) {
    return (
      <div className="sp-card rounded-2xl p-10 text-center space-y-3">
        <Store className="w-8 h-8 mx-auto" style={{ color: 'var(--sp-text-muted)' }} />
        <h1 className="text-base font-extrabold">Supplier Storefront Not Found</h1>
        <Link to="/overview" className="text-xs font-bold underline" style={{ color: 'var(--sp-blue-text)' }}>
          Back to Overview
        </Link>
      </div>
    );
  }

  const distKm = haversineKm(originLat, originLng, shop.lat, shop.lng);

  return (
    <div className="space-y-6">
      <Link to={user?.role === 'factory' ? '/request/network' : '/overview'} className="inline-flex items-center gap-1.5 text-xs font-bold hover:opacity-80" style={{ color: 'var(--sp-blue-text)' }}>
        <ArrowLeft className="w-3.5 h-3.5" /> Back
      </Link>

      {/* Storefront Header Banner */}
      <section className="sp-card rounded-2xl overflow-hidden">
        <div
          className="px-6 py-6 text-white"
          style={{ background: 'linear-gradient(120deg, #0F172A 0%, #1E3A8A 65%, #065F46 100%)' }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white/15">
                  <Store className="w-3 h-3" /> {shop.orgType.replace('_', ' ')} Digital Storefront
                </span>
                <VerificationBadge status={shop.verificationStatus} />
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight">{shop.name}</h1>
              {shop.tagline && <p className="text-sm text-slate-200">{shop.tagline}</p>}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {shop.zone}, {shop.city} ({distKm.toFixed(1)} km away)
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> {shop.workingHours || 'Mon–Sat · Business Hours'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Package className="w-3.5 h-3.5" /> {shopItems.length} active SKU(s)
                </span>
              </div>
            </div>

            {reliability && (
              <div className="rounded-xl bg-white/10 backdrop-blur border border-white/20 p-4 min-w-[210px] space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-200">
                  <span>Stock Reliability</span>
                  <span className="font-mono font-extrabold text-base text-emerald-300">
                    {reliability.score}/100
                  </span>
                </div>
                <div className="text-[11px] font-bold flex items-center gap-1">
                  <BadgeCheck className="w-3.5 h-3.5 text-emerald-300" />
                  {reliability.label}
                </div>
                <div className="text-[10px] text-slate-300 font-mono">
                  Fresh {reliability.freshnessRatePct}% · Fulfil {reliability.fulfilmentRatePct}% · {reliability.totalConfirmations} conf.
                </div>
                {reliability.isProvisional && (
                  <div className="text-[10px] text-amber-300">
                    Provisional score (&lt; 3 live confirmations)
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 space-y-4">
          <h2 className="text-base font-extrabold">Active Listings ({shopItems.length})</h2>
          {shopItems.length === 0 ? (
            <div className="sp-card rounded-2xl p-8 text-center text-xs" style={{ color: 'var(--sp-text-muted)' }}>
              This supplier currently has no active catalog listings.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {shopItems.map((item) => {
                const avail = Math.max(0, item.quantity - item.reservedQty);
                const saved = wishlists.some((w) => w.inventoryItemId === item.id);
                return (
                  <article key={item.id} className="sp-card rounded-2xl overflow-hidden flex flex-col justify-between">
                    <div>
                      <div className="relative h-32">
                        <img src={CATEGORY_IMAGES[item.category]} alt={item.partName} className="w-full h-full object-cover" />
                        {user?.role === 'factory' && (
                          <button
                            type="button"
                            onClick={() => void toggleWishlist(item.id)}
                            className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-900/75 text-white cursor-pointer"
                            aria-label="Toggle wishlist"
                          >
                            <Heart className={`w-3.5 h-3.5 ${saved ? 'fill-red-500 text-red-500' : ''}`} />
                          </button>
                        )}
                      </div>
                      <div className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold leading-snug">{item.partName}</h3>
                            <p className="font-mono text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>{item.partNumber}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-mono text-sm font-extrabold">{formatInr(item.unitPrice)}</div>
                            <div className="text-[10px] font-mono" style={{ color: 'var(--sp-text-muted)' }}>{avail} avail</div>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {item.dimensions && (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--sp-border-strong)' }}>{item.dimensions}</span>
                          )}
                          <ConditionBadge condition={item.condition} />
                          <FreshnessBadge state={item.freshness} />
                        </div>
                        {item.warranty && (
                          <div className="text-[10px] inline-flex items-center gap-1" style={{ color: 'var(--sp-emerald-text)' }}>
                            <ShieldCheck className="w-3 h-3" /> {item.warranty}
                          </div>
                        )}
                        <div className="text-[10px]" style={{ color: 'var(--sp-text-muted)' }}>
                          Confirmed: {formatRelativeTime(item.last_confirmed_at)}
                        </div>
                      </div>
                    </div>
                    {user?.role === 'factory' && (
                      <div className="px-4 py-2.5 border-t flex justify-end" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}>
                        <button
                          type="button"
                          onClick={() =>
                            navigate('/request/urgent', {
                              state: { partName: item.partName, partNumber: item.partNumber, category: item.category },
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                          style={{ backgroundColor: item.freshness === 'Recently Confirmed' ? 'var(--sp-emerald)' : 'var(--sp-orange)' }}
                        >
                          <Send className="w-3 h-3" />
                          {item.freshness === 'Recently Confirmed' ? 'Request Order' : 'Request Confirm'}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <div className="xl:col-span-4 xl:sticky xl:top-20">
          <ClusterMap
            mode="organisations"
            centerLat={originLat}
            centerLng={originLng}
            centerLabel={organisation?.zone || 'Your location'}
            radiusKm={Math.max(10, Math.ceil(distKm + 2))}
            organisations={[shop]}
            selectedOrgId={shop.id}
            onSelectOrg={() => {}}
            heightClass="h-80"
          />
        </div>
      </div>
    </div>
  );
}
