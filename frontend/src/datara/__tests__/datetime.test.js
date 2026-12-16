import {
  parseISTDateTime,
  toDate,
  getISTDateKey,
  toISTStamp,
  startOfISTDay,
  startOfNextISTDay,
  formatISTDate,
  formatISTTime,
} from '../utils/datetime';

describe('parseISTDateTime', () => {
  test('reads wall-clock time as IST (UTC+05:30)', () => {
    expect(parseISTDateTime('2027-01-16', '10:00').toISOString()).toBe('2027-01-16T04:30:00.000Z');
  });

  test('defaults to midnight IST', () => {
    expect(parseISTDateTime('2027-01-16').toISOString()).toBe('2027-01-15T18:30:00.000Z');
  });

  test('accepts HH:mm:ss', () => {
    expect(parseISTDateTime('2027-01-16', '14:00:30').toISOString()).toBe('2027-01-16T08:30:30.000Z');
  });

  test.each([
    ['2027-02-30', '10:00'],
    ['2027-13-01', '10:00'],
    ['2027-1-1', '10:00'],
    ['16-01-2027', '10:00'],
    ['2027-01-16', '24:00'],
    ['2027-01-16', '9:00'],
    ['2027-01-16', 'ten'],
    [null, '10:00'],
    ['2027-01-16', null],
  ])('rejects %p %p', (d, t) => {
    expect(parseISTDateTime(d, t)).toBeNull();
  });
});

describe('toDate', () => {
  test('treats strings without an offset as IST', () => {
    expect(toDate('2027-01-16T10:00:00').toISOString()).toBe('2027-01-16T04:30:00.000Z');
    expect(toDate('2027-01-16 10:00:00').toISOString()).toBe('2027-01-16T04:30:00.000Z');
  });

  test('respects an explicit offset or Z', () => {
    expect(toDate('2027-01-16T10:00:00+05:30').toISOString()).toBe('2027-01-16T04:30:00.000Z');
    expect(toDate('2027-01-16T10:00:00Z').toISOString()).toBe('2027-01-16T10:00:00.000Z');
  });

  test('date-only strings mean midnight IST, not midnight UTC', () => {
    expect(toDate('2027-01-16').toISOString()).toBe('2027-01-15T18:30:00.000Z');
  });

  test('clones Date inputs and accepts epoch numbers', () => {
    const original = new Date('2027-01-16T00:00:00Z');
    const copy = toDate(original);
    expect(copy).not.toBe(original);
    expect(copy.getTime()).toBe(original.getTime());
    expect(toDate(0).getTime()).toBe(0);
  });

  test.each([[''], ['   '], ['not a date'], [null], [undefined], [{}], [new Date('x')]])(
    'returns null for %p',
    (value) => {
      expect(toDate(value)).toBeNull();
    }
  );
});

describe('IST calendar helpers', () => {
  test('getISTDateKey uses the IST day, not the UTC day', () => {
    // 20:00 UTC on 15 Jan is already 01:30 IST on 16 Jan.
    expect(getISTDateKey('2027-01-15T20:00:00Z')).toBe('2027-01-16');
    // 18:29 UTC on 15 Jan is 23:59 IST on 15 Jan.
    expect(getISTDateKey('2027-01-15T18:29:00Z')).toBe('2027-01-15');
    expect(getISTDateKey('garbage')).toBeNull();
  });

  test('toISTStamp gives an IST wall-clock stamp', () => {
    expect(toISTStamp('2027-01-16T04:30:00Z')).toBe('20270116T100000');
  });

  test('startOfISTDay and startOfNextISTDay bound the IST day', () => {
    expect(startOfISTDay('2027-01-16T04:30:00Z').toISOString()).toBe('2027-01-15T18:30:00.000Z');
    expect(startOfNextISTDay('2027-01-16T04:30:00Z').toISOString()).toBe('2027-01-16T18:30:00.000Z');
  });

  test('formatISTDate and formatISTTime', () => {
    expect(formatISTDate('2027-01-16T04:30:00Z')).toBe('Saturday, 16 January 2027');
    expect(formatISTDate('bad')).toBe('');
    expect(formatISTTime('2027-01-16T04:30:00Z')).toBe('10:00 AM');
    expect(formatISTTime('2027-01-16T08:30:00Z')).toBe('2:00 PM');
    expect(formatISTTime('2027-01-15T18:30:00Z')).toBe('12:00 AM');
    expect(formatISTTime('2027-01-16T06:30:00Z')).toBe('12:00 PM');
    expect(formatISTTime('bad')).toBe('');
  });
});
