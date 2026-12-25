import { computed, onBeforeUnmount, ref } from 'vue';
import type { AfterSortingApplyEvent } from '@revolist/revogrid';
import {
  AdvanceFilterPlugin,
  ColumnHidePlugin,
  ColumnStretchPlugin,
  DataGridFormattingPlugin,
  EventManagerPlugin,
  FilterHeaderPlugin,
  formatIsoDate,
  parseIsoDate,
  RowOrderPlugin,
  RowSelectPlugin,
  RangeSelectionLimitPlugin,
  type RowSelectConfig,
} from '@revolist/revogrid-pro';
import { GanttPlugin } from '@revolist/gantt';
import { KanbanPlugin } from '@revolist/kanban';
import { EventSchedulerPlugin } from '@revolist/scheduler';
import {
  currentTheme,
  observeCurrentTheme,
} from '../../../composables/useRandomData';
import {
  calendarConfig,
  activePlanningFilters,
  createPlanningDataGridContextMenu,
  createTasks,
  createPlanningGridSorting,
  rememberPlanningGridSorting,
  restorePlanningGridSorting,
  defaultPlanningFilters,
  filterPlanningTasks,
  filterGanttDependencies,
  ganttColumns,
  ganttConfig,
  toPlanningGanttSource,
  ganttTaskEditorDialog,
  ganttDependencies,
  ganttResources,
  planningDataGridFormatting,
  planningRowOrder,
  getPlanningVisibleSource,
  gridColumnTypes,
  gridColumns,
  createKanbanConfig,
  planningKanbanCardEditor,
  schedulerConfig,
  schedulerResources,
  toGanttAssignments,
  PlanningWorkspaceStore,
  PlanningWorkspacePlugin,
  createPlanningViewFilters,
  planningFilterConfigFor,
  views,
  type PlanningEditDetail,
  type PlanningView,
  type PlanningTask,
  type PlanningFilters,
  updateFromGanttDependencies,
} from '../data';

const rowSelect: RowSelectConfig = { rowOrder: true };
const gridPlugins = [
  RowOrderPlugin,
  RowSelectPlugin,
  PlanningWorkspacePlugin,
  EventManagerPlugin,
  AdvanceFilterPlugin,
  FilterHeaderPlugin,
  DataGridFormattingPlugin,
  RangeSelectionLimitPlugin,
  ColumnStretchPlugin,
  ColumnHidePlugin,
];
const workspaceGridPlugins = [EventManagerPlugin, DataGridFormattingPlugin];
const workspaceKanbanPlugins = [KanbanPlugin];
const workspaceGridColumns = gridColumns
  .filter(({ prop }) =>
    ['name', 'workflowStatus', 'priority', 'endDate'].includes(String(prop)),
  )
  .map((column) => ({
    ...column,
    filter: false,
    rowDrag: false,
    pin: undefined,
  }));
const ganttPlugins = [GanttPlugin, AdvanceFilterPlugin];
const kanbanPlugins = [KanbanPlugin, AdvanceFilterPlugin];
// Scheduler projects resource rows, so task-table filter rules do not apply
// there. It retains its own native eventScheduler.filters boundary.
const schedulerPlugins = [EventSchedulerPlugin];
const emptySource: never[] = [];
export type PlanningWorkspaceInput = {
  tasks: readonly PlanningTask[];
  dateRange: { start: string; end: string };
};

export function usePlanningWorkspace(input?: PlanningWorkspaceInput) {
  const activeView = ref<PlanningView>('grid');
  const gridSorting = createPlanningGridSorting();
  const rememberGridSorting = (event: CustomEvent<AfterSortingApplyEvent>) =>
    rememberPlanningGridSorting(gridSorting, event.detail);
  const restoreGridSorting = (event: Event) =>
    restorePlanningGridSorting(gridSorting, event);
  let seed = input?.tasks.map((task) => ({ ...task })) ?? [];
  const planningStore = new PlanningWorkspaceStore(
    input ? seed.map((task) => ({ ...task })) : createTasks(),
  );
  const ganttOptions: typeof ganttConfig = input
    ? {
        ...ganttConfig,
        statusDate: formatIsoDate(parseIsoDate(input.dateRange.start)),
        scheduling: { ...ganttConfig.scheduling, taskModeDefault: 'manual' },
        timelineRange: {
          startDate: formatIsoDate(parseIsoDate(input.dateRange.start)),
          endDate: formatIsoDate(parseIsoDate(input.dateRange.end)),
        },
      }
    : ganttConfig;
  const schedulerOptions = input
    ? {
        ...schedulerConfig,
        weekStartDate: input.dateRange.start,
        dateRange: input.dateRange,
        timeAnnotations: [],
        nonWorkingTime: { enabled: false },
      }
    : schedulerConfig;
  const calendarOptions = input
    ? {
        ...calendarConfig,
        weekStartDate: input.dateRange.start,
        dateRange: input.dateRange,
        timeAnnotations: [],
        dayColumnSize: 96,
      }
    : calendarConfig;
  const filters = ref(defaultPlanningFilters());
  const isActiveTasksPreset = ref(false);
  const ganttDependencyState = ref(input ? [] : [...ganttDependencies]);
  const tasks = ref(
    filterPlanningTasks(planningStore.createSnapshot(), filters.value),
  );
  const gridKey = ref(0);
  const viewFilters = createPlanningViewFilters();
  const gridFilterConfig = planningFilterConfigFor(viewFilters, 'grid');
  const kanbanFilterConfig = planningFilterConfigFor(viewFilters, 'kanban');
  const ganttFilterConfig = planningFilterConfigFor(viewFilters, 'gantt');
  const kanbanConfig = computed(() => {
    const config = createKanbanConfig();
    if (!input) return config;
    return {
      ...config,
      addCard: false as const,
      customization: undefined,
    };
  });
  const refreshViewSnapshot = () => {
    tasks.value = filterPlanningTasks(
      planningStore.createSnapshot(),
      filters.value,
    );
  };
  const deleteSelectedTasks = (taskIds: readonly string[]) => {
    planningStore.delete(taskIds);
    refreshViewSnapshot();
  };
  const dataGridContextMenu =
    createPlanningDataGridContextMenu(deleteSelectedTasks);
  const isDark = ref(currentTheme().isDark());
  const theme = computed(() => (isDark.value ? 'darkCompact' : 'compact'));
  // Every view receives the canonical source. Its own AdvanceFilterPlugin
  // owns row visibility without transferring rules to another view.
  const ganttAssignments = computed(() =>
    input ? [] : toGanttAssignments(tasks.value),
  );
  const ganttSource = computed(() =>
    toPlanningGanttSource(tasks.value, !input),
  );
  const visibleGanttDependencies = computed(() =>
    filterGanttDependencies(ganttDependencyState.value, tasks.value),
  );
  const disconnectTheme = observeCurrentTheme((value) => {
    isDark.value = value;
  });

  onBeforeUnmount(() => {
    disconnectTheme();
  });

  function applyActiveTasksPreset() {
    const active = !isActiveTasksPreset.value;
    filters.value = active ? activePlanningFilters() : defaultPlanningFilters();
    isActiveTasksPreset.value = active;
    refreshViewSnapshot();
  }

  function changeFilters(next: PlanningFilters) {
    filters.value = next;
    isActiveTasksPreset.value = false;
    refreshViewSnapshot();
  }

  function selectPlanningView(view: PlanningView) {
    if (view === activeView.value) return;
    refreshViewSnapshot();
    activeView.value = view;
  }

  async function handleGridRowOrder(event: Event) {
    const visible = await getPlanningVisibleSource(event);
    planningStore.commitVisibleOrder(visible);
    refreshViewSnapshot();
  }

  function handlePlanningEdit(event: CustomEvent<PlanningEditDetail>) {
    ganttDependencyState.value = updateFromGanttDependencies(
      ganttDependencyState.value,
      event.detail,
    );
    planningStore.commitPlanningEdit(event.detail);
    refreshViewSnapshot();
  }

  function addTask(task: PlanningTask) {
    planningStore.add(task);
    changeFilters(defaultPlanningFilters());
  }

  function refreshSeed(incoming: readonly PlanningTask[]) {
    planningStore.refreshSeed(seed, incoming);
    seed = incoming.map((task) => ({ ...task }));
    refreshViewSnapshot();
  }

  return {
    activeView,
    addTask,
    refreshSeed,
    filters,
    changeFilters,
    applyActiveTasksPreset,
    calendarConfig: calendarOptions,
    emptySource,
    ganttAssignments,
    ganttColumns,
    ganttConfig: ganttOptions,
    ganttSource,
    ganttTaskEditorDialog,
    ganttPlugins,
    ganttResources,
    planningDataGridContextMenu: input ? undefined : dataGridContextMenu,
    planningDataGridFormatting,
    gridColumnTypes,
    gridColumns: input ? workspaceGridColumns : gridColumns,
    gridFilterConfig: input ? undefined : gridFilterConfig,
    isActiveTasksPreset,
    ganttFilterConfig,
    kanbanFilterConfig: input ? undefined : kanbanFilterConfig,
    viewFilters,
    gridKey,
    restoreGridSorting,
    rememberGridSorting,
    gridPlugins: input ? workspaceGridPlugins : gridPlugins,
    handleGridRowOrder,
    handlePlanningEdit,
    kanbanConfig,
    planningKanbanCardEditor,
    kanbanPlugins: input ? workspaceKanbanPlugins : kanbanPlugins,
    planningRowOrder: input ? false : planningRowOrder,
    rowSelect: input ? undefined : rowSelect,
    schedulerConfig: schedulerOptions,
    schedulerPlugins,
    schedulerResources,
    selectPlanningView,
    tasks,
    theme,
    visibleGanttDependencies,
    views,
  };
}
