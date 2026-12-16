import { EVENT_STATUS, getEventStatus, getEventWindow, getStatusForRange } from '../utils/eventStatus';

const at = (iso) => new Date(iso);

describe('getStatusForRange', () => {
  const start = '2027-01-16T10:00:00+05:30';
  const end = '2027-01-16T13:00:00+05:30';

  test('upcoming before start', () => {
    expect(getStatusForRange(start, end, at('2027-01-16T04:29:59Z'))).toBe(EVENT_STATUS.UPCOMING);
  });

  test('live exactly at start (start is inclusive)', () => {
    expect(getStatusForRange(start, end, at('2027-01-16T04:30:00Z'))).toBe(EVENT_STATUS.LIVE);
  });

  test('live just before end', () => {
    expect(getStatusForRange(start, end, at('2027-01-16T07:29:59Z'))).toBe(EVENT_STATUS.LIVE);
  });

  test('completed exactly at end (end is exclusive)', () => {
    expect(getStatusForRange(start, end, at('2027-01-16T07:30:00Z'))).toBe(EVENT_STATUS.COMPLETED);
  });

  test('without an end, lasts until the end of the IST day', () => {
    expect(getStatusForRange(start, null, at('2027-01-16T18:29:59Z'))).toBe(EVENT_STATUS.LIVE);
    expect(getStatusForRange(start, null, at('2027-01-16T18:30:00Z'))).toBe(EVENT_STATUS.COMPLETED);
  });

  test('null for missing/invalid start, invalid end, or end before start', () => {
    expect(getStatusForRange(null, end, at('2027-01-16T05:00:00Z'))).toBeNull();
    expect(getStatusForRange('junk', end, at('2027-01-16T05:00:00Z'))).toBeNull();
    expect(getStatusForRange(start, 'junk', at('2027-01-16T05:00:00Z'))).toBeNull();
    expect(getStatusForRange(end, start, at('2027-01-16T05:00:00Z'))).toBeNull();
    expect(getStatusForRange(start, end, 'junk')).toBeNull();
  });
});

describe('getEventWindow', () => {
  test('combines IST date and time columns', () => {
    const w = getEventWindow({
      start_date: '2027-01-16', start_time: '10:00',
      end_date: '2027-01-16', end_time: '13:00',
    });
    expect(w.start.toISOString()).toBe('2027-01-16T04:30:00.000Z');
    expect(w.end.toISOString()).toBe('2027-01-16T07:30:00.000Z');
  });

  test('multi-day event with no times spans whole IST days', () => {
    const w = getEventWindow({ start_date: '2026-12-14', end_date: '2027-01-23' });
    expect(w.start.toISOString()).toBe('2026-12-13T18:30:00.000Z');
    // End is the start of 24 Jan IST, so all of 23 Jan counts as inside.
    expect(w.end.toISOString()).toBe('2027-01-23T18:30:00.000Z');
  });

  test('missing end_date falls back to the start date', () => {
    const w = getEventWindow({ start_date: '2027-01-16', start_time: '10:00', end_time: '13:00' });
    expect(w.end.toISOString()).toBe('2027-01-16T07:30:00.000Z');
  });

  test('null when start_date is missing or any value is malformed', () => {
    expect(getEventWindow(null)).toBeNull();
    expect(getEventWindow({})).toBeNull();
    expect(getEventWindow({ start_date: null })).toBeNull();
    expect(getEventWindow({ start_date: '2027-02-30' })).toBeNull();
    expect(getEventWindow({ start_date: '2027-01-16', start_time: '25:00' })).toBeNull();
    expect(getEventWindow({ start_date: '2027-01-16', end_date: '2027-01-15' })).toBeNull();
    expect(
      getEventWindow({ start_date: '2027-01-16', start_time: '13:00', end_time: '10:00' })
    ).toBeNull();
  });
});

describe('getEventStatus (confirmed DATARA windows)', () => {
  const departmentDay = {
    start_date: '2027-01-16', start_time: '10:00',
    end_date: '2027-01-16', end_time: '13:00',
  };
  const proShow = {
    start_date: '2027-01-16', start_time: '14:00',
    end_date: '2027-01-16', end_time: '15:00',
  };
  const hacknsky = { start_date: '2027-01-22', end_date: '2027-01-23' };
  const eventPeriod = { start_date: '2026-12-14', end_date: '2027-01-23' };

  test('Department Day', () => {
    expect(getEventStatus(departmentDay, at('2027-01-15T12:00:00Z'))).toBe('upcoming');
    expect(getEventStatus(departmentDay, at('2027-01-16T05:00:00Z'))).toBe('live');
    expect(getEventStatus(departmentDay, at('2027-01-16T08:00:00Z'))).toBe('completed');
  });

  test('Pro Show is upcoming during the lunch gap after Department Day', () => {
    // 1:30 PM IST
    expect(getEventStatus(proShow, at('2027-01-16T08:00:00Z'))).toBe('upcoming');
    // 2:30 PM IST
    expect(getEventStatus(proShow, at('2027-01-16T09:00:00Z'))).toBe('live');
    // 3:00 PM IST
    expect(getEventStatus(proShow, at('2027-01-16T09:30:00Z'))).toBe('completed');
  });

  test('HACKnSKY stays live through all of 23 Jan IST and completes at midnight', () => {
    // 23 Jan 23:59 IST
    expect(getEventStatus(hacknsky, at('2027-01-23T18:29:00Z'))).toBe('live');
    // 24 Jan 00:00 IST
    expect(getEventStatus(hacknsky, at('2027-01-23T18:30:00Z'))).toBe('completed');
  });

  test('overall period', () => {
    expect(getEventStatus(eventPeriod, at('2026-12-13T18:29:00Z'))).toBe('upcoming');
    expect(getEventStatus(eventPeriod, at('2026-12-13T18:30:00Z'))).toBe('live');
  });

  test('open-ended event ("starts 15 Dec onwards") is upcoming, then unknown', () => {
    const preEvents = { start_date: '2026-12-15' };
    expect(getEventWindow(preEvents).end).toBeNull();
    expect(getEventStatus(preEvents, at('2026-12-14T00:00:00Z'))).toBe('upcoming');
    // After the start we do not know whether it has finished, so no status.
    expect(getEventStatus(preEvents, at('2026-12-16T00:00:00Z'))).toBeNull();
    expect(getEventStatus(preEvents, at('2027-03-01T00:00:00Z'))).toBeNull();
  });

  test('unconfirmed dates give null, never a guess', () => {
    expect(getEventStatus({ start_date: null, end_date: null }, at('2027-01-16T05:00:00Z'))).toBeNull();
  });
});
