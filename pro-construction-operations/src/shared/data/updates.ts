import { addDays } from '@revolist/ui/dates';
import type { ConstructionTask, LookAheadPeriod } from '../types';
import { CONSTRUCTION_MODEL } from './model';

const ENVELOPE_FIELDS = [
  'startDate',
  'endDate',
  'resourceName',
  'calendarId',
] as const;

export function moveLookAheadPeriod(
  period: LookAheadPeriod,
  direction: -1 | 1,
): LookAheadPeriod {
  return {
    start: addDays(period.start, direction * 14),
    end: addDays(period.end, direction * 14),
  };
}
export function applyConstructionTaskPatch(
  tasks: ConstructionTask[],
  detail: any,
): ConstructionTask[] {
  if (detail?.taskId == null) return tasks;
  // Grid mutations include a source patch. The task editor submits its canonical
  // field changes, so accept those too when a framework event omits sourcePatch.
  const patch =
    detail.sourcePatch ??
    (detail.action === 'edit' ? detail.changes : undefined);
  if (!patch || Object.keys(patch).length === 0) return tasks;

  const project = CONSTRUCTION_MODEL.projects.find(
    (item) => item.id === String(detail.taskId),
  );
  if (project) {
    for (const field of [
      'name',
      'startDate',
      'endDate',
      'percentDone',
      'notes',
    ] as const) {
      if (field in patch) project[field] = patch[field] as never;
    }
    // Project rows are intentionally separate from task rows. Return a new task
    // collection so every framework re-projects the edited project summary.
    return [...tasks];
  }

  const taskId = String(detail.taskId);
  const original = tasks.find((task) => task.id === taskId);
  const envelopePatch: Partial<ConstructionTask> = {};
  if (original?.source === 'master') {
    for (const field of ENVELOPE_FIELDS) {
      if (field in patch && patch[field] !== original[field]) {
        envelopePatch[field] = patch[field];
      }
    }
  }
  const envelopeChanged = Object.keys(envelopePatch).length > 0;

  return tasks.map((task) => {
    if (task.id === taskId)
      return {
        ...task,
        ...patch,
        ...('resourceName' in patch ? { schedulerResourceIds: undefined } : {}),
      };
    if (
      envelopeChanged &&
      task.entityKind === 'supplemental' &&
      task.parentId === taskId &&
      ENVELOPE_FIELDS.some(
        (field) =>
          field in envelopePatch && task[field] !== envelopePatch[field],
      )
    ) {
      return {
        ...task,
        ...envelopePatch,
        ...('resourceName' in envelopePatch
          ? { schedulerResourceIds: undefined }
          : {}),
      };
    }
    return task;
  });
}
