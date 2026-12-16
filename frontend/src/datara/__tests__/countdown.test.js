import { act, renderHook } from '@testing-library/react';
import { COUNTDOWN_PHASE, getCountdownState, splitDuration } from '../utils/countdown';
import { useCountdown } from '../hooks/useCountdown';
import { MAIN_DAY } from '../config';

describe('splitDuration', () => {
  test('splits into d/h/m/s', () => {
    const ms = ((2 * 24 + 3) * 60 * 60 + 4 * 60 + 5) * 1000 + 999;
    expect(splitDuration(ms)).toEqual({ days: 2, hours: 3, minutes: 4, seconds: 5 });
  });

  test('clamps negative, NaN and Infinity-like input to zero', () => {
    const zero = { days: 0, hours: 0, minutes: 0, seconds: 0 };
    expect(splitDuration(-5)).toEqual(zero);
    expect(splitDuration(NaN)).toEqual(zero);
    expect(splitDuration(undefined)).toEqual(zero);
  });
});

describe('getCountdownState (Main Day, 16 Jan 2027 IST)', () => {
  test('before: counts down to 10:00 AM IST', () => {
    // 15 Jan 2027, 10:00 AM IST = exactly 24h before
    const s = getCountdownState(new Date('2027-01-15T04:30:00Z'));
    expect(s.phase).toBe(COUNTDOWN_PHASE.BEFORE);
    expect(s.parts).toEqual({ days: 1, hours: 0, minutes: 0, seconds: 0 });
    expect(s.remainingMs).toBe(24 * 60 * 60 * 1000);
  });

  test('last second before start is still "before" with 1 second left', () => {
    const s = getCountdownState(new Date('2027-01-16T04:29:59Z'));
    expect(s.phase).toBe(COUNTDOWN_PHASE.BEFORE);
    expect(s.parts.seconds).toBe(1);
  });

  test('during: from 10:00 AM IST up to but not including 3:30 PM IST', () => {
    expect(getCountdownState(new Date('2027-01-16T04:30:00Z')).phase).toBe(COUNTDOWN_PHASE.DURING);
    expect(getCountdownState(new Date('2027-01-16T09:59:59Z')).phase).toBe(COUNTDOWN_PHASE.DURING);
  });

  test('after: from 3:30 PM IST onwards, with zeroed parts', () => {
    const s = getCountdownState(new Date('2027-01-16T10:00:00Z'));
    expect(s.phase).toBe(COUNTDOWN_PHASE.AFTER);
    expect(s.parts).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });

  test('invalid now or target gives phase null', () => {
    expect(getCountdownState('junk').phase).toBeNull();
    expect(getCountdownState(new Date(), null).phase).toBeNull();
    expect(
      getCountdownState(new Date(), { start: '2027-01-16T15:00:00+05:30', end: '2027-01-16T10:00:00+05:30' }).phase
    ).toBeNull();
  });
});

describe('useCountdown', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('ticks every second and reaches the "during" phase', () => {
    jest.setSystemTime(new Date('2027-01-16T04:29:58Z'));
    const { result } = renderHook(() => useCountdown(MAIN_DAY));

    expect(result.current.phase).toBe('before');
    expect(result.current.parts.seconds).toBe(2);

    act(() => { jest.advanceTimersByTime(1000); });
    expect(result.current.phase).toBe('before');
    expect(result.current.parts.seconds).toBe(1);

    act(() => { jest.advanceTimersByTime(1000); });
    expect(result.current.phase).toBe('during');
  });

  test('stops ticking after the event is over', () => {
    jest.setSystemTime(new Date('2027-01-16T09:59:59Z'));
    const { result } = renderHook(() => useCountdown(MAIN_DAY));
    expect(result.current.phase).toBe('during');

    act(() => { jest.advanceTimersByTime(1000); });
    expect(result.current.phase).toBe('after');
    expect(jest.getTimerCount()).toBe(0);
  });

  test('clears its timer on unmount', () => {
    jest.setSystemTime(new Date('2027-01-10T00:00:00Z'));
    const { unmount } = renderHook(() => useCountdown(MAIN_DAY));
    expect(jest.getTimerCount()).toBe(1);
    unmount();
    expect(jest.getTimerCount()).toBe(0);
  });

  test('starts directly in "after" when opened after the event', () => {
    jest.setSystemTime(new Date('2027-02-01T00:00:00Z'));
    const { result } = renderHook(() => useCountdown(MAIN_DAY));
    expect(result.current.phase).toBe('after');
    expect(jest.getTimerCount()).toBe(0);
  });
});
