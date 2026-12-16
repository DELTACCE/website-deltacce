import { getEventWindow, getEventStatus, EVENT_STATUS_LABEL } from '../utils/eventStatus';
import { formatISTDate, formatISTTime, getISTDateKey } from '../utils/datetime';
import { safeExternalUrl } from '../utils/url';
import { buildGoogleCalendarUrl } from '../utils/calendar';
import { compareNullsLast, onlyPublished } from './visibility';

const EVENT_CATEGORY_LABELS = {
  main_event: 'Main Event',
  award_ceremony: 'Award Ceremony',
  entertainment: 'Entertainment',
  pre_event: 'Technical Pre-events',
  general: 'General',
};

const UNKNOWN_TEXT_RE = /^(tbd|tba|to be announced|to be decided)$/i;

function cleanText(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed && !UNKNOWN_TEXT_RE.test(trimmed) ? trimmed : null;
}

export function formatEventCategory(category) {
  if (typeof category !== 'string' || !category.trim()) return 'General';
  const normalized = category.trim();
  return EVENT_CATEGORY_LABELS[normalized] || normalized;
}

export function formatEventDateLabel(event) {
  const explicitLabel = cleanText(event?.date_label);
  if (explicitLabel) return explicitLabel;
  const sourceDate = event?.startsAt || event?.start_date;
  if (!sourceDate) return 'TBD';
  const formatted = formatISTDate(sourceDate);
  return formatted ? formatted.replace(/^[A-Za-z]+,\s*/, '') : 'TBD';
}

export function formatEventTimeLabel(event) {
  const explicitTime = cleanText(event?.start_time_label);
  if (explicitTime) return explicitTime;
  if (!event || !hasStartTime(event) || !event.startsAt) return null;
  const start = formatISTTime(event.startsAt);
  if (!start) return null;
  const hasExplicitEnd = event.end_time !== null && event.end_time !== undefined && String(event.end_time).trim() !== '';
  const end = hasExplicitEnd && event.endsAt ? formatISTTime(event.endsAt) : '';
  return end ? `${start} – ${end}` : start;
}

/**
 * Public events with computed fields.
 *
 * Each returned event keeps its original fields and adds:
 *   featured      boolean
 *   isFeatured    boolean
 *   timing        'upcoming' | 'live' | 'completed' | null (null = not knowable)
 *   timingLabel   'Upcoming' | 'Live' | 'Completed' | 'TBD'
 *   startsAt      Date or null
 *   endsAt        Date or null (null for open-ended events)
 *   registrationLink   safe http(s) URL or null
 *   calendarUrl   Google Calendar link, or null when date/time is unconfirmed
 *                 or the event is already completed
 *
 * Sorted by start (earliest first). Events with no valid start go last, so
 * "TBD" items never jump ahead of confirmed ones.
 */
export function selectEvents(rows, { now = new Date() } = {}) {
  return onlyPublished(rows)
    .map((event) => {
      const window = getEventWindow(event);
      const timing = getEventStatus(event, now);
      const isFeatured = Boolean(event.featured ?? event.is_featured);
      const showInRoadmap = event.show_in_roadmap !== false && event.showInRoadmap !== false;
      return {
        ...event,
        featured: isFeatured,
        isFeatured,
        show_in_roadmap: showInRoadmap,
        showInRoadmap,
        timing,
        timingLabel: timing ? EVENT_STATUS_LABEL[timing] : 'TBD',
        startsAt: window ? window.start : null,
        endsAt: window ? window.end : null,
        registrationLink: safeExternalUrl(event.registration_url),
        // No point offering "add to calendar" for something already over.
        calendarUrl: timing === 'completed' ? null : buildGoogleCalendarUrl(event),
      };
    })
    .sort((a, b) => {
      if (a.startsAt && b.startsAt) {
        // Same IST day: events with a confirmed start time come first, in time
        // order. A date-only event has no real start time (we store midnight
        // only as a placeholder), so it must not sort ahead of timed events.
        const aDay = getISTDateKey(a.startsAt);
        const bDay = getISTDateKey(b.startsAt);
        if (aDay !== bDay) return a.startsAt.getTime() - b.startsAt.getTime();
        const aTimed = hasStartTime(a);
        const bTimed = hasStartTime(b);
        if (aTimed !== bTimed) return aTimed ? -1 : 1;
        if (a.startsAt.getTime() !== b.startsAt.getTime()) return a.startsAt.getTime() - b.startsAt.getTime();
        const byOrder = compareNullsLast(a.display_order, b.display_order);
        if (byOrder !== 0) return byOrder;
        return String(a.title || '').localeCompare(String(b.title || ''));
      }
      if (a.startsAt) return -1;
      if (b.startsAt) return 1;
      const byOrder = compareNullsLast(a.display_order, b.display_order);
      if (byOrder !== 0) return byOrder;
      return String(a.title || '').localeCompare(String(b.title || ''));
    });
}

/** Filter already-selected (or normalized) published events to Home-featured items only. */
export function filterFeaturedEvents(events) {
  return Array.isArray(events)
    ? events.filter((event) => Boolean(event?.featured ?? event?.is_featured))
    : [];
}

/** Public featured events (published + featured) with computed fields. */
export function selectFeaturedEvents(rows, options = {}) {
  return filterFeaturedEvents(selectEvents(rows, options));
}

/** Map a normalized event record into presentation props for EventCard. */
export function toEventCard(event, index = 0) {
  return {
    id: event.id || event.slug,
    slug: event.slug,
    number: String(index + 1).padStart(2, '0'),
    route: event.route || `/datara/events/${event.slug}`,
    title: event.title,
    subtitle: cleanText(event.subtitle),
    category: formatEventCategory(event.category),
    summary: cleanText(event.short_description) || cleanText(event.description) || cleanText(event.summary) || '',
    date: formatEventDateLabel(event),
    time: formatEventTimeLabel(event),
    venue: cleanText(event.venue),
    poster: event.poster_url || null,
    posterAlt: event.poster_alt || null,
    status: event.timingLabel || 'TBD',
    featured: Boolean(event.featured ?? event.is_featured),
    registrationUrl: event.registrationLink || safeExternalUrl(event.registration_url),
  };
}

function hasStartTime(event) {
  return event.start_time !== null && event.start_time !== undefined && String(event.start_time).trim() !== '';
}
