import { AlertCircle, CheckCircle2, Info, Siren, X } from 'lucide-react';
import { useSparePulse } from '../../context/SparePulseContext';

export function ToastStack() {
  const { toasts, dismissToast } = useSparePulse();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none"
    >
      {toasts.map((t) => {
        const styles =
          t.tone === 'success'
            ? {
                bg: 'var(--sp-emerald-soft)',
                border: 'var(--sp-emerald)',
                color: 'var(--sp-emerald-text)',
                icon: CheckCircle2,
              }
            : t.tone === 'urgent'
              ? {
                  bg: 'var(--sp-urgent-soft)',
                  border: 'var(--sp-urgent)',
                  color: 'var(--sp-urgent-text)',
                  icon: Siren,
                }
              : t.tone === 'error'
                ? {
                    bg: 'var(--sp-urgent-soft)',
                    border: 'var(--sp-urgent)',
                    color: 'var(--sp-urgent-text)',
                    icon: AlertCircle,
                  }
                : {
                    bg: 'var(--sp-surface)',
                    border: 'var(--sp-border-strong)',
                    color: 'var(--sp-text)',
                    icon: Info,
                  };
        const Icon = styles.icon;
        return (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm font-medium shadow-lg"
            style={{
              backgroundColor: styles.bg,
              borderColor: styles.border,
              color: styles.color,
            }}
          >
            <Icon className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="p-0.5 rounded opacity-75 hover:opacity-100 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
