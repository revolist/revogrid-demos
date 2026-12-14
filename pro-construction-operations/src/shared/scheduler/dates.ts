import {
  formatIsoDateInTimeZone,
  parseZonedDateTimeControlValue,
} from '@revolist/ui/date-utils';
import { addDays } from '@revolist/ui/dates';
import type { EventSchedulerEventEntity } from '@revolist/scheduler';
import { CONSTRUCTION_TIME_ZONE } from '../data/time-zone';
import type { ConstructionTask } from '../types';

type TaskDates = Pick<ConstructionTask, 'startDate' | 'endDate'>;
type EventDates = Pick<
  EventSchedulerEventEntity,
  'startDateTime' | 'endDateTime'
>;

function midnightInSydney(date: string): string {
  const value = parseZonedDateTimeControlValue(
    `${date.slice(0, 10)}T00:00`,
    CONSTRUCTION_TIME_ZONE,
  );
  if (!value) throw new RangeError(`Invalid construction date: ${date}`);
  return value.toISOString();
}

export function schedulerDatesFor(task: TaskDates): EventDates {
  return {
    startDateTime: midnightInSydney(task.startDate),
    endDateTime: midnightInSydney(addDays(task.endDate, 1)),
  };
}

export function taskDatesFor(event: EventDates): TaskDates {
  // Scheduler endpoints are exclusive instants; Gantt uses inclusive civil dates.
  const lastOccupiedInstant = new Date(Date.parse(event.endDateTime) - 1);
  return {
    startDate: formatIsoDateInTimeZone(
      new Date(event.startDateTime),
      CONSTRUCTION_TIME_ZONE,
    ),
    endDate: formatIsoDateInTimeZone(
      lastOccupiedInstant,
      CONSTRUCTION_TIME_ZONE,
    ),
  };
}
