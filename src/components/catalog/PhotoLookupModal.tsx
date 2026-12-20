import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Camera, Columns3, MapPin, Send, ShieldAlert, Sparkles, X } from 'lucide-react';
import { CATEGORY_IMAGES } from '../../data/seedData';
import { getPartImages } from '../../lib/partImages';
import { formatInr } from '../../lib/format';
import { ImageGallery } from './ImageGallery';
import { FreshnessBadge, MatchLabelBadge } from '../ui/Badges';
import type { SuggestedAngleSlot } from '../../services/aiService';
import type { RankedMatch } from '../../types';

export interface PhotoLookupBundle {
  queryLabel: string;
  previewUrl?: string;
  confidenceBanner: string;
  source: 'gemini' | 'demo_parser';
  suggestedAngles?: SuggestedAngleSlot[];
  candidates: RankedMatch[];
}

export function PhotoLookupModal({
  bundle,
  onClose,
  onCompare,
}: {
  bundle: PhotoLookupBundle;
  onClose: () => void;
  onCompare?: (itemId: string) => void;
}) {
  const navigate = useNavigate();
  const [verifiedAck, setVerifiedAck] = useState(false);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="photo-lookup-title" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65">
      <div className="sp-card-elevated rounded-2xl max-w-5xl w-full max-h-[92vh] overflow-y-auto">
        <div className="px-6 py-4 border-b flex items-center justify-between gap-3 sticky top-0 z-10" style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-border)' }}>
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--sp-blue-soft)', color: 'var(--sp-blue-text)' }}>
              <Camera className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 id="photo-lookup-title" className="text-base font-extrabold truncate">
                Photo Lookup Matches ({bundle.candidates.length} Candidates)
              </h2>
              <p className="text-[11px] truncate" style={{ color: 'var(--sp-text-muted)' }}>
                Source: {bundle.source === 'gemini' ? 'Gemini Vision AI' : 'Demo Vision Pipeline'} · {bundle.queryLabel}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg cursor-pointer hover:opacity-75" aria-label="Close photo lookup">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Uploaded preview + NON-DISMISSIBLE verification callout */}
          <div className="rounded-2xl border-2 p-4 flex flex-col sm:flex-row gap-4 items-start" style={{ borderColor: 'var(--sp-urgent)', backgroundColor: 'var(--sp-urgent-soft)' }}>
            {bundle.previewUrl && (
              <img
                src={bundle.previewUrl}
                alt="Uploaded part photo"
                className="w-24 h-24 rounded-xl object-cover border shrink-0"
                style={{ borderColor: 'var(--sp-urgent)' }}
              />
            )}
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide" style={{ color: 'var(--sp-urgent-text)' }}>
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Mandatory Engineering Verification (Cannot Be Dismissed)</span>
              </div>
              <p className="text-xs font-semibold leading-relaxed" style={{ color: 'var(--sp-urgent-text)' }}>
                {bundle.confidenceBanner}
              </p>
              <label className="inline-flex items-start gap-2 text-xs font-bold cursor-pointer pt-1" style={{ color: 'var(--sp-text)' }}>
                <input
                  type="checkbox"
                  checked={verifiedAck}
                  onChange={(e) => setVerifiedAck(e.target.checked)}
                  className="mt-0.5 accent-emerald-600"
                />
                <span>
                  I will verify the etched part marking, bore/OD/width dimensions, and seal/shield type before installing or dispatching.
                </span>
              </label>
            </div>
          </div>

          {/* Suggested follow-up photo angles */}
          {bundle.suggestedAngles && bundle.suggestedAngles.length > 0 && (
            <div className="rounded-xl border p-3.5 space-y-2" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}>
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide" style={{ color: 'var(--sp-blue-text)' }}>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Recommended Additional Angles to Confirm Exact Fit</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {bundle.suggestedAngles.map((slot) => (
                  <div key={slot.angle} className="rounded-lg border p-2.5 text-[11px]" style={{ borderColor: 'var(--sp-border-strong)', backgroundColor: 'var(--sp-surface)' }}>
                    <div className="font-bold">{slot.label}</div>
                    <div className="text-[10px] mt-0.5" style={{ color: 'var(--sp-text-muted)' }}>{slot.reason}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Multi-candidate side-by-side grid */}
          {bundle.candidates.length === 0 ? (
            <div className="sp-card rounded-2xl p-10 text-center text-xs space-y-2" style={{ color: 'var(--sp-text-muted)' }}>
              <AlertTriangle className="w-7 h-7 mx-auto opacity-60" />
              <p className="font-bold">No suitable available match found in real-time inventory.</p>
              <p>Try widening the radius or raising an open SOS request so suppliers can respond.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {bundle.candidates.map((m) => {
                const imgs = getPartImages(m.item, CATEGORY_IMAGES);
                const avail = Math.max(0, m.item.quantity - m.item.reservedQty);
                return (
                  <article key={m.item.id} className="sp-card rounded-2xl overflow-hidden flex flex-col justify-between">
                    <div>
                      <ImageGallery
                        images={imgs}
                        alt={m.item.partName}
                        heightClass="h-36"
                        compact
                        showThumbnails
                      />
                      <div className="p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <MatchLabelBadge label={m.matchLabel} />
                          <span className="font-mono text-[11px] font-extrabold">{m.score.totalScore}/100</span>
                        </div>
                        <h3 className="text-sm font-extrabold leading-snug">{m.item.partName}</h3>
                        <div className="font-mono text-[11px]" style={{ color: 'var(--sp-text-muted)' }}>
                          {m.item.partNumber}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {m.item.dimensions && (
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--sp-border-strong)', backgroundColor: 'var(--sp-surface-subtle)' }}>
                              {m.item.dimensions}
                            </span>
                          )}
                          <FreshnessBadge state={m.freshness} />
                        </div>
                        <div className="text-xs flex items-center justify-between pt-1">
                          <span className="truncate font-semibold">{m.item.supplierName}</span>
                          <span className="font-mono font-extrabold">{formatInr(m.item.unitPrice)}</span>
                        </div>
                        <div className="text-[11px] font-mono flex items-center justify-between" style={{ color: 'var(--sp-text-muted)' }}>
                          <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" />{m.distanceKm.toFixed(1)} km</span>
                          <span>{avail} avail</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-3 border-t flex items-center gap-2" style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}>
                      {onCompare && (
                        <button
                          type="button"
                          onClick={() => onCompare(m.item.id)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-bold cursor-pointer shrink-0"
                          style={{ borderColor: 'var(--sp-border-strong)', backgroundColor: 'var(--sp-surface)', color: 'var(--sp-text)' }}
                        >
                          <Columns3 className="w-3.5 h-3.5" /> Compare
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!verifiedAck}
                        onClick={() => {
                          onClose();
                          navigate('/request/urgent', {
                            state: {
                              partName: m.item.partName,
                              partNumber: m.item.partNumber,
                              category: m.item.category,
                            },
                          });
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        style={{ backgroundColor: m.freshness === 'Recently Confirmed' ? 'var(--sp-emerald)' : 'var(--sp-orange)' }}
                      >
                        <Send className="w-3.5 h-3.5" />
                        {verifiedAck ? 'Reserve / Raise SOS' : 'Acknowledge Check First'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
