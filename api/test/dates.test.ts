import { describe, expect, it } from 'vitest';
import { dayKey, daysInRange, isDay, isoWeekday } from '../src/lib/dates.js';

describe('dates', () => {
  it('gives the day of a timestamp', () => {
    expect(dayKey(new Date('2026-06-15T12:00:00+08:00'))).toBe('2026-06-15');
  });

  it('lists every day in a range', () => {
    expect(daysInRange('2026-06-29', '2026-07-01')).toEqual(['2026-06-29', '2026-06-30', '2026-07-01']);
  });

  it('numbers weekdays from Monday', () => {
    expect(isoWeekday('2026-06-01')).toBe(1);
    expect(isoWeekday('2026-06-07')).toBe(7);
  });

  it('accepts only YYYY-MM-DD days', () => {
    expect(isDay('2026-06-01')).toBe(true);
    expect(isDay('June 1')).toBe(false);
  });
});
