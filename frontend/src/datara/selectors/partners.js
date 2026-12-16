import { safeExternalUrl } from '../utils/url';
import { compareNullsLast, onlyPublished } from './visibility';

/**
 * Public partners/sponsors: published only, ordered by display_order
 * (nulls last), then name. URLs are restricted to http/https; a partner with
 * an unsafe or missing website still shows, just without a link. A partner
 * with no usable logo still shows by name (`logoUrl` is null).
 */
export function selectPartners(rows) {
  return onlyPublished(rows)
    .map((row) => ({
      ...row,
      logoUrl: safeExternalUrl(row.logo_url),
      websiteUrl: safeExternalUrl(row.website_url),
    }))
    .sort((a, b) => {
      const byOrder = compareNullsLast(a.display_order, b.display_order);
      if (byOrder !== 0) return byOrder;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
}
