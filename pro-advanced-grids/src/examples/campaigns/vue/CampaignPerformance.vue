<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  shallowRef,
  toRaw,
  watch,
} from 'vue';
import {
  ActionBar,
  DialogActionFooter,
  Dropdown,
  SearchActionBar,
  Toaster,
} from '@revolist/ui/vue';
import { createToaster } from '@revolist/ui/toaster';
import { PopoverController } from '@revolist/ui/core/popover-controller';
import RevoGrid from '@revolist/vue3-datagrid';
import {
  AdvanceFilterPlugin,
  ExportExcelPlugin,
  KeyedRowSelectionPlugin,
  compileFilterAst,
  type FilterAst,
  type FilterAstEditorHandle,
} from '@revolist/revogrid-pro';
import type { ColumnRegular } from '@revolist/revogrid';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import pauseIcon from '@fortawesome/fontawesome-free/svgs/solid/pause.svg?raw';
import downloadIcon from '@fortawesome/fontawesome-free/svgs/solid/download.svg?raw';
import trashIcon from '@fortawesome/fontawesome-free/svgs/solid/trash.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { compactMoney } from '../../../shared/workbench-values';
import {
  campaignSummaryTiles,
  campaignSummaryTone,
  exportCampaignSelection,
} from '../campaign-presentation';
import { createCampaigns, type Campaign } from '../data/campaign-fixtures';
import { createCampaignColumns } from '../campaign-columns';
import {
  campaignPlugins,
  campaignSelection,
  campaignSelectionColumn,
  campaignColumnTypes,
  campaignColumnMenu,
  campaignColumnDialog,
  createCampaignFilter,
} from '../campaign-config';
import {
  projectCampaigns,
  toGridRow,
  type CampaignDraft,
} from '../campaign-model';
import { campaignPage } from '../campaign-paging';
import CampaignDetails from './CampaignDetails.vue';
import CampaignEditForm from './CampaignEditForm.vue';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '@fortawesome/fontawesome-free/css/fontawesome.css';
import '@fortawesome/fontawesome-free/css/brands.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/campaign-rich-options.scss';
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
  configurator = ref<HTMLElement>(),
  filterButton = ref<HTMLButtonElement>(),
  dialogElement = ref<HTMLDialogElement>();
const gridRef = ref<{ $el?: HTMLRevoGridElement } | HTMLRevoGridElement | null>(
  null,
);
const grid = () => {
  const instance = gridRef.value;
  return (instance && '$el' in instance ? instance.$el : instance) as
    HTMLRevoGridElement | undefined;
};
const rows = reactive<Campaign[]>(
  createCampaigns().sort((a, b) => b.spend - a.spend),
);
const query = ref(''),
  pacing = ref('All budgets'),
  belowTargetOnly = ref(false),
  page = ref(0),
  selectedIds = ref<string[]>([]);
const activeFilter = shallowRef<FilterAst>(),
  filterPlugin = shallowRef<AdvanceFilterPlugin>();
const dialog = ref<'details' | 'edit' | 'delete' | null>(null),
  activeId = ref<string>(),
  fromView = ref(false),
  dark = ref(false),
  compact = ref(false);
const toaster = createToaster(),
  filterPopover = new PopoverController();
let filterEditor: FilterAstEditorHandle | undefined;
let stopTheme: (() => void) | undefined;
let returnFocus: HTMLElement | null = null;
let nextId = 1;
let filterVersion = 0;
const current = computed(() => rows.find((row) => row.id === activeId.value));
function showCampaign(row: Campaign) {
  activeId.value = row.id;
  dialog.value = 'details';
}
const columns = createCampaignColumns(rows, showCampaign);
const gridColumns = computed(() => [
  campaignSelectionColumn,
  ...(compact.value
    ? [{ ...columns[0], size: 160 }, ...columns.slice(1)]
    : columns),
]);
const filtered = computed(() => {
  const compiled =
    activeFilter.value && filterPlugin.value
      ? compileFilterAst(activeFilter.value, {
          columns: columns as ColumnRegular[],
          operators: filterPlugin.value.filterFunctionsIndexedByType,
        })
      : undefined;
  return projectCampaigns({
    rows,
    query: query.value,
    pacing: pacing.value,
    belowTargetOnly: belowTargetOnly.value,
    matchesGridFilter: (row) => !compiled || compiled.matches(toGridRow(row)),
  });
});
const gridRows = computed(() =>
  filtered.value.filtered.map((row) => {
    const raw = toRaw(row);
    return toGridRow({
      ...raw,
      trend: [...raw.trend],
      dailySpend: [...raw.dailySpend],
    });
  }),
);
const pagination = computed(() => ({
  itemsPerPage: 10,
  initialPage: page.value,
  total: gridRows.value.length,
  buttonCount: 3,
  pageSizes: false,
  info: true,
  totalInfo: true,
  query: false as const,
  loadData: async (
    skip: number,
    take: number,
    order?: Record<string, 'asc' | 'desc' | undefined>,
  ) => ({
    data: campaignPage(gridRows.value, skip, take, order),
    count: gridRows.value.length,
  }),
}));
const filterConfig = createCampaignFilter(rows);
const selected = computed(() =>
  rows.filter((row) => selectedIds.value.includes(row.id)),
);
const selectionActions = computed(() => [
  {
    id: 'pause',
    label: 'Pause',
    icon: pauseIcon,
    disabled: !selected.value.some(
      (row) => row.status !== 'Paused' && row.status !== 'Ended',
    ),
  },
  { id: 'export', label: 'Export', icon: downloadIcon },
  {
    id: 'delete',
    label: 'Delete',
    icon: trashIcon,
    variant: 'danger' as const,
  },
  { id: 'clear', label: 'Clear' },
]);
const summary = computed(() =>
  campaignSummaryTiles(filtered.value.summary, filtered.value.filtered.length),
);
const budgetOptions = ['All budgets', '90% or more', 'Below 90%'].map(
  (value) => ({ value, label: value }),
);
async function clearSelection() {
  const plugin = (await grid()?.getPlugins())?.find(
    (item) => item instanceof KeyedRowSelectionPlugin,
  );
  await plugin?.clear();
  selectedIds.value = [];
}
function refresh() {
  page.value = 0;
}
function save(draft: CampaignDraft) {
  const row = current.value;
  if (row) {
    const previous = structuredClone(toRaw(row));
    Object.assign(row, draft);
    toaster.show({
      title: 'Campaign saved.',
      tone: 'success',
      action: { label: 'Undo', onClick: () => Object.assign(row, previous) },
    });
    dialog.value = fromView.value ? 'details' : null;
  } else {
    const created: Campaign = {
      ...draft,
      id: `cmp_new_${nextId++}`,
      spend: 0,
      impressions: 0,
      clicks: 0,
      conversions: 0,
      trialStarts: 0,
      previousSpend: 0,
      previousConversions: 0,
      revenue: 0,
      buyers: 0,
      trend: Array(30).fill(0),
      dailySpend: Array(30).fill(0),
      activeFrom: 30,
      activeTo: 29,
    };
    rows.push(created);
    refresh();
    activeId.value = created.id;
    dialog.value = 'details';
    toaster.show({
      title: 'Campaign created.',
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: () => {
          const index = rows.indexOf(created);
          if (index >= 0) rows.splice(index, 1);
        },
      },
    });
  }
}
function pause() {
  const row = current.value;
  if (!row) return;
  const previous = row.status;
  row.status = previous === 'Paused' ? 'Live' : 'Paused';
  toaster.show({
    title: `${row.label} ${row.status === 'Paused' ? 'paused' : 'resumed'}.`,
    tone: 'success',
    action: {
      label: 'Undo',
      onClick: () => {
        row.status = previous;
      },
    },
  });
}
function remove() {
  const index = rows.findIndex((row) => row.id === activeId.value);
  if (index < 0) return;
  const [row] = rows.splice(index, 1);
  dialog.value = null;
  toaster.show({
    title: 'Campaign deleted',
    description: row.label,
    tone: 'success',
    action: {
      label: 'Undo',
      onClick: () => rows.splice(Math.min(index, rows.length), 0, row),
    },
  });
}
function selectionAction(action: string) {
  const chosen = selected.value;
  if (action === 'clear') {
    void clearSelection();
    return;
  }
  if (action === 'export') {
    exportCampaignSelection(chosen);
    return;
  }
  if (action === 'pause') {
    const changed = chosen
      .filter((row) => row.status !== 'Paused' && row.status !== 'Ended')
      .map((row) => ({ row, status: row.status }));
    changed.forEach(({ row }) => (row.status = 'Paused'));
    void clearSelection();
    toaster.show({
      title: `${changed.length} campaigns paused.`,
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: () =>
          changed.forEach(({ row, status }) => (row.status = status)),
      },
    });
  }
  if (action === 'delete') {
    const removed = rows
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => selectedIds.value.includes(row.id));
    for (let i = rows.length - 1; i >= 0; i--)
      if (selectedIds.value.includes(rows[i].id)) rows.splice(i, 1);
    void clearSelection();
    toaster.show({
      title: removed.length === 1 ? 'Campaign deleted' : 'Campaigns deleted',
      description:
        removed.length === 1
          ? removed[0].row.label
          : `${removed.length} campaigns removed.`,
      tone: 'success',
      action: {
        label: 'Undo',
        onClick: () =>
          removed.forEach(({ row, index }) =>
            rows.splice(Math.min(index, rows.length), 0, row),
          ),
      },
    });
  }
}
async function openFilters() {
  if (filterPopover.isOpen) {
    filterPopover.close();
    return;
  }
  const plugins = await grid()?.getPlugins();
  filterPlugin.value = plugins?.find(
    (plugin) => plugin instanceof AdvanceFilterPlugin,
  );
  if (!filterPlugin.value || !filterButton.value) return;
  const host = document.createElement('div');
  host.className = 'campaign-ast-filter';
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-label', 'Campaign filters');
  document.body.append(host);
  filterPopover.open({
    anchor: filterButton.value,
    content: host,
    onClose: () => {
      filterEditor?.destroy();
      filterEditor = undefined;
      host.remove();
    },
  });
  filterEditor = filterPlugin.value.mountFilterAstEditor(host, {
    currentProp: 'status',
    config: { presentation: { status: { preview: false } } },
    onCancel: () => filterPopover.close(),
  });
}
function filterChanged(
  event: CustomEvent<{ filterAst?: FilterAst; origin?: string }>,
) {
  activeFilter.value = event.detail.filterAst;
  if (event.detail.origin === 'ui') queueMicrotask(() => filterPopover.close());
  refresh();
  const version = ++filterVersion;
  if (!filterPlugin.value)
    void grid()
      ?.getPlugins()
      .then((plugins) => {
        if (version === filterVersion)
          filterPlugin.value = plugins.find(
            (plugin) => plugin instanceof AdvanceFilterPlugin,
          );
      });
}
async function exportGrid() {
  try {
    const plugin = (await grid()?.getPlugins())?.find(
      (item) => item instanceof ExportExcelPlugin,
    );
    await plugin?.export({ workbookName: 'campaign-performance' });
  } catch {
    toaster.show({
      title: 'The workbook could not be exported.',
      tone: 'error',
    });
  }
}
watch(
  dialog,
  async (value, previous) => {
    if (value && !previous) {
      returnFocus =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      await nextTick();
      if (dialog.value && dialogElement.value && !dialogElement.value.open)
        dialogElement.value.showModal();
    } else if (!value && previous) {
      dialogElement.value?.close();
      if (returnFocus?.isConnected) returnFocus.focus();
      returnFocus = null;
    }
  },
  { flush: 'post' },
);
let viewport: MediaQueryList | undefined;
const resize = () => {
  compact.value = viewport?.matches ?? false;
};
onMounted(async () => {
  if (root.value) applyDemoChartColors(root.value);
  stopTheme = observeCurrentTheme((value) => {
    dark.value = value;
  });
  viewport = window.matchMedia('(max-width: 650px)');
  resize();
  viewport.addEventListener('change', resize);
  await nextTick();
  if (props.headerSlots && titleSuffix.value && headerActions.value)
    emit('headerSlotsReady', {
      titleSuffix: titleSuffix.value,
      actions: headerActions.value,
    });
});
onBeforeUnmount(() => {
  filterVersion++;
  filterPopover.destroy();
  filterEditor?.destroy();
  stopTheme?.();
  viewport?.removeEventListener('change', resize);
  toaster.dismiss();
  if (dialogElement.value?.open) dialogElement.value.close();
});

const deleteAction = {
  label: 'Delete',
  variant: 'danger' as const,
  onClick: remove,
};
</script>
<template>
  <section
    ref="root"
    class="demo-shell workbench workbench--campaign-performance"
  >
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row">
          <h1>{{ headerTitle ?? 'Ads Analytics' }}</h1>
          <span
            v-if="headerSlots"
            ref="titleSuffix"
            class="workbench-header-title-suffix"
          ></span>
        </div>
        <p>
          {{ filtered.filtered.length }} campaigns •
          {{ filtered.summary.live }} live in view • Sep 6 to Oct 5
        </p>
      </div>
      <div
        v-if="headerSlots"
        ref="headerActions"
        class="workbench-header-host-actions"
      ></div>
      <button v-rv-control
        class="demo-shell__add rv-btn rv-btn-primary primary"
        aria-label="New Campaign"
        data-icon="plus"
        @click="
          activeId = undefined;
          fromView = false;
          dialog = 'edit';
        "
        v-html="plusIcon"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div v-if="showSummary" class="workbench-stats">
        <div
          v-for="([label, value, detail], index) in summary"
          :key="label"
          class="workbench-stat"
        >
          <span>{{ label }}</span
          ><strong>{{ value }}</strong
          ><small :class="campaignSummaryTone(filtered.summary, index)">{{
            detail
          }}</small>
        </div>
      </div>
      <div v-show="!selected.length" class="workbench-toolbar">
        <Dropdown
          class-name="rv-select"
          :source="budgetOptions"
          :value="pacing"
          :config="dropdownConfig('Budget used')"
          @change="
            (value: unknown) => {
              if (typeof value === 'string') {
                pacing = value;
                refresh();
                void clearSelection();
              }
            }
          "
        />
        <SearchActionBar
          :value="query"
          aria-label="Search campaigns"
          placeholder="Search campaigns"
          type="search"
          @value-change="
            (value: string) => {
              query = value;
              refresh();
            }
          "
          class-name="workbench-search-tools"
        >
          <template #actions>
            <button v-rv-control
              ref="filterButton"
              class="rv-btn workbench-icon"
              :aria-label="activeFilter ? 'Filter (active)' : 'Filter'"
              :data-filter-active="String(!!activeFilter)"
              data-icon="filter"
              @click="openFilters"
            >
              {{ activeFilter ? 'Filter (active)' : 'Filter' }}</button
            ><button v-rv-control
              class="rv-btn"
              :aria-pressed="belowTargetOnly"
              @click="
                belowTargetOnly = !belowTargetOnly;
                refresh();
                void clearSelection();
              "
            >
              Below target {{ filtered.belowCount }}</button
            ><button v-rv-control
              class="rv-btn workbench-icon"
              aria-label="Export"
              data-icon="download"
              @click="exportGrid"
            >
              Export
            </button>
          </template>
        </SearchActionBar>
        <span class="workbench-toolbar-spacer"></span>
      </div>
      <div v-if="selected.length" class="campaign-bulk-host">
        <ActionBar
          label="Selected campaigns"
          :count="selected.length"
          :selection-label="`${selected.length} selected  •  ${compactMoney(selected.reduce((sum, row) => sum + row.spend, 0))} spend`"
          :positioning="{ mode: 'inline' }"
          :actions="selectionActions"
          @action="selectionAction"
          @open-change="
            (open: boolean) => {
              if (!open) void clearSelection();
            }
          "
        />
      </div>
      <Teleport :to="dialog && dialogElement ? dialogElement : 'body'"
        ><div class="workbench-toast-host">
          <Toaster
            :toaster="toaster"
            position="top-center"
            :visible-count="3"
          /></div
      ></Teleport>
      <div class="campaign-grid-shell">
        <RevoGrid
          v-if="configurator"
          ref="gridRef"
          class="workbench-grid cell-border"
          theme="compact"
          :row-size="51"
          :frame-size="2"
          :columns="gridColumns"
          :column-types="campaignColumnTypes"
          :plugins="campaignPlugins"
          :grid-configurator.camel.prop="{
            mountTo: configurator,
            miniMode: true,
            areas: ['filters'],
            theme: dark ? 'dark' : 'light',
          }"
          :pagination.prop="pagination"
          :filter.prop="filterConfig"
          :keyed-row-selection.camel.prop="campaignSelection"
          :column-dialog.camel.prop="{
            ...campaignColumnDialog,
            theme: dark ? 'dark' : 'light',
          }"
          :data-grid-context-menu.camel.prop="campaignColumnMenu"
          :additional-data="{ stretch: 1 }"
          :resize="true"
          style="--revo-grid-header-height: 32px"
          readonly
          hide-attribution
          @pagechange="page = $event.detail.skip"
          @keyedrowselectionchange="
            selectedIds = $event.detail.keys.filter(
              (key: unknown) => typeof key === 'string',
            )
          "
          @filterastchange="filterChanged($event)"
        />
        <aside ref="configurator" class="campaign-configurator-host"></aside>
      </div>
    </div>
    <dialog
      ref="dialogElement"
      class="workbench-dialog job-native-dialog"
      :aria-label="
        dialog === 'details'
          ? current?.label
          : dialog === 'edit'
            ? current
              ? 'Edit Campaign'
              : 'New Campaign'
            : 'Delete record?'
      "
      @cancel.prevent="dialog = null"
      @close="!dialogElement?.open && (dialog = null)"
    >
      <button v-rv-control
        v-if="dialog === 'details' || dialog === 'edit'"
        type="button"
        class="scale-drawer-close"
        style="z-index: 2"
        aria-label="Close"
        @click="dialog = null"
      >
        ×</button
      ><CampaignDetails
        v-if="dialog === 'details' && current"
        :row="current"
        @edit="
          fromView = true;
          dialog = 'edit';
        "
        @pause="pause"
        @remove="dialog = 'delete'"
      /><CampaignEditForm
        v-else-if="dialog === 'edit'"
        :row="current"
        :rows="rows"
        :from-view="fromView"
        @save="save"
        @cancel="dialog = null"
        @back="dialog = 'details'"
      /><template v-else-if="dialog === 'delete' && current"
        ><h2>Delete record?</h2>
        <p>{{ current.label }}</p>
        <DialogActionFooter
          class-name="workbench-actions"
          :cancel="{
            label: 'Cancel',
            onClick: () => {
              dialog = null;
            },
          }"
          :save="deleteAction"
      /></template>
    </dialog>
  </section>
</template>
