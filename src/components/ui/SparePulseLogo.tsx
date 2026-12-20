export function SparePulseLogo({
  size = 34,
  showText = false,
  subtitle = 'Fast. Local. Back Online.',
  dark = false,
}: {
  size?: number;
  showText?: boolean;
  subtitle?: string;
  dark?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 shrink-0">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="SparePulse logo"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="sp-logo-bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="100%" stopColor="#1D4ED8" />
          </linearGradient>
          <linearGradient id="sp-logo-pulse" x1="14" y1="32" x2="50" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="55%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#sp-logo-bg)" />
        <rect x="3" y="3" width="58" height="58" rx="15" stroke="#60A5FA" strokeOpacity="0.4" strokeWidth="2" />
        <path
          d="M32 10l4 4.2 5.7-.9 1.6 5.5 5.4 1.9-1 5.7 3.9 4.3-3.9 4.3 1 5.7-5.4 1.9-1.6 5.5-5.7-.9L32 54l-4-4.2-5.7.9-1.6-5.5-5.4-1.9 1-5.7-3.9-4.3 3.9-4.3-1-5.7 5.4-1.9 1.6-5.5 5.7.9L32 10z"
          fill="#0F172A"
          fillOpacity="0.45"
          stroke="#93C5FD"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <circle cx="32" cy="32" r="16" fill="#0F172A" stroke="#3B82F6" strokeOpacity="0.55" strokeWidth="1.5" />
        <path
          d="M14 32h7l3.5-8.5 5.5 17 4.5-12 3 3.5H50"
          stroke="url(#sp-logo-pulse)"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="49.5" cy="32" r="3" fill="#10B981" />
      </svg>

      {showText && (
        <span className="min-w-0 leading-none">
          <span
            className="block text-[15px] font-extrabold tracking-tight"
            style={{ color: dark ? '#F8FAFC' : 'var(--sp-text)' }}
          >
            Spare<span style={{ color: dark ? '#60A5FA' : 'var(--sp-blue)' }}>Pulse</span>
          </span>
          {subtitle && (
            <span
              className="block text-[10px] font-semibold mt-1 truncate"
              style={{ color: dark ? '#94A3B8' : 'var(--sp-text-muted)' }}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
