import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useSparePulse } from '../../context/SparePulseContext';
import { formatRelativeTime } from '../../lib/format';

export function NotificationBell() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useSparePulse();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative p-2 rounded-lg border cursor-pointer hover:opacity-85"
        style={{
          borderColor: 'var(--sp-border)',
          backgroundColor: 'var(--sp-surface-subtle)',
          color: 'var(--sp-text)',
        }}
        aria-label={`Notifications (${unread} unread)`}
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-mono font-bold text-white flex items-center justify-center"
            style={{ backgroundColor: 'var(--sp-urgent)' }}
          >
            {unread}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className="absolute right-0 mt-2 w-80 sp-card-elevated rounded-2xl z-50 overflow-hidden"
            role="menu"
          >
            <div className="px-4 py-2.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--sp-border)' }}>
              <span className="text-xs font-extrabold">Notifications</span>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllNotificationsRead()}
                  className="inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer"
                  style={{ color: 'var(--sp-blue-text)' }}
                >
                  <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                </button>
              )}
            </div>
            <div className="max-h-72 overflow-y-auto divide-y" style={{ borderColor: 'var(--sp-border)' }}>
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-xs" style={{ color: 'var(--sp-text-muted)' }}>
                  No notifications yet.
                </div>
              ) : (
                notifications.slice(0, 10).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      void markNotificationRead(n.id);
                      setOpen(false);
                      navigate(n.linkTo);
                    }}
                    className="w-full text-left px-4 py-3 text-xs space-y-0.5 cursor-pointer hover:opacity-90"
                    style={{
                      backgroundColor: n.read ? 'transparent' : 'var(--sp-blue-soft)',
                    }}
                  >
                    <div className="font-bold">{n.title}</div>
                    <div className="text-[11px]" style={{ color: 'var(--sp-text-secondary)' }}>{n.message}</div>
                    <div className="text-[10px] font-mono" style={{ color: 'var(--sp-text-muted)' }}>{formatRelativeTime(n.createdAt)}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
