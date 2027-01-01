<template>
    <section
        ref="rootRef"
        class="planning-demo planning-demo--filter-toolbar"
        :data-theme="theme === 'darkCompact' ? 'dark' : 'light'"
    >
        <div class="planning-demo__topbar">
            <nav class="planning-demo__switch rv-segmented-switch" role="tablist" aria-label="Planning view">
                <button v-rv-control v-for="view in views" :key="view" type="button"
                    class="rv-segmented-switch-item" :class="{ on: activeView === view }"
                    role="tab" :aria-selected="activeView === view"
                    :data-demo-action="`view_${view}`" @click="selectPlanningView(view)">
                    {{ view }}
                </button>
            </nav>
            <button v-rv-control class="planning-demo__fullscreen rv-btn-ghost" type="button"
                aria-label="Full screen" title="Full screen" @click="toggleFullscreen"><span aria-hidden="true">↗</span></button>
            <div class="planning-demo__toolbar" role="group" aria-label="Task filters">
                <SearchInput root-class-name="planning-demo__search" aria-label="Search tasks" placeholder="Search tasks…"
                    :value="filters.query" @update:model-value="(query: string) => changeFilters({ ...filters, query })">
                    <template #icon><img :src="searchIcon" alt="" /></template>
                </SearchInput>
                <div class="planning-demo__filters">
                    <span class="planning-demo__filter">
                        <Dropdown class="rv-select" v-bind="planningFilterDropdowns.project" :value="filters.projectId"
                            @update:model-value="value => changeFilters({ ...filters, projectId: value as PlanningFilters['projectId'] })" />
                    </span>
                    <span class="planning-demo__filter">
                        <Dropdown class="rv-select" v-bind="planningFilterDropdowns.status"
                            :value="filters.statuses.length > 1 ? 'active' : filters.statuses[0] || ''"
                            @update:model-value="value => changeFilters({ ...filters, statuses: value ? [String(value)] : [] })" />
                    </span>
                    <span class="planning-demo__filter">
                        <Dropdown class="rv-select" v-bind="planningFilterDropdowns.priority"
                            :value="String(filters.priorities[0] ?? '')"
                            @update:model-value="value => changeFilters({ ...filters, priorities: value ? [Number(value)] : [] })" />
                    </span>
                </div>
                <button v-rv-control class="rv-choice-chip planning-demo__active" type="button" :class="{ on: isActiveTasksPreset }"
                    :aria-pressed="isActiveTasksPreset" data-demo-action="apply_active_tasks" @click="applyActiveTasksPreset">Active tasks</button>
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
                :data-grid-context-menu.prop.camel="planningDataGridContextMenu"

                :range-selection-limit.prop.camel="'column'"
                :filter.prop="gridFilterConfig"
                :row-size="40"
                :row-order.prop.camel="planningRowOrder"
                :stretch="1"
                range
                resize
                can-move-columns
                :row-select.prop.camel="rowSelect"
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
            :row-order.prop.camel="false"
            :gantt.prop="ganttConfig"
            :gantt-task-editor-dialog.prop.camel="ganttTaskEditorDialog"
            :gantt-dependencies.prop.camel="visibleGanttDependencies"
            :gantt-resources.prop.camel="ganttResources"
            :gantt-assignments.prop.camel="ganttAssignments"
            :filter.prop="ganttFilterConfig"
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
            :event-scheduler.prop.camel="
                activeView === 'calendar' ? calendarConfig : schedulerConfig
            "
            :event-scheduler-resources.prop.camel="schedulerResources"
            @gridedit="handlePlanningEdit"
        />
    </section>
</template>

<script setup lang="ts">
import searchIcon from '@fortawesome/fontawesome-free/svgs/solid/magnifying-glass.svg?url'
import { Dropdown, SearchInput } from '@revolist/ui/vue';
import { vRvControl } from '@revolist/ui/vue-control';
import '@revolist/ui/styles.css';
import RevoGridComponent from '@revolist/vue3-datagrid'
import type { DefineSetupFnComponent } from 'vue'
import type { AdvancedFilterConfig } from '@revolist/revogrid-pro'
import { usePlanningWorkspace } from './composables/usePlanningWorkspace'
import './planning.scss'
import { planningFilterDropdowns, type PlanningFilters } from './data'

type GridProps = InstanceType<typeof RevoGridComponent>['$props']
// These props and events belong to the installed planning plugins.
type PlanningGridProps = Omit<GridProps, 'stretch' | 'filter'> & {
    stretch?: GridProps['stretch'] | number
    filter?: AdvancedFilterConfig | boolean
    rowOrder?: typeof planningRowOrder | false
    rowSelect?: typeof rowSelect
    rangeSelectionLimit?: 'column'
    dataGridContextMenu?: typeof planningDataGridContextMenu
    kanban?: typeof kanbanConfig.value
    gantt?: typeof ganttConfig
    ganttTaskEditorDialog?: typeof ganttTaskEditorDialog
    ganttResources?: typeof ganttResources
    ganttAssignments?: typeof ganttAssignments.value
    ganttDependencies?: typeof visibleGanttDependencies.value
    eventScheduler?: typeof schedulerConfig
    eventSchedulerResources?: typeof schedulerResources
    onGridedit?: typeof handlePlanningEdit
    onRoworderapplied?: typeof handleGridRowOrder
    onFilterastchange?: (event: CustomEvent<HTMLRevoGridElementEventMap['filterastchange']>) => void
}
const RevoGrid = RevoGridComponent as DefineSetupFnComponent<PlanningGridProps>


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

    planningRowOrder,
    rootRef,
    rowSelect,
    schedulerConfig,
    schedulerPlugins,
    schedulerResources,
    selectPlanningView,
    tasks,
    theme,
    toggleFullscreen,
    visibleGanttDependencies,
    viewFilters,
    views,
} = usePlanningWorkspace()
</script>
