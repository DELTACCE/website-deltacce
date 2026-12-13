/**
 * Return a normalised http(s) URL string, or null when the value is missing or
 * uses any other scheme (javascript:, data:, etc.). Use this before rendering
 * any URL that comes from the database into an href or src.
 */
export function safeExternalUrl(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString();
  } catch (e) {
    return null;
  }
}
