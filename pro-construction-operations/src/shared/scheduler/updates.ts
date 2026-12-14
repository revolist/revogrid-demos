import type { EventSchedulerEventEntity } from '@revolist/scheduler';
import { CONSTRUCTION_MODEL, resourceNameKey } from '../data/model';
import type { ConstructionModel, ConstructionTask } from '../types';
import { taskDatesFor } from './dates';

interface SchedulerTaskChanges {
  readonly events?: readonly EventSchedulerEventEntity[];
  readonly event?: EventSchedulerEventEntity;
}

function workflowStatusFor(
  event: EventSchedulerEventEntity,
  task: ConstructionTask,
): ConstructionTask['workflowStatus'] {
  const status = event.status;
  if (
    status === 'not-started' ||
    status === 'in-progress' ||
    status === 'done' ||
    status === 'blocked'
  ) {
    return status;
  }
  return task.workflowStatus;
}

export function applySchedulerTaskChanges(
  tasks: ConstructionTask[],
  detail: SchedulerTaskChanges,
  model: ConstructionModel = CONSTRUCTION_MODEL,
): ConstructionTask[] {
  const events = new Map(
    (detail?.event ? [detail.event] : (detail?.events ?? [])).map((event) => [
      String(event.id),
      event,
    ]),
  );
  const resources = new Map(
    model.resources.map((resource) => [String(resource.id), resource]),
  );
  return tasks.map((task) => {
    const event = events.get(task.id);
    if (!event || task.entityKind === 'supplemental') return task;
    const resourceIds =
      event.resourceIds ?? (event.resourceId == null ? [] : [event.resourceId]);
    const schedulerResourceIds = resourceIds.map(String);
    const resource = resources.get(schedulerResourceIds[0]);
    const resourceName = schedulerResourceIds
      .map((id) => resources.get(id)?.name ?? id)
      .join(', ');
    const reassigned =
      resource &&
      resourceNameKey(resource.name) !== resourceNameKey(task.resourceName);
    return {
      ...task,
      name: event.title ?? task.name,
      ...taskDatesFor(event),
      resourceName,
      schedulerResourceIds,
      calendarId: reassigned
        ? (resource.calendarId ?? task.calendarId)
        : task.calendarId,
      workflowStatus: workflowStatusFor(event, task),
    };
  });
}
