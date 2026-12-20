import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  HelpCircle,
  Lock,
  RefreshCw,
  ShieldCheck,
  Siren,
  Sparkles,
  Truck,
  XCircle,
} from 'lucide-react';
import type {
  ConnectionState,
  FreshnessState,
  MatchLabel,
  PartCondition,
  RequestStatus,
  UrgencyLevel,
  VerificationStatus,
} from '../../types';

export function SyncStatusDot({
  state,
  isDemo,
  lastSyncedAt,
}: {
  state: ConnectionState;
  isDemo?: boolean;
  lastSyncedAt?: string | null;
}) {
  const cfg =
    state === 'syncing'
      ? { label: 'Syncing', dot: '#2563EB', bg: 'var(--sp-blue-soft)', text: 'var(--sp-blue-text)', pulse: true }
      : state === 'reconnecting'
        ? { label: 'Reconnecting', dot: '#D97706', bg: 'var(--sp-amber-soft)', text: 'var(--sp-amber-text)', pulse: true }
        : state === 'offline'
          ? { label: 'Offline', dot: '#DC2626', bg: 'var(--sp-urgent-soft)', text: 'var(--sp-urgent-text)', pulse: false }
          : {
              label: isDemo ? 'Connected (Demo)' : 'Connected',
              dot: '#10B981',
              bg: 'var(--sp-emerald-soft)',
              text: 'var(--sp-emerald-text)',
              pulse: true,
            };

  const timeLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : null;

  return (
    <span
      className="sp-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border whitespace-nowrap"
      style={{ backgroundColor: cfg.bg, color: cfg.text, borderColor: cfg.dot }}
      title={`Sync status: ${cfg.label}${timeLabel ? ` · Last synced ${timeLabel}` : ''}`}
    >
      <span
        className={`w-2 h-2 rounded-full inline-block ${cfg.pulse ? 'animate-pulse' : ''}`}
        style={{ backgroundColor: cfg.dot }}
        aria-hidden="true"
      />
      <span>{cfg.label}</span>
      {timeLabel && state === 'connected' && !isDemo && (
        <span className="hidden xl:inline font-mono text-[10px] opacity-80">· {timeLabel}</span>
      )}
    </span>
  );
}

export function MatchLabelBadge({ label }: { label: MatchLabel }) {
  if (label === 'Exact Match') {
    return (
      <span
        className="sp-badge inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold border"
        style={{
          backgroundColor: 'var(--sp-emerald-soft)',
          color: 'var(--sp-emerald-text)',
          borderColor: 'var(--sp-emerald)',
        }}
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Exact Match</span>
      </span>
    );
  }
  if (label === 'Similar Match') {
    return (
      <span
        className="sp-badge inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold border"
        style={{
          backgroundColor: 'var(--sp-blue-soft)',
          color: 'var(--sp-blue-text)',
          borderColor: 'var(--sp-blue)',
        }}
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Similar Match</span>
      </span>
    );
  }
  return (
    <span
      className="sp-badge inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold border"
      style={{
        backgroundColor: 'var(--sp-amber-soft)',
        color: 'var(--sp-amber-text)',
        borderColor: 'var(--sp-amber)',
      }}
    >
      <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Variant — Needs Engineering Verification</span>
    </span>
  );
}

export function FreshnessBadge({ state }: { state: FreshnessState }) {
  const map: Record<
    FreshnessState,
    { bg: string; color: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    'Recently Confirmed': {
      bg: 'var(--sp-emerald-soft)',
      color: 'var(--sp-emerald-text)',
      icon: ShieldCheck,
    },
    'Confirmation Needed': {
      bg: 'var(--sp-amber-soft)',
      color: 'var(--sp-amber-text)',
      icon: Clock,
    },
    Reserved: {
      bg: 'var(--sp-blue-soft)',
      color: 'var(--sp-blue-text)',
      icon: Lock,
    },
    Unavailable: {
      bg: 'var(--sp-urgent-soft)',
      color: 'var(--sp-urgent-text)',
      icon: XCircle,
    },
  };
  const cfg = map[state];
  const Icon = cfg.icon;
  return (
    <span
      className="sp-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
      style={{ backgroundColor: cfg.bg, color: cfg.color }}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{state}</span>
    </span>
  );
}

export function UrgencyBadge({ urgency }: { urgency: UrgencyLevel }) {
  if (urgency === 'Critical — Line Stopped') {
    return (
      <span
        className="sp-badge inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wide border"
        style={{
          backgroundColor: 'var(--sp-urgent-soft)',
          color: 'var(--sp-urgent-text)',
          borderColor: 'var(--sp-urgent)',
        }}
      >
        <Siren className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>Line Stopped</span>
      </span>
    );
  }
  if (urgency === 'High') {
    return (
      <span
        className="sp-badge inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold border"
        style={{
          backgroundColor: 'var(--sp-amber-soft)',
          color: 'var(--sp-amber-text)',
          borderColor: 'var(--sp-orange)',
        }}
      >
        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>High</span>
      </span>
    );
  }
  return (
    <span
      className="sp-badge inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold border"
      style={{
        backgroundColor: 'var(--sp-surface-subtle)',
        color: 'var(--sp-text-secondary)',
        borderColor: 'var(--sp-border)',
      }}
    >
      <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{urgency}</span>
    </span>
  );
}

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const map: Record<
    RequestStatus,
    { bg: string; color: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    Open: { bg: 'var(--sp-urgent-soft)', color: 'var(--sp-urgent-text)', icon: Siren },
    'Supplier Notified': { bg: 'var(--sp-blue-soft)', color: 'var(--sp-blue-text)', icon: RefreshCw },
    Accepted: { bg: 'var(--sp-emerald-soft)', color: 'var(--sp-emerald-text)', icon: CheckCircle2 },
    Confirmed: { bg: 'var(--sp-emerald-soft)', color: 'var(--sp-emerald-text)', icon: BadgeCheck },
    'In Transit': { bg: 'var(--sp-blue-soft)', color: 'var(--sp-blue-text)', icon: Truck },
    Delivered: { bg: 'var(--sp-emerald-soft)', color: 'var(--sp-emerald-text)', icon: CheckCircle2 },
    Completed: { bg: 'var(--sp-emerald-soft)', color: 'var(--sp-emerald-text)', icon: BadgeCheck },
    Declined: { bg: 'var(--sp-surface-subtle)', color: 'var(--sp-text-muted)', icon: XCircle },
    Rejected: { bg: 'var(--sp-urgent-soft)', color: 'var(--sp-urgent-text)', icon: XCircle },
    Expired: { bg: 'var(--sp-surface-subtle)', color: 'var(--sp-text-muted)', icon: Clock },
    Cancelled: { bg: 'var(--sp-surface-subtle)', color: 'var(--sp-text-muted)', icon: XCircle },
    Escalated: { bg: 'var(--sp-amber-soft)', color: 'var(--sp-amber-text)', icon: AlertTriangle },
  };
  const cfg = map[status];
  const Icon = cfg.icon;
  return (
    <span
      className="sp-badge inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
      style={{ backgroundColor: cfg.bg, color: cfg.color }}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  if (status === 'verified') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold"
        style={{ backgroundColor: 'var(--sp-emerald-soft)', color: 'var(--sp-emerald-text)' }}
      >
        <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
        Verified
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
      style={{ backgroundColor: 'var(--sp-amber-soft)', color: 'var(--sp-amber-text)' }}
    >
      <Clock className="w-3 h-3" aria-hidden="true" />
      Pending
    </span>
  );
}

export function ConditionBadge({ condition }: { condition: PartCondition }) {
  const color =
    condition === 'New'
      ? { bg: 'var(--sp-emerald-soft)', text: 'var(--sp-emerald-text)' }
      : condition === 'Unused Surplus'
        ? { bg: 'var(--sp-blue-soft)', text: 'var(--sp-blue-text)' }
        : { bg: 'var(--sp-amber-soft)', text: 'var(--sp-amber-text)' };
  return (
    <span
      className="inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap"
      style={{ backgroundColor: color.bg, color: color.text }}
    >
      {condition}
    </span>
  );
}

export function DemoDataBadge({ label = 'Demo Data' }: { label?: string }) {
  return (
    <span
      className="sp-badge inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap"
      style={{
        backgroundColor: 'var(--sp-surface-subtle)',
        color: 'var(--sp-text-muted)',
        borderColor: 'var(--sp-border-strong)',
      }}
    >
      {label}
    </span>
  );
}
