import { CONSTRUCTION_MODEL, resourceNameKey } from './model';
import type { ConstructionModel, ConstructionTask } from '../types';

export function createConstructionAssignment(
  taskId: string,
  resourceId: string,
) {
  return {
    id: `assignment:${taskId}:${resourceId}`,
    taskId,
    resourceId,
    allocationUnits: 100,
    responsibility: 'assigned',
  };
}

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
    const ids = task.schedulerResourceIds;
    const resource = resourcesByName.get(resourceNameKey(task.resourceName));
    const resourceIds = ids ?? (resource ? [String(resource.id)] : []);
    const assignment = assignmentsByTask.get(task.id);
    return resourceIds.map((resourceId, index) => ({
      ...assignment,
      id:
        index === 0 && assignment
          ? assignment.id
          : `assignment:${task.id}:${resourceId}`,
      taskId: task.id,
      resourceId,
      allocationUnits: assignment?.allocationUnits ?? 100,
      responsibility: assignment?.responsibility ?? 'assigned',
    }));
  });
}
