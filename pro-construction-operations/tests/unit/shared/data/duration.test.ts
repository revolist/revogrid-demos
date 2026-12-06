import { describe, expect, it } from 'vitest';
import { workingDurationDays } from '../../../../src/shared/data/duration';

const week = {
  startDate: '2026-03-02',
  endDate: '2026-03-08',
  type: 'task',
} as const;

describe('Working duration', () => {
  it('uses the assigned calendar and inclusive dates', () => {
    expect(workingDurationDays(week)).toBe(5);
    expect(
      workingDurationDays({ ...week, calendarId: 'cal-site_mon_sat' }),
    ).toBe(6);
    expect(workingDurationDays({ ...week, endDate: week.startDate })).toBe(1);
  });

  it('skips holidays only when they fall on working dates in the range', () => {
    const calendar = {
      workingDays: [1, 2, 3, 4, 5],
      holidays: ['2026-03-02', '2026-03-02', '2026-03-07', '2026-03-10'],
    };
    expect(workingDurationDays(week, calendar)).toBe(4);
  });

  it('returns zero for milestones and reversed ranges', () => {
    expect(workingDurationDays({ ...week, type: 'milestone' })).toBe(0);
    expect(workingDurationDays({ ...week, endDate: '2026-02-28' })).toBe(0);
  });
});
