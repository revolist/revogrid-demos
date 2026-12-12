import type {
  GanttBeforeTaskChangeDetail,
  GanttTimelineRange,
} from '@revolist/gantt';
import { temporalDatePart } from '@revolist/ui/date-utils';
import { applyConstructionTaskPatch } from '../data/updates';
import { allowsConstructionTaskChange } from './validation';
import type { ConstructionTask, LookAheadPeriod } from '../types';

export interface ConstructionTaskChangeResult {
  accepted: boolean;
  tasks: ConstructionTask[];
  refreshProjection: boolean;
}

const STRUCTURAL_TASK_ACTIONS = new Set([
  'create',
  'delete',
  'indent',
  'outdent',
  'convert-to-milestone',
]);

export function allowsLookAheadGesture(
  detail: GanttBeforeTaskChangeDetail & { timelineRange?: GanttTimelineRange },
  period?: LookAheadPeriod,
): boolean {
  if (!period || (detail.action !== 'move' && detail.action !== 'resize')) {
    return true;
  }
  const { startDate, endDate } = detail.timelineRange ?? detail.changes;
  return [startDate, endDate].every((date) => {
    if (!date) return true;
    const day = temporalDatePart(date);
    return day >= period.start && day <= period.end;
  });
}

/**
 * Gantt applies ordinary task-store patches incrementally. A source refresh is
 * only required when the mutation changes the active hierarchy/projection.
 */
export function applyConstructionTaskChange(
  detail: any,
  tasks: ConstructionTask[],
  isMaster: boolean,
  activePeriod?: LookAheadPeriod,
): ConstructionTaskChangeResult {
  if (
    !allowsLookAheadGesture(detail, activePeriod) ||
    !allowsConstructionTaskChange(detail, tasks, isMaster)
  ) {
    return { accepted: false, tasks, refreshProjection: false };
  }
  const patch = detail?.sourcePatch ?? detail?.changes;
  const nextTasks = applyConstructionTaskPatch(tasks, detail);
  const envelopeChanged = tasks.some(
    (task, index) =>
      task.entityKind === 'supplemental' &&
      task.parentId === String(detail.taskId) &&
      nextTasks[index] !== task,
  );
  const refreshProjection =
    STRUCTURAL_TASK_ACTIONS.has(detail?.action) ||
    Boolean(
      patch && ('parentId' in patch || 'type' in patch || 'id' in patch),
    ) ||
    envelopeChanged;
  return {
    accepted: true,
    tasks: nextTasks,
    refreshProjection,
  };
}
