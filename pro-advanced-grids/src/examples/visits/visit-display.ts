import type { ISODateString } from '@revolist/ui/dates';
import { fixedDate } from '../../shared/workbench-values';
export const visitDate = (day: number) =>
  fixedDate(day).toISOString().slice(0, 10) as ISODateString;
export const visitStart = fixedDate(0).valueOf();
export const visitDayMs = 86_400_000;
export const visitWeekday = new Intl.DateTimeFormat('en', {
  weekday: 'short',
  timeZone: 'UTC',
});
export function formatVisitWeekday(value: ISODateString): string {
  return visitWeekday.format(new Date(`${value}T00:00:00Z`)).slice(0, 2);
}

export const visitDateLabel = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
export const visitStatusOptions = [
  { value: 'Missed', label: 'Missed' },
  { value: 'Due', label: 'Ready to book' },
  { value: 'Awaiting', label: 'Awaiting' },
  { value: 'Booked', label: 'Confirmed' },
  { value: 'Completed', label: 'Done' },
] as const;
