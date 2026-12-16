import { useEffect, useState } from 'react';
import { MAIN_DAY } from '../config';
import { COUNTDOWN_PHASE, getCountdownState } from '../utils/countdown';

/**
 * Live countdown to the Main Day window.
 *
 * Returns { phase, parts, remainingMs } where phase is 'before' | 'during' |
 * 'after' (or null for an invalid target). Re-renders once per second while
 * the event is still ahead or in progress, and stops ticking once it is over.
 *
 * `target` should be a stable reference (module constant). The default is the
 * confirmed Main Day window from config.
 */
export function useCountdown(target = MAIN_DAY) {
  const [state, setState] = useState(() => getCountdownState(new Date(), target));

  useEffect(() => {
    const isDone = (s) => s.phase === COUNTDOWN_PHASE.AFTER || s.phase === null;
    const delay = () => 1000 - (Date.now() % 1000);

    let timerId = null;
    const tick = () => {
      const next = getCountdownState(new Date(), target);
      setState(next);
      timerId = isDone(next) ? null : setTimeout(tick, delay());
    };

    const initial = getCountdownState(new Date(), target);
    setState(initial);
    if (!isDone(initial)) timerId = setTimeout(tick, delay());

    return () => {
      if (timerId !== null) clearTimeout(timerId);
    };
  }, [target]);

  return state;
}
