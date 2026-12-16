// DATARA '27 shared constants. Only confirmed facts live here.
// Anything unconfirmed stays TBD and must not be added to this file.

export const TIMEZONE = 'Asia/Kolkata';

// India has no daylight saving time, so a fixed offset is safe.
export const IST_OFFSET = '+05:30';

// Row status that makes content publicly visible. Person 2 must confirm the
// real value; every selector reads it from here so it is a one-line change.
export const PUBLISHED_STATUS = 'published';

// Main Day: 16 Jan 2027.
// The countdown targets 10:00 AM (start of Department Day) and the "during"
// phase lasts until 3:30 PM (end of the Pro Show in Person 1's schedule).
// Change here if the organisers want a different boundary.
export const MAIN_DAY = Object.freeze({
  date: '2027-01-16',
  start: '2027-01-16T10:00:00+05:30',
  end: '2027-01-16T15:30:00+05:30',
});

export const EMPTY_SCHEDULE_MESSAGE = 'Schedule will be announced soon';
