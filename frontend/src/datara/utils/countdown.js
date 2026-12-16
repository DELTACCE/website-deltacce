import { MAIN_DAY } from '../config';
import { toDate } from './datetime';

export const COUNTDOWN_PHASE = Object.freeze({
  BEFORE: 'before',
  DURING: 'during',
  AFTER: 'after',
});

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const ZERO_PARTS = Object.freeze({ days: 0, hours: 0, minutes: 0, seconds: 0 });

/** Split a millisecond span into whole days/hours/minutes/seconds (floored). */
export function splitDuration(ms) {
  const safe = Number.isFinite(ms) && ms > 0 ? ms : 0;
  return {
    days: Math.floor(safe / DAY),
    hours: Math.floor((safe % DAY) / HOUR),
    minutes: Math.floor((safe % HOUR) / MINUTE),
    seconds: Math.floor((safe % MINUTE) / SECOND),
  };
}

/**
 * Countdown state for a moment in time.
 *   before: parts count down to `target.start`
 *   during: between `target.start` and `target.end`, parts are zero
 *   after:  at or past `target.end`, parts are zero
 * Invalid input (bad `now`, bad target, or end not after start) returns
 * { phase: null } so the UI can hide the countdown instead of showing a
 * wrong number.
 */
export function getCountdownState(now = new Date(), target = MAIN_DAY) {
  const nowDate = toDate(now);
  const start = toDate(target && target.start);
  const end = toDate(target && target.end);
  if (!nowDate || !start || !end || end.getTime() <= start.getTime()) {
    return { phase: null, parts: { ...ZERO_PARTS }, remainingMs: 0 };
  }

  const t = nowDate.getTime();
  if (t < start.getTime()) {
    const remainingMs = start.getTime() - t;
    return { phase: COUNTDOWN_PHASE.BEFORE, parts: splitDuration(remainingMs), remainingMs };
  }
  if (t < end.getTime()) {
    return { phase: COUNTDOWN_PHASE.DURING, parts: { ...ZERO_PARTS }, remainingMs: 0 };
  }
  return { phase: COUNTDOWN_PHASE.AFTER, parts: { ...ZERO_PARTS }, remainingMs: 0 };
}
