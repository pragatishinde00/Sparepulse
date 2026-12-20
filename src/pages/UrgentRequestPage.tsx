import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  MessageCircle,
  Phone,
  Send,
  Siren,
  Timer,
} from 'lucide-react';
import { useSparePulse } from '../context/SparePulseContext';
import { MIDC_ZONE_PRESETS, PART_CATEGORIES } from '../data/seedData';
import { useCountdown } from '../hooks/useCountdown';
import { RequestStatusBadge, UrgencyBadge } from '../components/ui/Badges';
import { MapPinPicker } from '../components/map/MapPinPicker';
import type { ExchangeMode, PartCategory, RequestStatus, SpareRequest, UrgencyLevel } from '../types';

const PIPELINE: RequestStatus[] = [
  'Open',
  'Supplier Notified',
  'Accepted',
  'In Transit',
  'Delivered',
  'Completed',
];

function RequestCard({ req }: { req: SpareRequest }) {
  const {
    revealedContacts,
    revealContact,
    escalateRequest,
    updateRequestStatus,
    updateBorrowReturnStatus,
    organisations,
  } = useSparePulse();
  const cd = useCountdown(req.expiresAt);
  const targetOrgId = req.acceptedSupplierOrgId || req.notifiedSupplierOrgIds[0];
  const targetOrg = organisations.find((o) => o.id === targetOrgId);
  const contact = targetOrgId ? revealedContacts[targetOrgId] : undefined;
  const activeStep = Math.max(0, PIPELINE.indexOf(req.status));
  const isWaiting = req.status === 'Open' || req.status === 'Supplier Notified' || req.status === 'Escalated';

  return (
    <article className="sp-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <UrgencyBadge urgency={req.urgency} />
            <RequestStatusBadge status={req.status} />
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded" style={{ backgroundColor: req.exchangeMode === 'borrow_replace' ? 'var(--sp-blue-soft)' : 'var(--sp-surface-subtle)', color: req.exchangeMode === 'borrow_replace' ? 'var(--sp-blue-text)' : 'var(--sp-text-secondary)' }}>
              {req.exchangeMode === 'borrow_replace' ? 'Borrow & Replace Tomorrow' : 'Buy Now'}
            </span>
          </div>
          <h3 className="text-base font-extrabold">{req.partName}</h3>
          <p className="text-xs font-mono" style={{ color: 'var(--sp-text-muted)' }}>
            {req.partNumber || 'No P/N'} · Qty {req.quantity} · {req.locationLabel}
          </p>
        </div>

        {isWaiting && (
          <div
            className="rounded-xl px-3 py-2 border text-right font-mono"
            style={{
              backgroundColor: cd.isExpired || cd.isUrgent ? 'var(--sp-urgent-soft)' : 'var(--sp-surface-subtle)',
              borderColor: cd.isExpired || cd.isUrgent ? 'var(--sp-urgent)' : 'var(--sp-border)',
              color: cd.isExpired || cd.isUrgent ? 'var(--sp-urgent-text)' : 'var(--sp-text)',
            }}
          >
            <div className="text-[10px] uppercase font-sans font-bold flex items-center gap-1 justify-end">
              <Timer className="w-3 h-3" />
              {cd.isExpired ? 'Handshake Expired' : '15-Min Handshake'}
            </div>
            <div className="text-lg font-extrabold">{cd.isExpired ? '00:00' : cd.formatted}</div>
          </div>
        )}
      </div>

      {/* Status Stepper */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1">
        {PIPELINE.map((st, idx) => (
          <div key={st} className="flex items-center gap-1 shrink-0">
            <span
              className="px-2 py-1 rounded-md text-[10px] font-bold"
              style={{
                backgroundColor: idx <= activeStep ? 'var(--sp-emerald-soft)' : 'var(--sp-surface-subtle)',
                color: idx <= activeStep ? 'var(--sp-emerald-text)' : 'var(--sp-text-muted)',
              }}
            >
              {st}
            </span>
            {idx < PIPELINE.length - 1 && <span className="text-[10px] opacity-40">→</span>}
          </div>
        ))}
      </div>

      {/* Borrow & Replace Return / Overdue Lifecycle Strip */}
      {req.exchangeMode === 'borrow_replace' && req.borrowReturnStatus && (
        <div
          className="rounded-xl px-3.5 py-2.5 border text-xs flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor:
              req.borrowReturnStatus === 'overdue'
                ? 'var(--sp-urgent-soft)'
                : req.borrowReturnStatus === 'completed'
                  ? 'var(--sp-emerald-soft)'
                  : 'var(--sp-blue-soft)',
            borderColor:
              req.borrowReturnStatus === 'overdue'
                ? 'var(--sp-urgent)'
                : req.borrowReturnStatus === 'completed'
                  ? 'var(--sp-emerald)'
                  : 'var(--sp-blue)',
          }}
        >
          <div>
            <strong>Borrow &amp; Replace Return Status:</strong>{' '}
            <span className="uppercase font-mono font-bold">{req.borrowReturnStatus.replace('_', ' ')}</span>
            {req.borrowReturnDate && (
              <span className="ml-2 font-mono text-[11px] opacity-80">
                Agreed Return: {new Date(req.borrowReturnDate).toLocaleDateString('en-IN')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {req.borrowReturnStatus === 'pending_return' && (
              <button
                type="button"
                onClick={() => void updateBorrowReturnStatus(req.id, 'returned')}
                className="rounded-md px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--sp-blue)' }}
              >
                Mark Returned
              </button>
            )}
            {req.borrowReturnStatus === 'returned' && (
              <button
                type="button"
                onClick={() => void updateBorrowReturnStatus(req.id, 'completed')}
                className="rounded-md px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--sp-emerald)' }}
              >
                Confirm Completion
              </button>
            )}
          </div>
        </div>
      )}

      {/* Gated Contact Strip + Escalation Fallback */}
      <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--sp-border)' }}>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {targetOrgId && !contact && (
            <button
              type="button"
              onClick={() => revealContact(targetOrgId, req.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-bold cursor-pointer"
              style={{ borderColor: 'var(--sp-border-strong)', backgroundColor: 'var(--sp-surface-subtle)' }}
            >
              <Lock className="w-3.5 h-3.5" />
              Unlock Contact ({targetOrg?.name || 'Supplier'})
            </button>
          )}
          {contact && (
            <div className="inline-flex flex-wrap items-center gap-3 rounded-lg px-3 py-1.5 border font-semibold" style={{ backgroundColor: 'var(--sp-emerald-soft)', borderColor: 'var(--sp-emerald)', color: 'var(--sp-emerald-text)' }}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{contact.contactPerson}</span>
              <a href={`tel:${contact.phone}`} className="font-mono underline inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" /> {contact.phone}
              </a>
              {contact.whatsapp && (
                <a
                  href={`https://wa.me/${contact.whatsapp}`}
                  target="_blank"
                  rel="noreferrer"
                  className="underline inline-flex items-center gap-1"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </a>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isWaiting && (
            <button
              type="button"
              onClick={() => escalateRequest(req.id)}
              className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer"
              style={{ borderColor: 'var(--sp-orange)', color: 'var(--sp-amber-text)', backgroundColor: 'var(--sp-amber-soft)' }}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Notify Next Closest Match
            </button>
          )}
          {req.status === 'Accepted' && (
            <button type="button" onClick={() => updateRequestStatus(req.id, 'In Transit')} className="rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer" style={{ backgroundColor: 'var(--sp-blue)' }}>
              Mark In Transit
            </button>
          )}
          {req.status === 'In Transit' && (
            <button type="button" onClick={() => updateRequestStatus(req.id, 'Delivered')} className="rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer" style={{ backgroundColor: 'var(--sp-emerald)' }}>
              Confirm Delivered
            </button>
          )}
          {req.status === 'Delivered' && (
            <button type="button" onClick={() => updateRequestStatus(req.id, 'Completed')} className="rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer" style={{ backgroundColor: 'var(--sp-emerald)' }}>
              Complete Order
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function UrgentRequestPage() {
  const { requests, organisation, createUrgentRequest, pushToast } = useSparePulse();
  const loc = useLocation();
  const prefill = (loc.state as { partName?: string; partNumber?: string; category?: PartCategory } | null) || {};

  const [partName, setPartName] = useState(prefill.partName || '');
  const [partNumber, setPartNumber] = useState(prefill.partNumber || '');
  const [category, setCategory] = useState<PartCategory | 'Any'>(prefill.category || 'Bearings');
  const [specsText, setSpecsText] = useState('Bore: 25 mm, OD: 52 mm, Seal: 2RS1');
  const [quantity, setQuantity] = useState(2);
  const [urgency, setUrgency] = useState<UrgencyLevel>('Critical — Line Stopped');
  const [exchangeMode, setExchangeMode] = useState<ExchangeMode>('borrow_replace');
  const [neededBy, setNeededBy] = useState(() => new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16));
  const [lat, setLat] = useState(organisation?.lat ?? MIDC_ZONE_PRESETS[0].lat);
  const [lng, setLng] = useState(organisation?.lng ?? MIDC_ZONE_PRESETS[0].lng);
  const [locationLabel, setLocationLabel] = useState(organisation?.address ?? MIDC_ZONE_PRESETS[0].label);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partName.trim()) return;
    const reqSpecs: Record<string, string> = {};
    specsText.split(/[,;]/).forEach((entry) => {
      const idx = entry.indexOf(':');
      if (idx > 0) reqSpecs[entry.slice(0, idx).trim()] = entry.slice(idx + 1).trim();
    });

    setSubmitting(true);
    try {
      await createUrgentRequest({
        partName,
        partNumber,
        category,
        requiredSpecs: reqSpecs,
        quantity,
        urgency,
        exchangeMode,
        neededBy: new Date(neededBy).toISOString(),
        locationLabel,
        lat,
        lng,
        notes,
      });
      setPartName('');
      setPartNumber('');
      setNotes('');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to create request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = 'w-full rounded-lg border px-3 py-2 text-sm';
  const inputStyle = {
    backgroundColor: 'var(--sp-surface-subtle)',
    borderColor: 'var(--sp-border-strong)',
    color: 'var(--sp-text)',
  };

  return (
    <div className="space-y-6">
      <section className="sp-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: 'var(--sp-urgent-soft)', color: 'var(--sp-urgent)' }}>
            <Siren className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-lg font-extrabold">Create Order / Urgent SOS Request</h1>
            <p className="text-xs" style={{ color: 'var(--sp-text-muted)' }}>
              Persistent server-timestamp confirmation window: <strong>20:00</strong> for standard Buy Now orders, <strong>15:00</strong> for Borrow &amp; Replace / Line Stopped emergencies.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4">
              <label className="block text-xs font-semibold mb-1">Part Name *</label>
              <input required value={partName} onChange={(e) => setPartName(e.target.value)} placeholder="e.g. SKF 6205-2RS1 Bearing" className={inputCls} style={inputStyle} />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold mb-1">Part / Model Number</label>
              <input value={partNumber} onChange={(e) => setPartNumber(e.target.value)} placeholder="Optional SKU" className={`${inputCls} font-mono`} style={inputStyle} />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as PartCategory | 'Any')} className={inputCls} style={inputStyle}>
                <option value="Any">Any</option>
                {PART_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="md:col-span-1">
              <label className="block text-xs font-semibold mb-1">Qty *</label>
              <input required type="number" min={1} value={quantity} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))} className={`${inputCls} font-mono`} style={inputStyle} />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">Urgency</label>
              <select value={urgency} onChange={(e) => setUrgency(e.target.value as UrgencyLevel)} className={`${inputCls} font-semibold`} style={inputStyle}>
                <option value="Critical — Line Stopped">Critical — Line Stopped</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4">
              <label className="block text-xs font-semibold mb-1">Required Specs (key:value)</label>
              <input value={specsText} onChange={(e) => setSpecsText(e.target.value)} className={inputCls} style={inputStyle} />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold mb-1">Exchange Mode</label>
              <select value={exchangeMode} onChange={(e) => setExchangeMode(e.target.value as ExchangeMode)} className={inputCls} style={inputStyle}>
                <option value="borrow_replace">Borrow &amp; Replace Tomorrow</option>
                <option value="buy_now">Buy Now</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-semibold mb-1">Needed By</label>
              <input type="datetime-local" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} className={inputCls} style={inputStyle} />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">Coordinates</label>
              <div className="text-[11px] font-mono py-2.5 truncate" style={{ color: 'var(--sp-text-muted)' }}>
                {lat.toFixed(4)}, {lng.toFixed(4)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            <div className="md:col-span-6 space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Delivery Location</label>
                <input value={locationLabel} onChange={(e) => setLocationLabel(e.target.value)} className={inputCls} style={inputStyle} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Technical / Gate Notes</label>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Gate 2 security pass ready — wet coolant zone." className={inputCls} style={inputStyle} />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: urgency === 'Critical — Line Stopped' ? 'var(--sp-urgent)' : 'var(--sp-blue)' }}
              >
                <Send className="w-4 h-4" />
                {submitting ? 'Starting Handshake...' : 'Broadcast Urgent Request (15:00 Timer)'}
              </button>
            </div>
            <div className="md:col-span-6">
              <label className="block text-xs font-semibold mb-1">Pin Delivery Gate (click or drag)</label>
              <MapPinPicker lat={lat} lng={lng} onChange={(a, b) => { setLat(a); setLng(b); }} heightClass="h-44" />
            </div>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-extrabold">Your Active &amp; Historical Handshakes ({requests.length})</h2>
        {requests.length === 0 ? (
          <div className="sp-card rounded-2xl p-8 text-center text-xs" style={{ color: 'var(--sp-text-muted)' }}>
            No urgent requests yet.
          </div>
        ) : (
          requests.map((r) => <RequestCard key={r.id} req={r} />)
        )}
      </section>
    </div>
  );
}
