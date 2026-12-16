import { formatISTDate, formatISTTime, parseISTDateTime, toDate } from '../utils/datetime';
import { safeExternalUrl } from '../utils/url';
import { compareNullsLast, onlyPublished } from './visibility';

function formatTimePart(timeStr) {
  if (typeof timeStr !== 'string' || !timeStr.trim()) return null;
  const parsed = parseISTDateTime('2026-12-15', timeStr.trim());
  return parsed ? formatISTTime(parsed) : null;
}

function formatTimeRangeIst(startTime, endTime) {
  const start = formatTimePart(startTime);
  const end = formatTimePart(endTime);
  if (start && end) return `${start} – ${end} (IST)`;
  if (start) return `${start} (IST)`;
  return null;
}

function formatDeadlineIst(isoString) {
  const date = toDate(isoString);
  if (!date) return null;
  const dateLabel = formatISTDate(date);
  const timeLabel = formatISTTime(date);
  if (dateLabel && timeLabel) return `${dateLabel} · ${timeLabel} (IST)`;
  return dateLabel || null;
}

function sanitizeEmail(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed) ? trimmed : null;
}

/**
 * Public technical pre-event competitions: published only, strictly linked
 * to `parentEventId`, sorted by display_order -> date -> start_time -> title.
 */
export function selectTechnicalPreEvents(rows, { parentEventId } = {}) {
  if (!parentEventId) return [];

  return onlyPublished(rows)
    .filter((row) => row.parent_event_id && row.parent_event_id === parentEventId)
    .map((row) => {
      const title = row.title || 'Technical Competition';
      return {
        id: row.id,
        parentEventId: row.parent_event_id,
        title,
        slug: row.slug,
        route: `/datara/events/technical-pre-events/${row.slug}`,
        competitionType: row.competition_type || null,
        shortDescription: row.short_description || null,
        description: row.description || null,
        posterUrl: safeExternalUrl(row.poster_url),
        posterAlt: row.poster_alt || `${title} poster`,
        landscapeBannerUrl: safeExternalUrl(row.landscape_banner_url),
        landscapeBannerAlt: row.landscape_banner_alt || `${title} landscape banner`,
        portraitBannerUrl: safeExternalUrl(row.portrait_banner_url),
        portraitBannerAlt: row.portrait_banner_alt || `${title} portrait banner`,
        competitionDate: row.competition_date || null,
        dateDisplay: row.competition_date ? formatISTDate(row.competition_date) || null : null,
        startTime: row.start_time || null,
        endTime: row.end_time || null,
        timeDisplay: formatTimeRangeIst(row.start_time, row.end_time),
        timezone: row.timezone || 'Asia/Kolkata',
        venue: row.venue || null,
        eligibility: row.eligibility || null,
        maxTeamSize:
          typeof row.max_team_size === 'number' && Number.isInteger(row.max_team_size)
            ? row.max_team_size
            : null,
        rulesAndGuidelines: row.rules_and_guidelines || null,
        participationInstructions: row.participation_instructions || null,
        highlights: row.highlights || null,
        prizeInfo: row.prize_info || null,
        additionalDetails: row.additional_details || null,
        registrationEnabled: Boolean(row.registration_enabled),
        registrationUrl: safeExternalUrl(row.registration_url),
        registrationDeadline: row.registration_deadline || null,
        deadlineDisplay: formatDeadlineIst(row.registration_deadline),
        registrationInstructions: row.registration_instructions || null,
        coordinatorName: row.coordinator_name || null,
        coordinatorEmail: sanitizeEmail(row.coordinator_email),
        coordinatorPhone: row.coordinator_phone || null,
        display_order: row.display_order ?? 0,
      };
    })
    .sort((a, b) => {
      const byOrder = compareNullsLast(a.display_order, b.display_order);
      if (byOrder !== 0) return byOrder;
      const byDate = compareNullsLast(a.competitionDate, b.competitionDate);
      if (byDate !== 0) return byDate;
      const byTime = compareNullsLast(a.startTime, b.startTime);
      if (byTime !== 0) return byTime;
      return String(a.title || '').localeCompare(String(b.title || ''));
    });
}
