import { addDays } from '@revolist/ui/dates';
import { workingDurationDays } from '../data/duration';
import type { ConstructionTask } from '../types';

type TaskRange = Pick<ConstructionTask, 'startDate' | 'endDate'>;

export function remainingWorkRanges(
  reservation: ConstructionTask,
  tasks: readonly ConstructionTask[],
): TaskRange[] {
  const execution = tasks
    .filter(
      (task) =>
        task.parentId === reservation.parentId &&
        task.entityKind === 'execution' &&
        task.type === 'task' &&
        task.startDate <= reservation.endDate &&
        task.endDate >= reservation.startDate,
    )
    .sort((left, right) => left.startDate.localeCompare(right.startDate));
  const gaps: TaskRange[] = [];
  let startDate = reservation.startDate;

  for (const task of execution) {
    if (task.startDate > startDate) {
      gaps.push({ startDate, endDate: addDays(task.startDate, -1) });
    }
    const nextDate = addDays(task.endDate, 1);
    if (nextDate > startDate) startDate = nextDate;
    if (startDate > reservation.endDate) break;
  }
  if (startDate <= reservation.endDate) {
    gaps.push({ startDate, endDate: reservation.endDate });
  }

  return gaps.filter(
    (range) => workingDurationDays({ ...reservation, ...range }) > 0,
  );
}
