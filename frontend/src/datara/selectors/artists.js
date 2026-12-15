import { safeExternalUrl } from '../utils/url';
import { compareNullsLast, onlyPublished } from './visibility';

const SOCIAL_KEYS = ['instagram', 'youtube', 'spotify', 'website', 'x'];

function sanitizeSocialLinks(rawLinks) {
  if (!rawLinks || typeof rawLinks !== 'object' || Array.isArray(rawLinks)) {
    return {};
  }
  const clean = {};
  for (const key of SOCIAL_KEYS) {
    const safe = safeExternalUrl(rawLinks[key]);
    if (safe) clean[key] = safe;
  }
  return clean;
}

/**
 * Public event artists: published only, strictly matching `eventId` when
 * provided (returns [] when `eventId` is absent so unlinked or foreign
 * artists never leak into an event page), ordered headliners first, then
 * `display_order` (nulls last), then `name`. Strips any private fields.
 */
export function selectArtists(rows, { eventId } = {}) {
  if (!eventId) return [];

  return onlyPublished(rows)
    .filter((row) => row.event_id && row.event_id === eventId)
    .map((row) => {
      const displayName = row.stage_name || row.name;
      return {
        id: row.id,
        eventId: row.event_id,
        name: row.name,
        stageName: row.stage_name || null,
        genreOrRole: row.genre_or_role || null,
        bio: row.bio || null,
        photoUrl: safeExternalUrl(row.photo_url),
        photoAlt: row.photo_alt || (displayName ? `${displayName} photo` : 'Artist photo'),
        bannerUrl: safeExternalUrl(row.banner_url),
        bannerAlt: displayName ? `${displayName} stage banner` : 'Artist stage banner',
        performanceStartAt: row.performance_start_at || null,
        performanceEndAt: row.performance_end_at || null,
        performanceTime: row.performance_time || null,
        venue: row.venue || null,
        socialLinks: sanitizeSocialLinks(row.social_links),
        isHeadliner: Boolean(row.is_headliner),
        display_order: row.display_order ?? 0,
      };
    })
    .sort((a, b) => {
      if (a.isHeadliner !== b.isHeadliner) return a.isHeadliner ? -1 : 1;
      const byOrder = compareNullsLast(a.display_order, b.display_order);
      if (byOrder !== 0) return byOrder;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
}
