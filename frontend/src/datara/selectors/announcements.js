import { toDate } from '../utils/datetime';
import { safeExternalUrl } from '../utils/url';
import { onlyPublished } from './visibility';

/**
 * Public announcements: published only, pinned first, then newest first.
 *
 * `now` (optional) is a second line of defence: a row marked published whose
 * published_at is still in the future is hidden, so a mis-set status cannot
 * leak an embargoed post. Rows with no published_at are shown (and sort last
 * within their group) because the status already says they are published.
 *
 * Output rows keep all original fields plus `publishedAt` (Date or null) and a
 * sanitised `linkUrl` (http/https only, or null).
 */
export function selectAnnouncements(rows, { now = new Date() } = {}) {
  const nowMs = toDate(now) ? toDate(now).getTime() : Date.now();

  return onlyPublished(rows)
    .map((row) => ({
      ...row,
      pinned: row.pinned === true,
      publishedAt: toDate(row.published_at),
      linkUrl: safeExternalUrl(row.link_url),
    }))
    .filter((row) => !row.publishedAt || row.publishedAt.getTime() <= nowMs)
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      const at = a.publishedAt ? a.publishedAt.getTime() : -Infinity;
      const bt = b.publishedAt ? b.publishedAt.getTime() : -Infinity;
      if (at !== bt) return bt > at ? 1 : -1;
      return String(a.id).localeCompare(String(b.id));
    });
}
