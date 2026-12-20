import { useState } from 'react';
import { BellRing, CheckCircle2, ExternalLink, MapPin, ShoppingBag, Timer, X, XCircle } from 'lucide-react';
import { useSparePulse } from '../context/SparePulseContext';
import { haversineKm } from '../lib/ranking';
import { useCountdown } from '../hooks/useCountdown';
import { RequestStatusBadge, UrgencyBadge } from '../components/ui/Badges';
import type { ConfirmationDecision, PartCondition, SpareRequest } from '../types';

function AlertCard({
  req,
  myLat,
  myLng,
  alreadyAcceptedByMe,
  onOpenAction,
  onDecline,
}: {
  req: SpareRequest;
  myLat: number;
  myLng: number;
  alreadyAcceptedByMe: boolean;
  onOpenAction: (req: SpareRequest, decision: ConfirmationDecision) => void;
  onDecline: (req: SpareRequest) => void;
}) {
  const cd = useCountdown(req.expiresAt);
  const distKm = haversineKm(myLat, myLng, req.lat, req.lng);
  const isActionable =
    !alreadyAcceptedByMe &&
    !cd.isExpired &&
    (req.status === 'Open' || req.status === 'Supplier Notified' || req.status === 'Escalated');

  return (
    <article
      className="sp-card rounded-2xl p-5 space-y-4"
      style={{
        borderColor:
          req.urgency === 'Critical — Line Stopped' && isActionable
            ? 'var(--sp-urgent)'
            : 'var(--sp-border)',
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {isActionable && (
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping inline-block" aria-hidden="true" />
            )}
            <UrgencyBadge urgency={req.urgency} />
            <RequestStatusBadge status={req.status} />
            <span
              className="text-[10px] font-bold uppercase px-2 py-0.5 rounded"
              style={{
                backgroundColor:
                  req.exchangeMode === 'borrow_replace' ? 'var(--sp-blue-soft)' : 'var(--sp-surface-subtle)',
                color:
                  req.exchangeMode === 'borrow_replace' ? 'var(--sp-blue-text)' : 'var(--sp-text-secondary)',
              }}
            >
              {req.exchangeMode === 'borrow_replace' ? 'Borrow & Replace Tomorrow' : 'Buy Now'}
            </span>
          </div>

          <h2 className="text-base font-extrabold">
            {req.partName}{' '}
            <span className="font-mono text-xs font-semibold" style={{ color: 'var(--sp-blue-text)' }}>
              ({req.partNumber || 'No P/N'})
            </span>
          </h2>
          <p className="text-xs flex flex-wrap items-center gap-x-3 gap-y-1" style={{ color: 'var(--sp-text-secondary)' }}>
            <strong>{req.factoryName}</strong>
            <span className="font-mono inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {distKm.toFixed(1)} km away
            </span>
            <span className="font-mono">
              Need: <strong>{req.quantity} unit(s)</strong>
            </span>
          </p>
          {/* Snapshotted Factory Delivery Address + Open on Map */}
          <div
            className="rounded-lg px-3 py-2 border text-[11px] flex flex-wrap items-center justify-between gap-2"
            style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border)' }}
          >
            <div className="min-w-0">
              <div className="font-semibold">
                {req.deliveryAddress
                  ? `${req.deliveryAddress.plotStreet}, ${req.deliveryAddress.area}, ${req.deliveryAddress.city} ${req.deliveryAddress.pin}`
                  : req.locationLabel}
              </div>
              {req.deliveryAddress?.gateNotes && (
                <div style={{ color: 'var(--sp-text-muted)' }}>
                  Gate / Dock: {req.deliveryAddress.gateNotes}
                </div>
              )}
            </div>
            <a
              href={`https://www.openstreetmap.org/?mlat=${req.lat}&mlon=${req.lng}#map=16/${req.lat}/${req.lng}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-bold underline shrink-0"
              style={{ color: 'var(--sp-blue-text)' }}
            >
              <ExternalLink className="w-3 h-3" />
              Open on Map
            </a>
          </div>
          {req.notes && (
            <p className="text-[11px] italic" style={{ color: 'var(--sp-text-muted)' }}>
              “{req.notes}”
            </p>
          )}
        </div>

        <div
          className="rounded-xl px-3.5 py-2 border text-right font-mono shrink-0"
          style={{
            backgroundColor: cd.isUrgent || cd.isExpired ? 'var(--sp-urgent-soft)' : 'var(--sp-surface-subtle)',
            borderColor: cd.isUrgent || cd.isExpired ? 'var(--sp-urgent)' : 'var(--sp-border)',
            color: cd.isUrgent || cd.isExpired ? 'var(--sp-urgent-text)' : 'var(--sp-text)',
          }}
        >
          <div className="text-[10px] font-sans font-bold uppercase flex items-center gap-1 justify-end">
            <Timer className="w-3 h-3" />
            {cd.isExpired ? 'Expired' : 'Countdown'}
          </div>
          <div className="text-lg font-extrabold">{cd.isExpired ? '00:00' : cd.formatted}</div>
        </div>
      </div>

      <div className="pt-3 border-t flex flex-wrap items-center justify-end gap-2" style={{ borderColor: 'var(--sp-border)' }}>
        {alreadyAcceptedByMe ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--sp-emerald-text)' }}>
            <CheckCircle2 className="w-4 h-4" />
            Accepted by your organisation (double-confirmation locked)
          </span>
        ) : isActionable ? (
          <>
            <button
              type="button"
              onClick={() => onOpenAction(req, 'accepted_pickup')}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold text-white cursor-pointer hover:opacity-95"
              style={{ backgroundColor: 'var(--sp-emerald)' }}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Accept &amp; Ready for Pickup
            </button>
            <button
              type="button"
              onClick={() => onOpenAction(req, 'sell_now')}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold text-white cursor-pointer hover:opacity-95"
              style={{ backgroundColor: 'var(--sp-blue)' }}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Sell Now
            </button>
            <button
              type="button"
              onClick={() => onDecline(req)}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold cursor-pointer hover:opacity-85"
              style={{ borderColor: 'var(--sp-border-strong)', backgroundColor: 'var(--sp-surface-subtle)' }}
            >
              <XCircle className="w-3.5 h-3.5" />
              Decline / Unavailable
            </button>
          </>
        ) : (
          <span className="text-xs" style={{ color: 'var(--sp-text-muted)' }}>
            Status: {req.status}
          </span>
        )}
      </div>
    </article>
  );
}

export function IncomingAlertsPage() {
  const { user, organisation, requests, inventory, submitConfirmation, pushToast } = useSparePulse();
  const [modalReq, setModalReq] = useState<SpareRequest | null>(null);
  const [decision, setDecision] = useState<ConfirmationDecision>('accepted_pickup');
  const [confirmedQty, setConfirmedQty] = useState(1);
  const [quotedPrice, setQuotedPrice] = useState('420');
  const [condition, setCondition] = useState<PartCondition>('New');
  const [etaMin, setEtaMin] = useState('15');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const myLat = organisation?.lat ?? 21.1128;
  const myLng = organisation?.lng ?? 78.9781;

  const openModal = (req: SpareRequest, d: ConfirmationDecision) => {
    setModalReq(req);
    setDecision(d);
    setConfirmedQty(req.quantity);
    const inv = inventory.find(
      (i) => i.orgId === user?.orgId && req.partNumber && i.partNumber.toUpperCase() === req.partNumber.toUpperCase()
    );
    setQuotedPrice(inv ? String(inv.unitPrice) : '');
    setCondition(inv?.condition || 'New');
    setEtaMin('15');
    setNote('');
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalReq) return;
    setBusy(true);
    try {
      const matchedItem = inventory.find(
        (i) => i.orgId === user?.orgId && modalReq.partNumber && i.partNumber.toUpperCase() === modalReq.partNumber.toUpperCase()
      );
      await submitConfirmation({
        requestId: modalReq.id,
        decision,
        confirmedQty: Math.max(0, confirmedQty),
        quotedPrice: quotedPrice ? Number(quotedPrice) : null,
        condition,
        etaMin: etaMin ? Number(etaMin) : null,
        note,
        inventoryItemId: matchedItem?.id || null,
      });
      setModalReq(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Confirmation failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDecline = async (req: SpareRequest) => {
    try {
      await submitConfirmation({
        requestId: req.id,
        decision: 'declined',
        confirmedQty: 0,
        quotedPrice: null,
        condition: 'New',
        etaMin: null,
        note: 'Marked unavailable by supplier.',
      });
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Decline failed.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight flex items-center gap-2">
            <BellRing className="w-5 h-5" style={{ color: 'var(--sp-urgent)' }} />
            Incoming Emergency Alerts
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--sp-text-muted)' }}>
            Real-time queue via Firestore <code>onSnapshot</code> / cross-tab BroadcastChannel. Confirming updates <code>last_confirmed_at</code> safely.
          </p>
        </div>
      </div>

      {requests.length === 0 ? (
        <div className="sp-card rounded-2xl p-10 text-center text-xs" style={{ color: 'var(--sp-text-muted)' }}>
          No incoming emergency requests right now.
        </div>
      ) : (
        <div className="space-y-3.5">
          {requests.map((req) => (
            <AlertCard
              key={req.id}
              req={req}
              myLat={myLat}
              myLng={myLng}
              alreadyAcceptedByMe={req.status === 'Accepted' && req.acceptedSupplierOrgId === user?.orgId}
              onOpenAction={openModal}
              onDecline={handleDecline}
            />
          ))}
        </div>
      )}

      {modalReq && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <form onSubmit={handleConfirm} className="sp-card-elevated rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">
                {decision === 'sell_now' ? 'Confirm Sell Now Offer' : 'Accept & Ready for Pickup'}
              </h3>
              <button type="button" onClick={() => setModalReq(null)} className="cursor-pointer" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs" style={{ color: 'var(--sp-text-muted)' }}>
              {modalReq.partName} · Requested {modalReq.quantity} unit(s) by {modalReq.factoryName}
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Exact Qty</label>
                <input required type="number" min={1} value={confirmedQty} onChange={(e) => setConfirmedQty(Math.max(1, Number(e.target.value) || 1))} className="w-full rounded-lg border px-2.5 py-2 text-sm font-mono" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Unit Price (₹)</label>
                <input type="number" min={0} value={quotedPrice} onChange={(e) => setQuotedPrice(e.target.value)} className="w-full rounded-lg border px-2.5 py-2 text-sm font-mono" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">ETA (min)</label>
                <input type="number" min={1} value={etaMin} onChange={(e) => setEtaMin(e.target.value)} className="w-full rounded-lg border px-2.5 py-2 text-sm font-mono" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Condition</label>
              <select value={condition} onChange={(e) => setCondition(e.target.value as PartCondition)} className="w-full rounded-lg border px-3 py-2 text-sm" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }}>
                <option value="New">New</option>
                <option value="Refurbished">Refurbished</option>
                <option value="Unused Surplus">Unused Surplus</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Pickup / Dispatch Note</label>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ready at counter E-14" className="w-full rounded-lg border px-3 py-2 text-sm" style={{ backgroundColor: 'var(--sp-surface-subtle)', borderColor: 'var(--sp-border-strong)', color: 'var(--sp-text)' }} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalReq(null)} className="rounded-lg border px-4 py-2 text-xs font-bold cursor-pointer" style={{ borderColor: 'var(--sp-border-strong)' }}>Cancel</button>
              <button type="submit" disabled={busy} className="rounded-lg px-4 py-2 text-xs font-bold text-white cursor-pointer" style={{ backgroundColor: decision === 'sell_now' ? 'var(--sp-blue)' : 'var(--sp-emerald)' }}>
                {busy ? 'Confirming...' : 'Confirm Availability'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
