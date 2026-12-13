import { HONEYPOT_FIELD } from './validation';

// Client-side spam checks. These only stop simple bots and accidental double
// submits. They do NOT replace server-side rate limiting or a CAPTCHA, because
// anyone can bypass the browser. Treat them as a first filter.

export const MIN_FILL_MS = 3000;
export const COOLDOWN_MS = 60 * 1000;

function toMs(value) {
  if (value instanceof Date) return value.getTime();
  return typeof value === 'number' ? value : NaN;
}

/** True when the hidden field has any content. Real users cannot see it. */
export function isHoneypotTripped(values) {
  const v = values && values[HONEYPOT_FIELD];
  return typeof v === 'string' ? v.trim() !== '' : v !== undefined && v !== null && v !== false;
}

/**
 * Decide whether a submission may go ahead.
 *   evaluateSubmission({ values, startedAt, now, lastSubmittedAt })
 *   -> { allowed, reason, silent, retryInMs }
 * reason: 'honeypot' | 'too-fast' | 'cooldown' | null
 * `silent` is true for the honeypot: show the user a normal success message and
 * send nothing, so bots get no signal that they were caught.
 * Missing or invalid timing values (`startedAt`, `lastSubmittedAt`) mean "no
 * information", so the timing check is skipped. This avoids locking out real
 * users if the form forgets to record when it was opened.
 */
export function evaluateSubmission({ values, startedAt, now = Date.now(), lastSubmittedAt } = {}) {
  const nowMs = toMs(now);

  if (isHoneypotTripped(values)) {
    return { allowed: false, reason: 'honeypot', silent: true, retryInMs: 0 };
  }

  const started = toMs(startedAt);
  if (Number.isFinite(started) && Number.isFinite(nowMs) && nowMs - started < MIN_FILL_MS) {
    return { allowed: false, reason: 'too-fast', silent: false, retryInMs: MIN_FILL_MS - (nowMs - started) };
  }

  const last = toMs(lastSubmittedAt);
  if (Number.isFinite(last) && Number.isFinite(nowMs) && nowMs - last >= 0 && nowMs - last < COOLDOWN_MS) {
    return { allowed: false, reason: 'cooldown', silent: false, retryInMs: COOLDOWN_MS - (nowMs - last) };
  }

  return { allowed: true, reason: null, silent: false, retryInMs: 0 };
}

/** User-facing text for a blocked, non-silent result. */
export function blockedMessage(result) {
  if (!result || result.allowed) return '';
  const seconds = Math.max(1, Math.ceil((result.retryInMs || 0) / 1000));
  if (result.reason === 'too-fast') return 'Please take a moment to review your message, then try again.';
  if (result.reason === 'cooldown') return `You just sent a message. Please wait ${seconds} seconds before sending another.`;
  return '';
}

/**
 * Remember the last submit time across page reloads. `storage` is injected
 * (pass window.sessionStorage). Storage can throw in private mode or when
 * disabled, so every call is guarded and failure just means "no memory".
 */
export function createSubmitMemory(storage, key) {
  return {
    get() {
      try {
        const raw = storage && storage.getItem(key);
        const n = Number(raw);
        return raw !== null && raw !== undefined && Number.isFinite(n) ? n : undefined;
      } catch (e) {
        return undefined;
      }
    },
    set(timeMs) {
      try {
        if (storage) storage.setItem(key, String(timeMs));
      } catch (e) {
        // ignore: cooldown simply will not persist
      }
    },
  };
}
