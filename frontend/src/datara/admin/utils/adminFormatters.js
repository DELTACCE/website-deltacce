export const KOLKATA_TIMEZONE = 'Asia/Kolkata';

/**
 * Formats an ISO timestamp string for display in Asia/Kolkata (IST).
 */
export function formatKolkataDateTime(isoString, { includeTime = true } = {}) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';

  const options = includeTime
    ? {
        timeZone: KOLKATA_TIMEZONE,
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }
    : {
        timeZone: KOLKATA_TIMEZONE,
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      };

  const formatted = new Intl.DateTimeFormat('en-IN', options).format(date);
  return includeTime ? `${formatted} IST` : formatted;
}

/**
 * Converts a stored ISO timestamp into a YYYY-MM-DDTHH:mm string anchored in Asia/Kolkata
 * so HTML <input type="datetime-local"> displays consistent IST wall-clock time.
 */
export function toKolkataDateTimeInput(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: KOLKATA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}`;
}

/**
 * Converts a YYYY-MM-DDTHH:mm string from an <input type="datetime-local">
 * into an explicit +05:30 (Asia/Kolkata) ISO string (India has no DST).
 */
export function fromKolkataDateTimeInput(localValue) {
  if (!localValue || typeof localValue !== 'string') return null;
  const trimmed = localValue.trim();
  if (!trimmed) return null;
  // Append seconds and fixed IST offset cleanly when standard datetime-local format
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed}:00+05:30`;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed}+05:30`;
  }
  return trimmed;
}

export function slugifyText(value) {
  if (typeof value !== 'string') return '';
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function formatFileSize(bytes) {
  if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function prettifyEnum(value) {
  if (!value || typeof value !== 'string') return '—';
  return value
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function tryParseJsonText(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { value: null, error: 'JSON value is required.' };
  }
  try {
    return { value: JSON.parse(rawText), error: null };
  } catch (err) {
    return { value: null, error: `Invalid JSON: ${err.message}` };
  }
}
