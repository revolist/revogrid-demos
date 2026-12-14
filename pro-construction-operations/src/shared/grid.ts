import { createGanttBindings } from './gantt/bindings';
import { fitInitialConstructionTimeline } from './gantt/timeline';
import { createSchedulerBindings } from './scheduler/bindings';
import { applySchedulerTaskChanges } from './scheduler/updates';
import {
  schedulerEventsFor,
  schedulerResourcesFor,
} from './scheduler/projection';
import { applyConstructionTaskChange } from './services/task-change';
import type { FilterAst } from '@revolist/revogrid-pro';
import type { EventSchedulerEventChangedDetail } from '@revolist/scheduler';
import type {
  ConstructionScale,
  ConstructionTask,
  ConstructionView,
  LookAheadPeriod,
  ProjectDepartmentFilter,
} from './types';

export interface ConstructionGridOptions {
  view: ConstructionView;
  resourcesOpen: boolean;
  resourceQuery?: string;
  selectedProject: string;
  projectName: string;
  period: LookAheadPeriod;
  scale: ConstructionScale;
  projectDepartment: ProjectDepartmentFilter;
  filterAst?: FilterAst;
  tasks: ConstructionTask[];
  expandedRowIds: ReadonlySet<string>;
  sourceForView: () => ConstructionTask[];
  openProject: (projectRef: string) => void;
  setTasks: (tasks: ConstructionTask[]) => void;
  setExpandedRowIds: (ids: Set<string>) => void;
  refreshProjection?: () => void;
  getGrid?: () => HTMLRevoGridElement | undefined;
}

export type ConstructionGridMount = (
  container: HTMLElement,
  options: ConstructionGridOptions,
) => void | (() => void);
export interface ConstructionGridBindings {
  source: ConstructionTask[];
  [property: string]: any;
}

export function createConstructionGridBindings(
  options: ConstructionGridOptions,
): ConstructionGridBindings {
  return options.resourcesOpen && options.view !== 'master'
    ? createSchedulerBindings(options.sourceForView(), options)
    : createGanttBindings(options);
}

export function configureConstructionGrid(
  grid: HTMLRevoGridElement,
  options: ConstructionGridOptions,
): () => void {
  const { source, ...properties } = createConstructionGridBindings({
    ...options,
    getGrid: () => grid,
  });
  grid.className = properties.eventScheduler
    ? 'construction-fabrication__grid skip-style cell-border'
    : 'construction-fabrication__grid skip-style';
  Object.assign(grid, properties);

  if (options.resourcesOpen && options.view !== 'master') {
    const handleSchedulerChange = (event: Event) => {
      const nextTasks = applySchedulerTaskChanges(
        options.tasks,
        (event as CustomEvent<EventSchedulerEventChangedDetail>).detail,
      );
      options.tasks = nextTasks;
      options.setTasks(nextTasks);
      const currentSource = options.sourceForView();
      grid.eventSchedulerResources = schedulerResourcesFor(currentSource);
      grid.eventSchedulerEvents = schedulerEventsFor(currentSource);
    };
    grid.addEventListener(
      'event-scheduler-event-changed',
      handleSchedulerChange,
    );
    grid.source = source;
    return () =>
      grid.removeEventListener(
        'event-scheduler-event-changed',
        handleSchedulerChange,
      );
  }

  const handleGridRender = () => {
    void fitInitialConstructionTimeline(grid, options);
  };
  const handleTreeStateChange = (event: Event) => {
    const nextIds = (event as CustomEvent<{ expandedRowIds: Set<string> }>)
      .detail.expandedRowIds;
    const controlledIds = options.expandedRowIds as Set<string>;
    controlledIds.clear();
    nextIds.forEach((id) => controlledIds.add(id));
    options.setExpandedRowIds(controlledIds);
  };
  const handleTaskChange = (event: Event) => {
    const change = (event as CustomEvent).detail;
    const result = applyConstructionTaskChange(
      change,
      options.tasks,
      options.view === 'master',
      options.view === 'lookahead' ? options.period : undefined,
    );
    if (!result.accepted) {
      event.preventDefault();
      return;
    }
    if (result.tasks !== options.tasks) {
      options.tasks = result.tasks;
      options.setTasks(result.tasks);
    }
    if (result.refreshProjection)
      queueMicrotask(() => options.refreshProjection?.());
  };
  grid.addEventListener('tree-state-changed', handleTreeStateChange);
  grid.addEventListener('gantt-before-task-change', handleTaskChange);
  grid.addEventListener('aftergridrender', handleGridRender);
  grid.source = source;
  return () => {
    grid.removeEventListener('tree-state-changed', handleTreeStateChange);
    grid.removeEventListener('gantt-before-task-change', handleTaskChange);
    grid.removeEventListener('aftergridrender', handleGridRender);
  };
}

export const mountConstructionGrid: ConstructionGridMount = (
  container,
  options,
) => {
  const grid = document.createElement('revo-grid') as HTMLRevoGridElement;
  container.appendChild(grid);
  return configureConstructionGrid(grid, options);
};
