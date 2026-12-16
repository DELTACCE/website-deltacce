import { safeExternalUrl } from '../utils/url';
import { compareNullsLast, onlyPublished } from './visibility';

function selectCategoryAwardees(rawAwardees, categoryId) {
  return onlyPublished(rawAwardees)
    .filter((item) => !item.category_id || item.category_id === categoryId)
    .map((item) => ({
      id: item.id,
      categoryId: item.category_id || categoryId,
      name: item.name,
      designation: item.designation_or_role ?? item.designation ?? null,
      organisation: item.organization ?? item.organisation ?? null,
      bio: item.bio || null,
      achievementSummary: item.achievement_summary ?? item.achievementSummary ?? null,
      photoUrl: safeExternalUrl(item.photo_url ?? item.photoUrl),
      photoAlt:
        item.photo_alt ||
        item.photoAlt ||
        (item.name ? `${item.name} portrait` : 'Awardee photo'),
      editionYear: item.edition_year ?? item.editionYear ?? null,
      display_order: item.display_order ?? item.displayOrder ?? 0,
    }))
    .sort((a, b) => {
      const byOrder = compareNullsLast(a.display_order, b.display_order);
      if (byOrder !== 0) return byOrder;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
}

/**
 * Public award categories and nested published awardees, ordered by
 * display_order (nulls last) then name. Badge and photo URLs are restricted
 * to http/https.
 */
export function selectAwards(rows) {
  return onlyPublished(rows)
    .map((row) => ({
      ...row,
      badgeUrl: safeExternalUrl(row.badge_url),
      badgeAlt: row.badge_alt || (row.name ? `${row.name} badge` : 'Award category badge'),
      awardees: selectCategoryAwardees(row.awardees, row.id),
    }))
    .sort((a, b) => {
      const byOrder = compareNullsLast(a.display_order, b.display_order);
      if (byOrder !== 0) return byOrder;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
}
