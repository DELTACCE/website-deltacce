import { getEventWindow, getEventStatus, EVENT_STATUS_LABEL } from '../utils/eventStatus';
import { getISTDateKey } from '../utils/datetime';
import { safeExternalUrl } from '../utils/url';
import { buildGoogleCalendarUrl } from '../utils/calendar';
import { onlyPublished } from './visibility';

/**
 * Public events with computed fields.
 *
 * Each returned event keeps its original fields and adds:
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
      return {
        ...event,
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
        return String(a.title || '').localeCompare(String(b.title || ''));
      }
      if (a.startsAt) return -1;
      if (b.startsAt) return 1;
      return String(a.title || '').localeCompare(String(b.title || ''));
    });
}

function hasStartTime(event) {
  return event.start_time !== null && event.start_time !== undefined && String(event.start_time).trim() !== '';
}
