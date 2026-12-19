import React from 'react';
import { useCountdown } from '../hooks/useCountdown';
import { COUNTDOWN_PHASE } from '../utils/countdown';

const pad = (n) => String(n ?? 0).padStart(2, '0');

/**
 * Compact "Main Day in 00d 00h 00m 00s" strip that sits inside the
 * boarding pass, with live and concluded states.
 */
export default function PassCountdown() {
  const { phase, parts } = useCountdown();
  if (!phase) return null;

  if (phase === COUNTDOWN_PHASE.DURING) {
    return (
      <div className="pass-cd live" role="status">
        <span className="t">Main Day</span>
        <span className="v">Now boarding</span>
      </div>
    );
  }

  if (phase === COUNTDOWN_PHASE.AFTER) {
    return (
      <div className="pass-cd live" role="status">
        <span className="t">Main Day done</span>
        <span className="v">Next: HACKnSKY</span>
      </div>
    );
  }

  return (
    <div className="pass-cd" role="timer" aria-label="Time remaining until Main Day">
      <span className="t">Main Day in</span>
      <span className="v">
        {pad(parts.days)}d {pad(parts.hours)}h {pad(parts.minutes)}m {pad(parts.seconds)}s
      </span>
    </div>
  );
}
