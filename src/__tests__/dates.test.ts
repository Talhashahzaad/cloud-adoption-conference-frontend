import {
  compareDateOnly,
  formatDateOnly,
  isDateOnly,
  parseDateOnly,
  parseLocalDateTime,
  toDateOnly,
  toLocalDateTime,
} from '../utils/dates';

/**
 * These run under whatever TZ the process has. `npm run test:tz` repeats them at UTC-8 and
 * UTC+14, the two ends where a UTC round trip moves the calendar day.
 */
describe('date-only helpers', () => {
  it('keeps the local calendar day at both ends of the day', () => {
    expect(toDateOnly(new Date(2026, 8, 15, 0, 0, 1))).toBe('2026-09-15');
    expect(toDateOnly(new Date(2026, 8, 15, 23, 59, 59))).toBe('2026-09-15');
  });

  it('round-trips without shifting the day', () => {
    for (const value of ['2026-01-01', '2026-03-08', '2026-11-01', '2026-12-31', '2028-02-29']) {
      const parsed = parseDateOnly(value);
      expect(parsed).not.toBeNull();
      expect(toDateOnly(parsed as Date)).toBe(value);
      expect((parsed as Date).getHours()).toBe(0);
    }
  });

  it('does not go through UTC (the bug this guards against)', () => {
    const picked = new Date(2026, 8, 15, 23, 30); // late evening local time
    expect(toDateOnly(picked)).toBe('2026-09-15');
    const earlyMorning = new Date(2026, 8, 15, 0, 30);
    expect(toDateOnly(earlyMorning)).toBe('2026-09-15');
  });

  it('rejects malformed and impossible dates', () => {
    for (const value of ['', '2026-9-15', '15/09/2026', '2026-02-30', '2026-13-01', '2027-02-29', 'not a date', null, undefined]) {
      expect(parseDateOnly(value)).toBeNull();
      expect(isDateOnly(value)).toBe(false);
    }
  });

  it('orders dates and treats equal bounds as equal (inclusive ranges)', () => {
    expect(compareDateOnly('2026-09-15', '2026-09-16')).toBe(-1);
    expect(compareDateOnly('2026-10-01', '2026-09-30')).toBe(1);
    expect(compareDateOnly('2026-09-15', '2026-09-15')).toBe(0);
  });

  it('formats the same day it was given', () => {
    expect(formatDateOnly('2026-09-15')).toBe('Sep 15, 2026');
    expect(formatDateOnly('2026-01-01')).toBe('Jan 1, 2026');
    expect(formatDateOnly('')).toBe('—');
    expect(formatDateOnly('garbage', undefined, 'n/a')).toBe('n/a');
  });

  it('round-trips local date-times', () => {
    const value = '2026-09-20 14:05';
    const parsed = parseLocalDateTime(value);
    expect(parsed).not.toBeNull();
    expect(toLocalDateTime(parsed as Date)).toBe(value);
    expect(parseLocalDateTime('2026-09-20 24:00')).toBeNull();
    expect(parseLocalDateTime('2026-09-20')).toBeNull();
  });
});
