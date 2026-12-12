import { CONSTRUCTION_MODEL, resourceNameKey } from './model';
import type { ConstructionModel, ConstructionTask } from '../types';

export function constructionAssignmentsFor(
  tasks: readonly ConstructionTask[],
  model: ConstructionModel = CONSTRUCTION_MODEL,
) {
  const resourcesByName = new Map(
    model.resources.map((resource) => [
      resourceNameKey(resource.name),
      resource,
    ]),
  );
  const assignmentsByTask = new Map(
    model.assignments.map((assignment) => [
      String(assignment.taskId),
      assignment,
    ]),
  );

  return tasks.flatMap((task) => {
    const resource = resourcesByName.get(resourceNameKey(task.resourceName));
    if (!resource) return [];

    const assignment = assignmentsByTask.get(task.id);
    return [
      {
        ...assignment,
        id: assignment?.id ?? `assignment:${task.id}:${resource.id}`,
        taskId: task.id,
        resourceId: resource.id,
        allocationUnits: assignment?.allocationUnits ?? 100,
        responsibility: assignment?.responsibility ?? 'assigned',
      },
    ];
  });
}
