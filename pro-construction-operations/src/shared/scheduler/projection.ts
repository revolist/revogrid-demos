import { parseZonedDateTimeControlValue } from '@revolist/ui/date-utils';
import { addDays } from '@revolist/ui/dates';
import type { ConstructionTask } from '../types';
import { CONSTRUCTION_MODEL } from '../data/model';
import { constructionAssignmentsFor } from '../data/assignments';
import { CONSTRUCTION_TIME_ZONE } from '../data/time-zone';

export function schedulerResourcesFor(
  source: ConstructionTask[],
  model = CONSTRUCTION_MODEL,
) {
  const taskIds = new Set(source.map(({ id }) => id));
  const assignments = [
    ...model.assignments,
    ...constructionAssignmentsFor(source, model.assignments),
  ];
  const resourceIds = new Set(
    assignments
      .filter((assignment) => taskIds.has(String(assignment.taskId)))
      .map((assignment) => String(assignment.resourceId)),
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

function constructionMidnight(date: string): string {
  return parseZonedDateTimeControlValue(
    `${date.slice(0, 10)}T00:00`,
    CONSTRUCTION_TIME_ZONE,
  )!.toISOString();
}

export function schedulerEventsFor(
  source: ConstructionTask[],
  model = CONSTRUCTION_MODEL,
) {
  const resourceIdsByTask = new Map<string, string[]>();
  for (const assignment of constructionAssignmentsFor(
    source,
    model.assignments,
  )) {
    const ids = resourceIdsByTask.get(assignment.taskId) ?? [];
    ids.push(String(assignment.resourceId));
    resourceIdsByTask.set(assignment.taskId, ids);
  }
  return source.flatMap((task) => {
    const resourceIds = resourceIdsByTask.get(task.id);
    const untracked = !resourceIds && task.schedulerResourceIds === undefined;
    if (untracked || task.type === 'summary') {
      return [];
    }
    return [
      {
        id: task.id,
        ...(resourceIds?.length === 1
          ? { resourceId: resourceIds[0] }
          : { resourceIds: resourceIds ?? [] }),
        title: task.name,
        startDateTime: constructionMidnight(task.startDate),
        endDateTime: constructionMidnight(addDays(task.endDate, 1)),
        status: task.workflowStatus,
        color: task.department === 'fabrication' ? '#26837e' : '#2c6883',
      },
    ];
  });
}
