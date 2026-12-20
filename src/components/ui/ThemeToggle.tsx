import { Contrast, Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useSparePulse } from '../../context/SparePulseContext';
import type { ThemeMode } from '../../types';

const OPTIONS: { id: ThemeMode; label: string; short: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'light', label: 'Light theme', short: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark theme', short: 'Dark', icon: Moon },
  { id: 'high-contrast', label: 'High-contrast theme', short: 'HC', icon: Contrast },
];

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme();
  const { persistThemePreference } = useSparePulse();

  return (
    <div
      role="radiogroup"
      aria-label="Color theme"
      className="inline-flex items-center rounded-lg p-0.5 border"
      style={{
        backgroundColor: 'var(--sp-surface-subtle)',
        borderColor: 'var(--sp-border)',
      }}
    >
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = theme === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={opt.label}
            title={opt.label}
            onClick={() => {
              setTheme(opt.id);
              void persistThemePreference(opt.id);
            }}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: active ? 'var(--sp-surface)' : 'transparent',
              color: active ? 'var(--sp-text)' : 'var(--sp-text-muted)',
              boxShadow: active ? 'var(--sp-shadow-sm)' : 'none',
            }}
          >
            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
            {!compact && <span className="hidden sm:inline">{opt.short}</span>}
          </button>
        );
      })}
    </div>
  );
}
