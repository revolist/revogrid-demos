import type { ConstructionTask } from '../types';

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
  assignments: readonly ReturnType<typeof createConstructionAssignment>[],
) {
  const reassigned = tasks.filter(
    (task) => task.schedulerResourceIds !== undefined,
  );
  const reassignedIds = new Set(reassigned.map(({ id }) => id));
  return [
    ...assignments.filter(({ taskId }) => !reassignedIds.has(taskId)),
    ...reassigned.flatMap((task) =>
      (task.schedulerResourceIds ?? []).map((resourceId) =>
        createConstructionAssignment(task.id, resourceId),
      ),
    ),
  ];
}
