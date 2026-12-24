import { useEffect, useRef, useState } from 'react';
import {
  computeRemainingMs,
  formatCountdown,
  getTimerUrgency,
} from '../../utils/attemptTimer';

interface AttemptTimerProps {
  expiresAtMs: number;
  clockOffsetMs: number;
  onExpired: () => void;
}

export function AttemptTimer({
  expiresAtMs,
  clockOffsetMs,
  onExpired,
}: AttemptTimerProps) {
  const [remainingMs, setRemainingMs] = useState(() =>
    computeRemainingMs({ expiresAtMs, clientNowMs: Date.now(), clockOffsetMs })
  );
  const expiredFiredRef = useRef(false);
  const onExpiredRef = useRef(onExpired);
  onExpiredRef.current = onExpired;

  useEffect(() => {
    expiredFiredRef.current = false;

    const tick = () => {
      const next = computeRemainingMs({
        expiresAtMs,
        clientNowMs: Date.now(),
        clockOffsetMs,
      });
      setRemainingMs(next);
      if (next <= 0 && !expiredFiredRef.current) {
        expiredFiredRef.current = true;
        onExpiredRef.current();
      }
    };

    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [expiresAtMs, clockOffsetMs]);

  const urgency = getTimerUrgency(remainingMs);
  const styleClass =
    urgency === 'critical'
      ? 'border-red-300 bg-red-50 text-red-900'
      : urgency === 'warning'
      ? 'border-amber-300 bg-amber-50 text-amber-900'
      : 'border-slate-200 bg-slate-50 text-slate-900';

  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={`Time remaining ${formatCountdown(remainingMs)}`}
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium tabular-nums ${styleClass}`}
    >
      <span className="text-xs uppercase tracking-wider opacity-75">Time left</span>
      <span className="font-mono font-semibold">{formatCountdown(remainingMs)}</span>
    </div>
  );
}
