import type {
  EventSchedulerEventChangedDetail,
  EventSchedulerEventEntity,
} from '@revolist/scheduler';
import { formatLocalIsoDateTimeInTimeZone } from '@revolist/ui/date-utils';
import { addDays } from '@revolist/ui/dates';
import { CONSTRUCTION_MODEL } from '../data/model';
import { CONSTRUCTION_TIME_ZONE } from '../data/time-zone';
import type { ConstructionTask } from '../types';

const resourceNames = new Map(
  CONSTRUCTION_MODEL.resources.map(({ id, name }) => [
    String(id),
    String(name),
  ]),
);

function localDateTime(value: string) {
  return formatLocalIsoDateTimeInTimeZone(
    new Date(value),
    CONSTRUCTION_TIME_ZONE,
  );
}

function commitSchedulerEvent(
  task: ConstructionTask,
  event: EventSchedulerEventEntity,
) {
  const end = localDateTime(event.endDateTime);
  const exclusiveEndDate = end.slice(0, 10);
  const resourceIds =
    event.resourceIds ?? (event.resourceId == null ? [] : [event.resourceId]);
  const schedulerResourceIds = resourceIds.map(String);
  return {
    ...task,
    name: event.title ?? task.name,
    startDate: localDateTime(event.startDateTime).slice(0, 10),
    endDate: end.endsWith('T00:00:00')
      ? addDays(exclusiveEndDate, -1)
      : exclusiveEndDate,
    workflowStatus: event.status ?? task.workflowStatus,
    schedulerResourceIds,
    resourceName: schedulerResourceIds
      .map((id) => resourceNames.get(id) ?? id)
      .join(', '),
  };
}

export function applySchedulerTaskChanges(
  tasks: ConstructionTask[],
  { event }: Pick<EventSchedulerEventChangedDetail, 'event'>,
): ConstructionTask[] {
  return tasks.map((task) =>
    task.id === String(event.id) ? commitSchedulerEvent(task, event) : task,
  );
}
