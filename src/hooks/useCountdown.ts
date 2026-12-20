import { useEffect, useState } from 'react';

export function useCountdown(targetIso: string) {
  const calc = () => Math.max(0, Math.floor((Date.parse(targetIso) - Date.now()) / 1000));
  const [remainingSec, setRemainingSec] = useState<number>(calc);

  useEffect(() => {
    setRemainingSec(calc());
    const id = window.setInterval(() => {
      setRemainingSec(calc());
    }, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const isExpired = remainingSec <= 0;
  const isUrgent = remainingSec > 0 && remainingSec <= 300;

  return { remainingSec, formatted, isExpired, isUrgent };
}
