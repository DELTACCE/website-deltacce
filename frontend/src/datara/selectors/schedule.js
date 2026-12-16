import { EMPTY_SCHEDULE_MESSAGE } from '../config';
import { formatISTDate, formatISTTime, getISTDateKey, toDate } from '../utils/datetime';
import { getStatusForRange } from '../utils/eventStatus';
import { compareNullsLast, onlyPublished } from './visibility';

const UNDATED_LABEL = 'Date to be announced';

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

// A start of just "2026-12-14" means the day is known but the time is not.
function isDateOnly(value) {
  return typeof value === 'string' && DATE_ONLY_RE.test(value.trim());
}

function timeLabel(start, end, timeUnknown) {
  if (!start || timeUnknown) return 'Time to be announced';
  const from = formatISTTime(start);
  return end ? `${from} \u2013 ${formatISTTime(end)}` : from;
}

/**
 * Turn raw schedule rows into what the schedule UI needs.
 *
 *   selectSchedule(rows, { eventId, now })
 *   -> { groups: [{ dateKey, dateLabel, items: [...] }], isEmpty, emptyMessage }
 *
 * - Only published rows are used.
 * - `eventId` (optional) limits rows to one event.
 * - Items sort by start time, then display_order (nulls last), then title.
 * - Items are grouped by their IST calendar date, earliest date first.
 * - Rows without a valid start go into a last "Date to be announced" group
 *   rather than being dropped.
 * - Each item gets `startsAt`, `endsAt` (Date or null), `timeUnknown` (true when
 *   start_datetime is a date only), `timeLabel` and
 *   `timing` ('upcoming' | 'live' | 'completed' | null).
 */
export function selectSchedule(rows, { eventId, now = new Date() } = {}) {
  const prepared = onlyPublished(rows)
    .filter((row) => eventId === undefined || eventId === null || row.event_id === eventId)
    .map((row) => {
      const startsAt = toDate(row.start_datetime);
      const rawEnd = toDate(row.end_datetime);
      // An end before the start is bad data. Ignore the end, keep the item.
      const timeUnknown = isDateOnly(row.start_datetime);
      // A date-only item has no real time, so it also has no real end or timing.
      const endsAt = !timeUnknown && rawEnd && startsAt && rawEnd.getTime() >= startsAt.getTime() ? rawEnd : null;
      return {
        ...row,
        startsAt,
        endsAt,
        timeUnknown,
        timeLabel: timeLabel(startsAt, endsAt, timeUnknown),
        timing: startsAt && endsAt ? getStatusForRange(startsAt, endsAt, now) : null,
      };
    });

  prepared.sort((a, b) => {
    if (a.startsAt && b.startsAt) {
      // Same IST day: items with a real time come before items with an unknown
      // time, so a placeholder midnight never sorts ahead of a timed session.
      if (getISTDateKey(a.startsAt) === getISTDateKey(b.startsAt) && a.timeUnknown !== b.timeUnknown) {
        return a.timeUnknown ? 1 : -1;
      }
      if (a.startsAt.getTime() !== b.startsAt.getTime()) {
        return a.startsAt.getTime() - b.startsAt.getTime();
      }
    }
    if (a.startsAt && !b.startsAt) return -1;
    if (!a.startsAt && b.startsAt) return 1;
    const byOrder = compareNullsLast(a.display_order, b.display_order);
    if (byOrder !== 0) return byOrder;
    return String(a.title || '').localeCompare(String(b.title || ''));
  });

  const groups = [];
  const byKey = new Map();
  prepared.forEach((item) => {
    const dateKey = item.startsAt ? getISTDateKey(item.startsAt) : null;
    let group = byKey.get(dateKey);
    if (!group) {
      group = {
        dateKey,
        dateLabel: dateKey ? formatISTDate(item.startsAt) : UNDATED_LABEL,
        items: [],
      };
      byKey.set(dateKey, group);
      groups.push(group);
    }
    group.items.push(item);
  });

  return { groups, isEmpty: groups.length === 0, emptyMessage: EMPTY_SCHEDULE_MESSAGE };
}
