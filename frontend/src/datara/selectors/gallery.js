import { safeExternalUrl } from '../utils/url';
import { compareNullsLast, onlyPublished } from './visibility';

/**
 * Public gallery images: published only, in display_order (nulls last).
 *
 * Output matches the GalleryGrid props contract ({ id, url, alt, title }) and
 * keeps the original row too. Rules:
 *  - A row without a safe http(s) image URL is dropped, since it cannot be shown.
 *  - `alt` is always non-empty for screen readers. It uses alt_text, then the
 *    caption, then a generic label. A truly empty alt is never produced.
 */
export function selectGallery(rows) {
  return onlyPublished(rows)
    .map((row, index) => ({ row, index, url: safeExternalUrl(row.image_url) }))
    .filter((entry) => entry.url !== null)
    .sort((a, b) => {
      const byOrder = compareNullsLast(a.row.display_order, b.row.display_order);
      return byOrder !== 0 ? byOrder : a.index - b.index;
    })
    .map(({ row, url }, position) => {
      const caption = typeof row.caption === 'string' ? row.caption.trim() : '';
      const altText = typeof row.alt_text === 'string' ? row.alt_text.trim() : '';
      return {
        id: row.id,
        url,
        alt: altText || caption || `DATARA \u201927 photo ${position + 1}`,
        title: caption,
        source: row,
      };
    });
}
