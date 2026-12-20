import { Link, useNavigate } from 'react-router-dom';
import { Heart, MapPin, Send, ShieldCheck, Store, X } from 'lucide-react';
import { CATEGORY_IMAGES } from '../../data/seedData';
import { getPartImages } from '../../lib/partImages';
import { formatInr, formatRelativeTime } from '../../lib/format';
import { ConditionBadge, FreshnessBadge, MatchLabelBadge } from '../ui/Badges';
import { ImageGallery } from './ImageGallery';
import { useSparePulse } from '../../context/SparePulseContext';
import type { RankedMatch } from '../../types';

export function ProductDetailModal({
  match,
  onClose,
}: {
  match: RankedMatch;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { wishlists, toggleWishlist, user } = useSparePulse();
  const { item } = match;
  const saved = wishlists.some((w) => w.inventoryItemId === item.id);
  const avail = Math.max(0, item.quantity - item.reservedQty);

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <div className="sp-card-elevated rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto overflow-x-hidden">
        <div className="relative">
          <ImageGallery
            images={getPartImages(item, CATEGORY_IMAGES)}
            alt={item.partName}
            heightClass="h-56"
            showThumbnails
          />
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-900/80 text-white flex items-center justify-center cursor-pointer z-10"
            aria-label="Close details"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 z-10">
            <MatchLabelBadge label={match.matchLabel} />
            <FreshnessBadge state={match.freshness} />
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold">{item.partName}</h2>
              <div className="font-mono text-xs mt-0.5" style={{ color: 'var(--sp-text-muted)' }}>
                {item.partNumber || 'No P/N'} · {item.brand} · {item.category}
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-xl font-extrabold">{formatInr(item.unitPrice)}</div>
              <div className="text-xs font-mono" style={{ color: 'var(--sp-text-muted)' }}>{avail} / {item.quantity} available</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <ConditionBadge condition={item.condition} />
            {item.dimensions && (
              <span className="font-mono px-2 py-0.5 rounded border font-semibold" style={{ borderColor: 'var(--sp-border-strong)' }}>
                {item.dimensions}
              </span>
            )}
            {item.hsnCode && (
              <span className="font-mono px-2 py-0.5 rounded border text-[11px]" style={{ borderColor: 'var(--sp-border)', color: 'var(--sp-text-secondary)' }}>
                HSN {item.hsnCode}
              </span>
            )}
            {item.moq !== undefined && (
              <span className="font-mono px-2 py-0.5 rounded border text-[11px]" style={{ borderColor: 'var(--sp-border)', color: 'var(--sp-text-secondary)' }}>
                MOQ {item.moq}
              </span>
            )}
            <span className="inline-flex items-center gap-1 font-mono" style={{ color: 'var(--sp-text-secondary)' }}>
              <MapPin className="w-3.5 h-3.5" /> {match.distanceKm.toFixed(1)} km (~{match.etaMin} min)
            </span>
          </div>
          {item.tags && item.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <span key={tag} className="text-[10px] font-mono px-2 py-0.5 rounded-full" style={{ backgroundColor: 'var(--sp-surface-subtle)', color: 'var(--sp-text-muted)' }}>
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {item.description && (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-text-secondary)' }}>
              {item.description}
            </p>
          )}

          {(item.warranty || item.qualityNotes) && (
            <div className="rounded-xl p-3 border text-xs space-y-1" style={{ backgroundColor: 'var(--sp-emerald-soft)', borderColor: 'var(--sp-emerald)', color: 'var(--sp-emerald-text)' }}>
              {item.warranty && (
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> Warranty: {item.warranty}
                </div>
              )}
              {item.qualityNotes && <div>Quality Notes: {item.qualityNotes}</div>}
            </div>
          )}

          {Object.keys(item.specs || {}).length > 0 && (
            <div className="rounded-xl border overflow-hidden" style={{ borderColor: 'var(--sp-border)' }}>
              <table className="w-full text-xs text-left">
                <tbody>
                  {Object.entries(item.specs).map(([k, v]) => (
                    <tr key={k} className="border-b last:border-b-0" style={{ borderColor: 'var(--sp-border)' }}>
                      <td className="py-2 px-3 font-semibold" style={{ backgroundColor: 'var(--sp-surface-subtle)', color: 'var(--sp-text-muted)' }}>{k}</td>
                      <td className="py-2 px-3 font-mono font-bold">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
            Last confirmed: <strong>{formatRelativeTime(item.last_confirmed_at)}</strong> · Supplier:{' '}
            <Link to={`/store/${item.orgId}`} onClick={onClose} className="font-bold underline" style={{ color: 'var(--sp-blue-text)' }}>
              {item.supplierName}
            </Link>
          </div>

          <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--sp-border)' }}>
            <div className="flex items-center gap-2">
              <Link
                to={`/store/${item.orgId}`}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold"
                style={{ borderColor: 'var(--sp-border-strong)' }}
              >
                <Store className="w-3.5 h-3.5" /> View Shop
              </Link>
              {user?.role === 'factory' && (
                <button
                  type="button"
                  onClick={() => void toggleWishlist(item.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer"
                  style={{ borderColor: 'var(--sp-border-strong)' }}
                >
                  <Heart className={`w-3.5 h-3.5 ${saved ? 'fill-red-500 text-red-500' : ''}`} />
                  {saved ? 'Saved' : 'Wishlist'}
                </button>
              )}
            </div>

            {user?.role === 'factory' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/request/urgent', {
                    state: { partName: item.partName, partNumber: item.partNumber, category: item.category },
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold text-white cursor-pointer"
                style={{ backgroundColor: match.freshness === 'Recently Confirmed' ? 'var(--sp-emerald)' : 'var(--sp-orange)' }}
              >
                <Send className="w-3.5 h-3.5" />
                {match.freshness === 'Recently Confirmed' ? 'Request Order' : 'Request Confirm'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
