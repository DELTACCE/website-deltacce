import { PUBLISHED_STATUS } from '../config';

/**
 * A row is publicly visible only when its status is exactly the published
 * value. draft, scheduled, archived, unknown and missing statuses are all
 * hidden. Matching is case-insensitive and ignores surrounding whitespace so a
 * stray "Published " in the database does not hide content, but nothing else
 * is ever treated as published.
 */
export function isPublished(row) {
  if (!row || typeof row.status !== 'string') return false;
  return row.status.trim().toLowerCase() === PUBLISHED_STATUS;
}

/** Keep only publicly visible rows. Tolerates null/undefined input. */
export function onlyPublished(rows) {
  return Array.isArray(rows) ? rows.filter(isPublished) : [];
}

/** Compare numbers with null/invalid values sorted last. */
export function compareNullsLast(a, b) {
  const an = Number.isFinite(Number(a)) && a !== null && a !== '' ? Number(a) : null;
  const bn = Number.isFinite(Number(b)) && b !== null && b !== '' ? Number(b) : null;
  if (an === null && bn === null) return 0;
  if (an === null) return 1;
  if (bn === null) return -1;
  return an - bn;
}
