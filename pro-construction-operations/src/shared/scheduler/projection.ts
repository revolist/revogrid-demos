import type { EventSchedulerEventEntity } from '@revolist/scheduler';
import type { ConstructionTask } from '../types';
import { constructionAssignmentsFor } from '../data/assignments';
import { CONSTRUCTION_MODEL } from '../data/model';
import { schedulerDatesFor } from './dates';
import { remainingWorkRanges } from './reservations';

export function schedulerResourcesFor(
  source: ConstructionTask[],
  model = CONSTRUCTION_MODEL,
) {
  const resourceIds = new Set(
    constructionAssignmentsFor(source, model).map((assignment) =>
      String(assignment.resourceId),
    ),
  );
  return model.resources
    .filter((resource) => resourceIds.has(String(resource.id)))
    .map((resource) => ({
      id: resource.id,
      name: resource.name,
      role: resource.role,
      avatarUrl: resource.avatarUrl,
      color: resource.role === 'crew' ? '#26837e' : '#2c6883',
    }));
}

export function schedulerEventsFor(
  source: ConstructionTask[],
  model = CONSTRUCTION_MODEL,
): EventSchedulerEventEntity[] {
  const assignmentByTask = new Map(
    constructionAssignmentsFor(source, model).map((assignment) => [
      String(assignment.taskId),
      assignment,
    ]),
  );
  const parentIds = new Set(source.map((task) => task.parentId));
  return source.flatMap((task) => {
    const assignment = assignmentByTask.get(task.id);
    if (!assignment || task.type === 'summary' || parentIds.has(task.id)) {
      return [];
    }
    const event: EventSchedulerEventEntity = {
      id: task.id,
      resourceId: String(assignment.resourceId),
      title: String(task.name),
      ...schedulerDatesFor(task),
      status: task.workflowStatus,
      color: task.department === 'fabrication' ? '#26837e' : '#2c6883',
    };
    if (task.entityKind !== 'supplemental') return [event];

    return remainingWorkRanges(task, source).map((range) => ({
      ...event,
      id: `${task.id}:${range.startDate}:${range.endDate}`,
      ...schedulerDatesFor(range),
      readonly: true,
      notes:
        'Reserved for work not yet detailed. Update the schedule activities to change this reservation.',
    }));
  });
}
