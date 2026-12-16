import { onlyPublished, compareNullsLast } from '../selectors/visibility';
import { formatISTTime, getISTDateKey, parseISTDateTime, toDate } from './datetime';
import { EVENT_STATUS, EVENT_STATUS_LABEL, getEventStatus, getEventWindow } from './eventStatus';

const MONTHS_SHORT = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const UNKNOWN_TIME_RE = /^(tbd|tba|to be announced|to be decided|all day)$/i;
const TIME_HHMM_RE = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

export const ROADMAP_MAX_ITEMS = 6;

function parseDateKey(dateKey) {
  if (!dateKey || typeof dateKey !== 'string') return null;
  const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function getEventStartDateKey(event) {
  if (!event) return null;
  if (typeof event.start_date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(event.start_date.trim())) {
    return event.start_date.trim().slice(0, 10);
  }
  return getISTDateKey(event.startsAt);
}

export function getEventEndDateKey(event, fallbackStartKey = null) {
  if (!event) return fallbackStartKey;
  if (typeof event.end_date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(event.end_date.trim())) {
    return event.end_date.trim().slice(0, 10);
  }
  return getISTDateKey(event.endsAt) || fallbackStartKey;
}

/**
 * Formats a single-day or multi-day IST date range into the compact pill
 * (`22, 23 JAN`) and full date label (`22–23 January 2027`) used by the
 * Festival Roadmap cards.
 */
export function formatRoadmapDateRange(startKey, endKey) {
  const start = parseDateKey(startKey);
  if (!start) return { shortDate: '', date: '' };
  const end = parseDateKey(endKey) || start;

  const startDayPadded = String(start.day).padStart(2, '0');
  const endDayPadded = String(end.day).padStart(2, '0');
  const startMonthShort = MONTHS_SHORT[start.month - 1];
  const endMonthShort = MONTHS_SHORT[end.month - 1];
  const startMonthFull = MONTHS_FULL[start.month - 1];
  const endMonthFull = MONTHS_FULL[end.month - 1];

  const isMultiDay =
    end.year > start.year ||
    (end.year === start.year && end.month > start.month) ||
    (end.year === start.year && end.month === start.month && end.day > start.day);

  if (!isMultiDay) {
    return {
      shortDate: `${startDayPadded} ${startMonthShort}`,
      date: `${startDayPadded} ${startMonthFull} ${start.year}`,
    };
  }

  if (start.year === end.year && start.month === end.month) {
    const shortSep = end.day - start.day === 1 ? ', ' : '–';
    return {
      shortDate: `${startDayPadded}${shortSep}${endDayPadded} ${startMonthShort}`,
      date: `${start.day}–${end.day} ${startMonthFull} ${start.year}`,
    };
  }

  if (start.year === end.year) {
    return {
      shortDate: `${startDayPadded} ${startMonthShort}–${endDayPadded} ${endMonthShort}`,
      date: `${start.day} ${startMonthFull} – ${end.day} ${endMonthFull} ${start.year}`,
    };
  }

  return {
    shortDate: `${startDayPadded} ${startMonthShort}–${endDayPadded} ${endMonthShort}`,
    date: `${start.day} ${startMonthFull} ${start.year} – ${end.day} ${endMonthFull} ${end.year}`,
  };
}

function getStartTimestamp(event) {
  const window = getEventWindow(event);
  if (window?.start) return window.start.getTime();
  const parsed = toDate(event?.startsAt);
  return parsed ? parsed.getTime() : null;
}

function getEndTimestamp(event) {
  const window = getEventWindow(event);
  if (window?.end) return window.end.getTime();
  if (window?.start) return window.start.getTime();
  const parsed = toDate(event?.endsAt || event?.startsAt);
  return parsed ? parsed.getTime() : null;
}

function compareActiveEvents(a, b) {
  if (a.startKey !== b.startKey) return a.startKey.localeCompare(b.startKey);
  const startCmp = compareNullsLast(a.startMs, b.startMs);
  if (startCmp !== 0) return startCmp;
  const orderCmp = compareNullsLast(a.event.display_order, b.event.display_order);
  if (orderCmp !== 0) return orderCmp;
  return (a.event.title || '').localeCompare(b.event.title || '');
}

function compareRecentCompletedEvents(a, b) {
  if (a.endKey !== b.endKey) return b.endKey.localeCompare(a.endKey);
  if (a.startKey !== b.startKey) return b.startKey.localeCompare(a.startKey);
  const endCmp = compareNullsLast(b.endMs, a.endMs);
  if (endCmp !== 0) return endCmp;
  const orderCmp = compareNullsLast(a.event.display_order, b.event.display_order);
  if (orderCmp !== 0) return orderCmp;
  return (a.event.title || '').localeCompare(b.event.title || '');
}

/**
 * Formats the event's IST time range (e.g. "9:30 AM – 5:30 PM") only when it
 * has an explicit start time and is not an all-day / midnight-only range.
 */
export function formatRoadmapTimeRange(event) {
  if (!event) return null;
  if (Boolean(event.is_all_day ?? event.all_day ?? event.isAllDay)) return null;
  if (typeof event.start_time_label === 'string' && UNKNOWN_TIME_RE.test(event.start_time_label.trim())) {
    return null;
  }

  const startKey = getEventStartDateKey(event);
  if (!startKey) return null;
  const endKey = getEventEndDateKey(event, startKey);

  if ('start_time' in event) {
    const rawStartTime = typeof event.start_time === 'string' ? event.start_time.trim() : '';
    const startMatch = rawStartTime.match(TIME_HHMM_RE);
    if (!startMatch) return null;
    const startHHMM = `${startMatch[1]}:${startMatch[2]}`;

    const rawEndTime = typeof event.end_time === 'string' ? event.end_time.trim() : '';
    const endMatch = rawEndTime.match(TIME_HHMM_RE);
    const endHHMM = endMatch ? `${endMatch[1]}:${endMatch[2]}` : null;

    if (startHHMM === '00:00' && (!endHHMM || endHHMM === '23:59' || endHHMM === '00:00')) {
      return null;
    }

    const startDt = parseISTDateTime(startKey, startHHMM);
    if (!startDt) return null;
    const startLabel = formatISTTime(startDt);
    if (!startLabel) return null;

    if (!endHHMM) return startLabel;
    const endDt = parseISTDateTime(endKey || startKey, endHHMM);
    const endLabel = endDt ? formatISTTime(endDt) : '';
    if (!endLabel || (startKey === endKey && endHHMM === startHHMM)) {
      return startLabel;
    }
    return `${startLabel} \u2013 ${endLabel}`;
  }

  if (typeof event.startsAt === 'string' && DATE_ONLY_RE.test(event.startsAt.trim())) {
    return null;
  }
  const startDt = toDate(event.startsAt);
  if (!startDt) return null;
  const startLabel = formatISTTime(startDt);
  if (!startLabel) return null;

  const endDt = event.endsAt ? toDate(event.endsAt) : null;
  const endLabel = endDt ? formatISTTime(endDt) : '';

  if (
    startLabel === '12:00 AM' &&
    (!endLabel || endLabel === '11:59 PM' || endLabel === '12:00 AM')
  ) {
    return null;
  }
  if (!endLabel || endDt.getTime() === startDt.getTime()) return startLabel;
  return `${startLabel} \u2013 ${endLabel}`;
}

/**
 * Builds the dynamic Festival Roadmap items from published events.
 * Only published events with a start date and `show_in_roadmap !== false` appear here,
 * capped at `maxItems` (default 6): active (upcoming/live) soonest first, filled with
 * the most recent completed events.
 */
export function buildRoadmapItems(events = [], now = new Date(), maxItems = ROADMAP_MAX_ITEMS) {
  const published = onlyPublished(events);
  const dated = [];

  for (const event of published) {
    if (event.show_in_roadmap === false || event.showInRoadmap === false) continue;
    const startKey = getEventStartDateKey(event);
    if (!startKey) continue;
    const endKey = getEventEndDateKey(event, startKey);
    const status = getEventStatus(event, now);
    dated.push({
      event,
      startKey,
      endKey,
      startMs: getStartTimestamp(event),
      endMs: getEndTimestamp(event),
      status,
    });
  }

  const active = dated
    .filter((entry) => entry.status !== EVENT_STATUS.COMPLETED)
    .sort(compareActiveEvents);

  const completed = dated
    .filter((entry) => entry.status === EVENT_STATUS.COMPLETED)
    .sort(compareRecentCompletedEvents);

  const selected = [...active, ...completed].slice(0, maxItems);

  return selected.map(({ event, startKey, endKey, status }) => {
    const { shortDate, date } = formatRoadmapDateRange(startKey, endKey);
    return {
      id: event.id || event.slug || event.title,
      slug: event.slug || null,
      title: event.title || '',
      shortDate,
      date,
      timeLabel: formatRoadmapTimeRange(event),
      route: event.route || (event.slug ? `/datara/events/${event.slug}` : null),
      status,
      statusLabel: EVENT_STATUS_LABEL[status] || EVENT_STATUS_LABEL[EVENT_STATUS.UPCOMING],
    };
  });
}

/**
 * Selects published events that have no start date yet so `/datara/schedule`
 * can display them in a separate Upcoming group with "Date to be announced".
 */
export function selectUndatedUpcomingEvents(events = []) {
  return onlyPublished(events)
    .filter((event) => !getEventStartDateKey(event))
    .slice()
    .sort((a, b) => {
      const orderCmp = compareNullsLast(a.display_order, b.display_order);
      if (orderCmp !== 0) return orderCmp;
      return (a.title || '').localeCompare(b.title || '');
    })
    .map((event) => ({
      id: event.id || event.slug || event.title,
      title: event.title || '',
      description: event.short_description || event.description || '',
      startTime: 'Date to be announced',
      endTime: null,
      venue: event.venue || 'TBD',
      route: event.route || (event.slug ? `/datara/events/${event.slug}` : null),
      status: EVENT_STATUS_LABEL[EVENT_STATUS.UPCOMING],
      eventSlug: event.slug || null,
    }));
}
