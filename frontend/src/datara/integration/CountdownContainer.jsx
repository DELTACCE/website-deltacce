import React from 'react';
import Countdown from '../components/Countdown';
import { useCountdown } from '../hooks/useCountdown';

/**
 * Countdown to Main Day with before, during and after states. Replaces the
 * `computeCountdown` function inside DataraHome so there is one tested source
 * of truth for the target times (see config.js).
 */
export default function CountdownContainer() {
  const { phase, parts } = useCountdown();
  if (!phase) return null;
  return <Countdown parts={parts} phase={phase} />;
}
