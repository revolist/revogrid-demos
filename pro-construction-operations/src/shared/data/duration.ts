import type { ConstructionTask } from '../types';
import { CONSTRUCTION_MODEL } from './model';

const DAY_MS = 86_400_000;
const durationFormat = new Intl.NumberFormat(undefined, {
  style: 'unit',
  unit: 'day',
  unitDisplay: 'long',
});
export const constructionPrimaryCalendar = 'cal-site_mon_fri';
const calendars = new Map(
  CONSTRUCTION_MODEL.calendars.map((calendar) => [calendar.id, calendar]),
);

type DurationTask = Pick<
  ConstructionTask,
  'startDate' | 'endDate' | 'calendarId' | 'type'
>;

interface WorkingCalendar {
  workingDays: readonly number[];
  holidays?: readonly string[];
}

export function workingDurationDays(
  task: DurationTask,
  calendar: WorkingCalendar = calendars.get(task.calendarId) ??
    calendars.get(constructionPrimaryCalendar),
): number {
  if (task.type === 'milestone' || !task.startDate || !task.endDate) return 0;

  // Construction schedules use inclusive civil dates. UTC keeps their day
  // boundaries stable when the demo is opened in another time zone.
  const start = Date.parse(task.startDate.slice(0, 10));
  const end = Date.parse(task.endDate.slice(0, 10));
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;

  const span = (end - start) / DAY_MS + 1;
  const weekdays = new Set(calendar.workingDays);
  let total = Math.floor(span / 7) * weekdays.size;
  const firstDay = new Date(start).getUTCDay() || 7;
  for (let offset = 0; offset < span % 7; offset++) {
    if (weekdays.has(((firstDay + offset - 1) % 7) + 1)) total++;
  }
  for (const date of new Set(calendar.holidays)) {
    const time = Date.parse(date);
    if (
      time >= start &&
      time <= end &&
      weekdays.has(new Date(time).getUTCDay() || 7)
    )
      total--;
  }
  return total;
}

export function formatWorkingDurationDays(task: DurationTask): string {
  return durationFormat.format(workingDurationDays(task));
}
