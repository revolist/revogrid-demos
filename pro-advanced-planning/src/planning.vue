<template>
  <section
    class="planning-demo planning-demo--filter-toolbar"
    :data-theme="theme === 'darkCompact' ? 'dark' : 'light'"
  >
    <div class="planning-demo__topbar">
      <SegmentedSwitch
        class="planning-demo__switch"
        role="tablist"
        aria-label="Planning view"
        :value="activeView"
        :options="viewOptions"
        @update:model-value="setPlanningView"
      />
      <div
        class="planning-demo__toolbar"
        role="group"
        aria-label="Task filters"
      >
        <SearchInput
          root-class-name="planning-demo__search"
          aria-label="Search tasks"
          placeholder="Search tasks…"
          :value="filters.query"
          @update:model-value="
            (query: string) => changeFilters({ ...filters, query })
          "
        >
          <template #icon><img :src="searchIcon" alt="" /></template>
        </SearchInput>
        <div class="planning-demo__filters">
          <span class="planning-demo__filter">
            <Dropdown
              class="rv-select"
              v-bind="planningFilterDropdowns.project"
              :value="filters.projectId"
              @update:model-value="
                (value) =>
                  changeFilters({
                    ...filters,
                    projectId: value as PlanningFilters['projectId'],
                  })
              "
            />
          </span>
          <span class="planning-demo__filter">
            <Dropdown
              class="rv-select"
              v-bind="planningFilterDropdowns.status"
              :value="
                filters.statuses.length > 1
                  ? 'active'
                  : filters.statuses[0] || ''
              "
              @update:model-value="
                (value) =>
                  changeFilters({
                    ...filters,
                    statuses: value ? [String(value)] : [],
                  })
              "
            />
          </span>
          <span class="planning-demo__filter">
            <Dropdown
              class="rv-select"
              v-bind="planningFilterDropdowns.priority"
              :value="String(filters.priorities[0] ?? '')"
              @update:model-value="
                (value) =>
                  changeFilters({
                    ...filters,
                    priorities: value ? [Number(value)] : [],
                  })
              "
            />
          </span>
        </div>
        <button
          v-rv-control
          class="rv-choice-chip planning-demo__active"
          type="button"
          :class="{ on: isActiveTasksPreset }"
          :aria-pressed="isActiveTasksPreset"
          data-demo-action="apply_active_tasks"
          @click="applyActiveTasksPreset"
        >
          Active tasks
        </button>
      </div>
    </div>
    <div v-if="activeView === 'grid'" class="planning-demo__grid-stage">
      <RevoGrid
        :key="gridKey"
        class="planning-demo__grid"
        hide-attribution
        :theme="theme"
        :plugins="gridPlugins"
        :source="tasks"
        :columns="gridColumns"
        :column-types="gridColumnTypes"
        :data-grid-context-menu.prop="planningDataGridContextMenu"
        :data-grid-formatting.prop="planningDataGridFormatting"
        :range-selection-limit.prop="'column'"
        :filter.prop="gridFilterConfig"
        :row-size="40"
        :row-order.prop="planningRowOrder"
        :stretch="1"
        range
        resize
        can-move-columns
        :row-select.prop="rowSelect"
        @gridedit="handlePlanningEdit"
        @roworderapplied="handleGridRowOrder"
        @filterastchange="
          $event.detail.origin === 'ui' &&
          (viewFilters.grid.filterAst = $event.detail.filterAst)
        "
      />
    </div>
    <RevoGrid
      v-else-if="activeView === 'kanban'"
      key="kanban"
      class="planning-demo__grid planning-demo__grid--kanban"
      hide-attribution
      :theme="theme"
      :plugins="kanbanPlugins"
      :source="tasks"
      :columns="gridColumns"
      :kanban.prop="kanbanConfig"
      :filter.prop="kanbanFilterConfig"
      @gridedit="handlePlanningEdit"
      @filterastchange="
        $event.detail.origin === 'ui' &&
        (viewFilters.kanban.filterAst = $event.detail.filterAst)
      "
    />
    <RevoGrid
      v-else-if="activeView === 'gantt'"
      key="gantt"
      class="planning-demo__grid planning-demo__grid--timeline"
      hide-attribution
      :theme="theme"
      :plugins="ganttPlugins"
      :source="ganttSource"
      :columns="ganttColumns"
      :row-size="40"
      :row-order.prop="false"
      :gantt.prop="ganttConfig"
      :gantt-task-editor-dialog.prop="ganttTaskEditorDialog"
      :gantt-dependencies.prop="visibleGanttDependencies"
      :gantt-resources.prop="ganttResources"
      :gantt-assignments.prop="ganttAssignments"
      :filter.prop="ganttFilterConfig"
      @aftergridrender="configureGanttPanel"
      @gridedit="handlePlanningEdit"
      @filterastchange="
        $event.detail.origin === 'ui' &&
        (viewFilters.gantt.filterAst = $event.detail.filterAst)
      "
    />
    <RevoGrid
      v-else-if="activeView === 'scheduler' || activeView === 'calendar'"
      :key="activeView"
      class="planning-demo__grid planning-demo__grid--timeline"
      hide-attribution
      :theme="theme"
      :plugins="schedulerPlugins"
      :source="tasks"
      :columns="emptySource"
      resize
      :can-move-columns="false"
      :event-scheduler.prop="
        activeView === 'calendar' ? calendarConfig : schedulerConfig
      "
      :event-scheduler-resources.prop="schedulerResources"
      @gridedit="handlePlanningEdit"
    />
  </section>
</template>

<script setup lang="ts">
import searchIcon from '@fortawesome/fontawesome-free/svgs/solid/magnifying-glass.svg?url';
import { onBeforeUnmount, type DefineSetupFnComponent } from 'vue';
import { Dropdown, SearchInput, SegmentedSwitch } from '@revolist/ui/vue';
import { vRvControl } from '@revolist/ui/vue-control';
import '@revolist/ui/styles.css';
import RevoGridComponent from '@revolist/vue3-datagrid';
import type { AdvancedFilterConfig } from '@revolist/revogrid-pro';
import { usePlanningWorkspace } from './composables/usePlanningWorkspace';
import './planning.scss';
import { planningFilterDropdowns, type PlanningFilters } from './data';
import { configureMobileGanttPanel } from '../../composables/mobile-gantt-panel';

let configuredGantt: HTMLElement | undefined;
let disconnectGanttPanel: (() => void) | undefined;
function configureGanttPanel(event: Event) {
  if (
    !(event.target instanceof HTMLElement) ||
    event.target === configuredGantt
  )
    return;
  disconnectGanttPanel?.();
  configuredGantt = event.target;
  disconnectGanttPanel = configureMobileGanttPanel(
    event.target as HTMLRevoGridElement,
  );
}
onBeforeUnmount(() => disconnectGanttPanel?.());

const {
  activeView,
  filters,
  changeFilters,
  applyActiveTasksPreset,
  calendarConfig,
  emptySource,
  ganttAssignments,
  ganttColumns,
  ganttConfig,
  ganttSource,
  ganttTaskEditorDialog,
  ganttFilterConfig,
  ganttPlugins,
  ganttResources,
  gridColumnTypes,
  gridColumns,
  gridFilterConfig,
  isActiveTasksPreset,
  gridKey,
  gridPlugins,
  handleGridRowOrder,
  handlePlanningEdit,
  kanbanConfig,
  kanbanFilterConfig,
  kanbanPlugins,
  planningDataGridContextMenu,
  planningDataGridFormatting,
  planningRowOrder,
  rowSelect,
  schedulerConfig,
  schedulerPlugins,
  schedulerResources,
  selectPlanningView,
  tasks,
  theme,
  visibleGanttDependencies,
  viewFilters,
  views,
} = usePlanningWorkspace();
type GridProps = InstanceType<typeof RevoGridComponent>['$props'];
type PlanningGridProps = Omit<
  GridProps,
  'filter' | 'stretch' | 'dataGridFormatting' | 'dataGridContextMenu'
> & {
  dataGridFormatting?: typeof planningDataGridFormatting;
  dataGridContextMenu?: typeof planningDataGridContextMenu;
  filter?: AdvancedFilterConfig;
  stretch?: GridProps['stretch'] | number;
};
const RevoGrid = RevoGridComponent as DefineSetupFnComponent<PlanningGridProps>;

function setPlanningView(value: unknown) {
  const view = views.find((item) => item === value);
  if (view) selectPlanningView(view);
}

const viewOptions = views.map((view) => ({
  value: view,
  label: view,
  buttonAttributes: { 'data-demo-action': `view_${view}` },
}));
</script>
