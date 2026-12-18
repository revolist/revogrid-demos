import { GanttPlugin, type GanttTaskTooltipContext } from '@revolist/gantt';
import { rowHeaders } from '@revolist/revogrid-pro';
import { addDays } from '@revolist/ui/dates';
import { createConstructionColumns } from '../columns';
import { createBaseGridBindings } from '../base-grid';
import { CONSTRUCTION_MODEL } from '../data/model';
import { constructionAssignmentsFor } from '../data/assignments';
import {
  constructionPrimaryCalendar,
  formatWorkingDurationDays,
} from '../data/duration';
import { dependenciesFor, trimmedProjectRows } from '../data/projections';
import { constructionTaskBarVisual } from '../services/presentation';
import { CONSTRUCTION_TIME_ZONE } from '../data/time-zone';
import { constructionTimelineFlags } from '../timeline-flags';
import {
  validateConstructionHierarchyAction,
  validateConstructionProjectDrop,
} from '../services/validation';
import type {
  ConstructionGridBindings,
  ConstructionGridOptions,
} from '../grid';
import type { ConstructionTask } from '../types';

const LOOK_AHEAD_CONTEXT_DAYS = 3;

function createRowOrder(expandedRowIds: ReadonlySet<string>): any {
  return {
    prop: 'name',
    previewProp: 'name',
    validateDrop: (context: any) => {
      const store = context.dataItem.providers.data;
      const targetPhysicalIndex = store?.get?.('items')?.[context.targetRow];
      const targetRow =
        targetPhysicalIndex === undefined
          ? undefined
          : store?.get?.('source')?.[targetPhysicalIndex];
      return validateConstructionProjectDrop({
        dropPosition: context.dropPosition,
        movedRows: [...context.items.values()],
        targetExpanded: Boolean(
          targetRow?.id && expandedRowIds.has(String(targetRow.id)),
        ),
        targetRow,
      });
    },
  };
}

export function createGanttBindings(
  options: ConstructionGridOptions,
): ConstructionGridBindings {
  const source = options.sourceForView();
  const sourceById = new Map(source.map((task) => [task.id, task]));
  const parentIds = new Set(source.map((task) => task.parentId));
  const isMaster = options.view === 'master';
  const projectId = isMaster
    ? 'pebblestone-company-master'
    : `pebblestone-${options.selectedProject}`;
  const schedulePreset =
    options.scale === 'fit' ? 'month-quarter' : options.scale;
  const currentGantt = options.getGrid?.()?.gantt;
  // Fit may add a custom level for a narrow pane. Carry it through unrelated
  // binding updates so the runtime can retain the user's zoom and pan.
  const fittedZoom =
    options.scale === 'fit' &&
    options.view !== 'lookahead' &&
    currentGantt?.id === projectId &&
    currentGantt.zoom?.levels?.some((level) => level.id === 'project-fit')
      ? currentGantt.zoom
      : undefined;
  const contextRange =
    options.view === 'lookahead'
      ? {
          startDate: addDays(options.period.start, -LOOK_AHEAD_CONTEXT_DAYS),
          endDate: addDays(options.period.end, LOOK_AHEAD_CONTEXT_DAYS),
        }
      : undefined;
  const base = createBaseGridBindings();
  return {
    ...base,
    filter: { ...base.filter, filterAst: options.filterAst },
    plugins: [GanttPlugin],
    tree: {
      idField: 'id',
      parentIdField: 'parentId',
      rootParentId: null,
      expandedRowIds: new Set(options.expandedRowIds),
    },
    rowHeaders: { ...rowHeaders({ rowDrag: !isMaster }), size: 44 },
    ...(isMaster ? {} : { rowOrder: createRowOrder(options.expandedRowIds) }),
    columns: createConstructionColumns(source, options),
    ganttResources: CONSTRUCTION_MODEL.resources,
    ganttAssignments: constructionAssignmentsFor(options.tasks),
    ganttCalendars: CONSTRUCTION_MODEL.calendars,
    ganttDependencies: dependenciesFor(source),
    gantt: {
      id: projectId,
      name:
        options.view === 'master'
          ? 'Pebblestone Company Master'
          : options.projectName,
      version: '1',
      currency: 'AUD',
      timeZone: CONSTRUCTION_TIME_ZONE,
      primaryCalendarId: constructionPrimaryCalendar,
      updatedAt: '2026-08-17T08:00:00Z',
      initialTimelineWidth: '45%',
      contextMenu: {
        colorPalette: false,
        hidden: {
          add: isMaster,
          convertToMilestone: isMaster,
          delete: true,
          indent: ({
            taskIds,
            tasks,
          }: {
            taskIds: readonly string[];
            tasks: readonly ConstructionTask[];
          }) =>
            isMaster ||
            !validateConstructionHierarchyAction('indent', taskIds, tasks)
              .valid,
          outdent: ({
            taskIds,
            tasks,
          }: {
            taskIds: readonly string[];
            tasks: readonly ConstructionTask[];
          }) =>
            isMaster ||
            !validateConstructionHierarchyAction('outdent', taskIds, tasks)
              .valid,
        },
      },
      zoomPreset: options.view === 'lookahead' ? 'day-week' : schedulePreset,
      ...(fittedZoom ? { zoom: fittedZoom } : {}),
      ...(contextRange ? { timelineRange: contextRange } : {}),
      scrollToTaskOnCellClick: true,
      visuals: {
        milestoneLines: constructionTimelineFlags(
          isMaster ? undefined : options.selectedProject,
        ),
        ...(contextRange
          ? {
              timeRanges: [
                {
                  id: 'lookahead-context-before',
                  startDate: contextRange.startDate,
                  endDate: addDays(options.period.start, -1),
                },
                {
                  id: 'lookahead-context-after',
                  startDate: addDays(options.period.end, 1),
                  endDate: contextRange.endDate,
                },
              ],
            }
          : {}),
        taskTooltipHook: ({ row, defaultTooltip }: GanttTaskTooltipContext) => {
          const task = sourceById.get(row.id);
          if (!task) {
            return undefined;
          }
          const duration = formatWorkingDurationDays({
            ...task,
            startDate: row.startDate,
            endDate: row.endDate,
          });
          return defaultTooltip.replace(
            /^Duration: .*$/m,
            `Duration: ${duration}`,
          );
        },
        taskBarColorHook: ({ row }: any) =>
          constructionTaskBarVisual(row, sourceById, parentIds.has(row.id)),
      },
    },
    ganttTaskEditorDialog: { readOnly: false, menuItemName: 'Edit…' },
    ...(options.view === 'project'
      ? { trimmedRows: trimmedProjectRows(source, options.projectDepartment) }
      : {}),
    source,
  };
}
