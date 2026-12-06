<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';

import { dropdownConfig as config } from '../../../../../composables/demo-dropdown';
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from 'vue';
import { Dropdown, SearchActionBar, Toaster } from '@revolist/ui/vue';
import { createToaster } from '@revolist/ui/toaster';
import { badgeClassName } from '@revolist/ui/native';
import RevoGrid from '@revolist/vue3-datagrid';
import { ColumnDialogPlugin, ExportExcelPlugin } from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import compactIcon from '@fortawesome/fontawesome-free/svgs/solid/bars.svg?raw';
import comfortableIcon from '@fortawesome/fontawesome-free/svgs/solid/table-list.svg?raw';
import { createWorkbenchFormHost } from '../../../shared/workbench-form-host';
import { createBudgetController } from '../budget-controller';
import { mountBudgetSummary } from '../budget-summary';
import { mountBudgetBulk } from '../budget-bulk';
import { createBudgetScheduleType } from '../budget-columns';
import {
  budgetPlugins,
  budgetColumnTypes,
  budgetSelection,
  budgetSelectionColumn,
  budgetColumnDialog,
  budgetColumnMenu,
} from '../budget-config';
import type { BudgetSortKey } from '../budget-sort';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
const props = withDefaults(
  defineProps<{
    headerSlots?: boolean;
    headerTitle?: string;
    showSummary?: boolean;
  }>(),
  { headerSlots: false, showSummary: true },
);
const emit = defineEmits<{
  headerSlotsReady: [slots: { titleSuffix: HTMLElement; actions: HTMLElement }];
}>();
const root = ref<HTMLElement>(),
  titleSuffix = ref<HTMLElement>(),
  headerActions = ref<HTMLElement>(),
  gridRef = ref<{ $el?: HTMLRevoGridElement } | HTMLRevoGridElement | null>(
    null,
  ),
  summaryHost = ref<HTMLElement>(),
  toolbar = ref<HTMLElement>(),
  bulkHost = ref<HTMLElement>(),
  dialog = ref<HTMLDialogElement>(),
  columnsButton = ref<HTMLButtonElement>(),
  searchHost = ref<HTMLElement>();
function grid() {
  const item = gridRef.value;
  return (item && '$el' in item ? item.$el : item) as
    HTMLRevoGridElement | undefined;
}
const toaster = createToaster(),
  revision = ref(0),
  query = ref(''),
  filter = ref('All lines'),
  groupBy = ref('Workstream'),
  rowSize = ref(41),
  compact = ref(false),
  gridReady = ref(false),
  dialogOpen = ref(false),
  controller = shallowRef<ReturnType<typeof createBudgetController>>();
let formHost: ReturnType<typeof createWorkbenchFormHost> | undefined,
  summaryView: ReturnType<typeof mountBudgetSummary> | undefined,
  bulk: ReturnType<typeof mountBudgetBulk> | undefined,
  observer: MutationObserver | undefined,
  viewport: MediaQueryList | undefined;
const filters = [
  ['All', 'All lines'],
  ['Over', 'Over budget'],
  ['Under', 'Within budget'],
  ['Late', 'Late'],
] as const;
const statusOptions = [
  { value: 'All lines', label: 'All' },
  { value: 'Over budget', label: 'Over' },
  { value: 'Within budget', label: 'Under' },
  { value: 'Late', label: 'Late' },
  { value: 'Decision open', label: 'Decision open' },
];
const groupOptions = ['Workstream', 'Vendor'].map((value) => ({
  value,
  label: value,
}));
const projection = computed(() => {
  void revision.value;
  return controller.value?.projection;
});
const columns = computed(() => {
  void revision.value;
  const items = controller.value?.columns ?? [];
  const sized =
    compact.value && items.length
      ? [{ ...items[0], size: 210 }, ...items.slice(1)]
      : items;
  return [budgetSelectionColumn, ...sized];
});
const columnTypes = {
  ...budgetColumnTypes,
  budgetSchedule: createBudgetScheduleType(),
};
function refresh() {
  revision.value++;
}
function report(message: string, undo?: () => void) {
  toaster.show({
    title: message,
    tone: 'success',
    ...(undo
      ? {
          action: {
            label: 'Undo',
            onClick: () => {
              undo();
              refresh();
            },
          },
        }
      : {}),
  });
}
function setFilter(value: string) {
  filter.value = value;
  controller.value?.setFilter(value);
}
function setGroup(value: string) {
  groupBy.value = value;
  controller.value?.setGroupBy(value);
}
function setQuery(value: string) {
  query.value = value;
  controller.value?.setQuery(value);
}
const menu = {
  ...budgetColumnMenu,
  commandHandlers: {
    ...budgetColumnMenu.commandHandlers,
    ...Object.fromEntries(
      (
        [
          ['column.sortAscending', 1],
          ['column.sortDescending', -1],
          ['column.clearSort', null],
        ] as const
      ).map(([id, direction]) => [
        id,
        async (context: any) => {
          const column = context.column;
          if (!column) return;
          if (
            ['budget', 'actual', 'spent', 'forecast', 'delta'].includes(
              String(column.prop),
            )
          )
            controller.value?.setSorting(
              column.prop as BudgetSortKey,
              direction,
            );
          else
            await grid()?.updateColumnSorting(
              column,
              direction === 1 ? 'asc' : direction === -1 ? 'desc' : undefined,
              false,
            );
        },
      ]),
    ),
  },
};
async function showColumns() {
  const plugin = (await grid()?.getPlugins())?.find(
    (item) => item instanceof ColumnDialogPlugin,
  );
  if (columnsButton.value) plugin?.toggle(columnsButton.value);
}
async function exportGrid() {
  const plugin = (await grid()?.getPlugins())?.find(
    (item) => item instanceof ExportExcelPlugin,
  );
  await plugin?.export({ workbookName: 'project-budget' });
}
watch(
  projection,
  async (value) => {
    if (!value) return;
    await nextTick();
    summaryView?.update(
      value.visible,
      value.summary,
      controller.value!.state.reserve,
    );
    bulk?.update();
    void grid()?.refresh('all');
  },
  { flush: 'post' },
);
const resize = () => {
  compact.value = viewport?.matches ?? false;
};
const shortcut = (event: KeyboardEvent) => {
  const target = event.target as HTMLElement | null;
  if (
    event.key !== '/' ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    target?.isContentEditable ||
    target?.matches('input,textarea,select')
  )
    return;
  event.preventDefault();
  searchHost.value?.querySelector<HTMLInputElement>('input')?.focus();
};
onMounted(async () => {
  if (root.value) applyDemoChartColors(root.value);
  if (!dialog.value || !summaryHost.value) return;
  formHost = createWorkbenchFormHost(dialog.value, (open) => {
    dialogOpen.value = open;
  });
  controller.value = createBudgetController(
    { form: formHost.form, report },
    refresh,
  );
  summaryView = mountBudgetSummary(
    summaryHost.value,
    props.showSummary &&
      new URLSearchParams(location.search).get('compactMetrics') !== '0',
  );
  viewport = window.matchMedia('(max-width: 650px)');
  resize();
  viewport.addEventListener('change', resize);
  document.addEventListener('keydown', shortcut);
  gridReady.value = true;
  await nextTick();
  const connect = () => {
    const instance = grid();
    if (!instance || !toolbar.value || !bulkHost.value || !controller.value)
      return;
    bulk = mountBudgetBulk({
      grid: instance,
      toolbar: toolbar.value,
      bulkHost: bulkHost.value,
      rows: controller.value.rows,
      getVisible: () => controller.value!.projection.visible,
      refresh,
      report,
    });
    observer?.disconnect();
  };
  if (root.value) {
    observer = new MutationObserver(connect);
    observer.observe(root.value, { childList: true, subtree: true });
    connect();
  }
  refresh();
  if (props.headerSlots && titleSuffix.value && headerActions.value)
    emit('headerSlotsReady', {
      titleSuffix: titleSuffix.value,
      actions: headerActions.value,
    });
});
onBeforeUnmount(() => {
  observer?.disconnect();
  viewport?.removeEventListener('change', resize);
  document.removeEventListener('keydown', shortcut);
  bulk?.destroy();
  summaryView?.destroy();
  formHost?.destroy();
  toaster.dismiss();
});
</script>
<template>
  <section ref="root" class="demo-shell workbench workbench--project-budget">
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row">
          <h1>{{ headerTitle ?? 'Project Budget Tracker' }}</h1>
          <span
            v-if="headerSlots"
            ref="titleSuffix"
            class="workbench-header-title-suffix"
          ></span>
        </div>
        <p>Community studio buildout</p>
      </div>
      <div
        v-if="headerSlots"
        ref="headerActions"
        class="workbench-header-host-actions"
      ></div>
      <button v-rv-control
        class="demo-shell__add rv-btn rv-btn-primary"
        aria-label="Add Line"
        @click="controller?.dialogs.edit()"
        v-html="plusIcon"
      ></button>
    </header>
    <div
      v-show="showSummary"
      ref="summaryHost"
      class="workbench-stats budget-compact-metrics"
    ></div>
    <div class="demo-shell__body">
      <div ref="toolbar" class="workbench-toolbar">
        <div class="budget-filters">
          <button v-rv-control
            v-for="[label, value] in filters"
            :key="value"
            class="rv-btn"
            :data-budget-status="value"
            :aria-pressed="filter === value"
            :aria-label="`${label}, ${projection?.counts[value] ?? 0} lines`"
            @click="setFilter(value)"
          >
            {{ label
            }}<span
              aria-hidden="true"
              :class="
                badgeClassName({ variant: 'neutral', shape: 'rounded' }) +
                ' demo-inline-badge'
              "
              >{{ projection?.counts[value] ?? 0 }}</span
            >
          </button>
        </div>
        <Dropdown
          class-name="rv-select"
          :source="groupOptions"
          :value="groupBy"
          :config="config('Group lines by')"
          @change="(v: unknown) => setGroup(String(v))"
        /><span class="workbench-spacer"></span>
        <div ref="searchHost">
          <SearchActionBar
            :value="query"
            aria-label="Search"
            placeholder="Line, vendor or person…"
            type="search"
            @value-change="setQuery"
          >
            <template #actions>
              <Dropdown
                class-name="rv-select budget-filter-mobile"
                :source="statusOptions"
                :value="filter"
                :config="config('Budget status')"
                @change="(v: unknown) => setFilter(String(v))"
              /><button v-rv-control
                class="rv-btn budget-density"
                aria-label="Compact rows"
                :aria-pressed="rowSize === 41"
                @click="rowSize = 41"
                v-html="compactIcon"
              ></button
              ><button v-rv-control
                class="rv-btn budget-density"
                aria-label="Comfortable rows"
                :aria-pressed="rowSize === 54"
                @click="rowSize = 54"
                v-html="comfortableIcon"
              ></button
              ><button v-rv-control
                ref="columnsButton"
                class="rv-btn workbench-icon"
                data-icon="columns"
                aria-label="Columns"
                @click="showColumns"
              >
                Columns</button
              ><button v-rv-control
                class="rv-btn workbench-icon"
                data-icon="download"
                aria-label="Export XLSX"
                @click="exportGrid"
              >
                Export XLSX
              </button>
            </template>
          </SearchActionBar>
        </div>
      </div>
      <div ref="bulkHost" class="campaign-bulk-host" hidden></div>
      <RevoGrid
        v-if="gridReady && projection"
        ref="gridRef"
        class="workbench-grid cell-border"
        theme="compact"
        :row-size="rowSize"
        :frame-size="2"
        :columns="columns"
        :source="projection.grouped"
        :pinned-bottom-source="
          projection.grouped.length
            ? [{ label: 'Total', total: true, ...projection.summary }]
            : []
        "
        :plugins="budgetPlugins"
        :tree.prop="projection.tree"
        :column-types="columnTypes"
        :keyed-row-selection.camel.prop="budgetSelection"
        :column-dialog.camel.prop="budgetColumnDialog"
        :data-grid-context-menu.camel.prop="menu"
        :readonly="true"
        :hide-attribution="true"
        style="--revo-grid-header-height: 32px"
      />
    </div>
    <Teleport :to="dialogOpen && dialog ? dialog : (root ?? 'body')"
      ><div class="workbench-toast-host">
        <Toaster
          :toaster="toaster"
          position="top-center"
          :visible-count="1"
        /></div
    ></Teleport>
    <dialog
      ref="dialog"
      class="workbench-dialog scale-drawer"
      aria-labelledby="workbench-dialog-title"
    ></dialog>
  </section>
</template>
