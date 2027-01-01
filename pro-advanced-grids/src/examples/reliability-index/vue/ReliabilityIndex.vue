<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from 'vue';
import {
  DialogActionFooter,
  Dropdown,
  SearchActionBar,
  SegmentedSwitch,
  Tabs,
  Toaster,
} from '@revolist/ui/vue';
import { createToaster } from '@revolist/ui/toaster';
import RevoGrid from '@revolist/vue3-datagrid';
import {
  ColumnDialogPlugin,
  type ColumnDialogConfig,
  ExportExcelPlugin,
  RowChartHoverPlugin,
  createCategoryRowHoverLink,
} from '@revolist/revogrid-pro';
import type { createLollipopChart } from '@revolist/charts/lollipop';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import {
  initialSlos,
  projectReliability,
  type Slo,
  type SloDraft,
  type ViewRow,
  type ReliabilitySort,
} from '../reliability-model';
import { createReliabilityColumns } from '../reliability-columns';
import {
  reliabilityPlugins,
  reliabilityColumnTypes,
  reliabilityColumnDialog,
  reliabilityColumnMenu,
  reliabilityTabCountClass,
  reliabilityScopes,
  reliabilityTeams,
  reliabilityWindows,
} from '../reliability-config';
import ReliabilityChart from './ReliabilityChart.vue';
import ReliabilityDetails from './ReliabilityDetails.vue';
import ReliabilityEditForm from './ReliabilityEditForm.vue';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
const props = withDefaults(
  defineProps<{ headerSlots?: boolean; headerTitle?: string }>(),
  { headerSlots: false },
);
const emit = defineEmits<{
  headerSlotsReady: [slots: { titleSuffix: HTMLElement; actions: HTMLElement }];
}>();
const root = ref<HTMLElement>();
const titleSuffix = ref<HTMLElement>();
const headerActions = ref<HTMLElement>();
const gridRef = ref<{ $el?: HTMLRevoGridElement } | HTMLRevoGridElement | null>(
  null,
);
const dialogElement = ref<HTMLDialogElement>();
const columnsButton = ref<HTMLButtonElement>();
const data = shallowRef<Slo[]>(structuredClone(initialSlos));
const scope = ref('Own objective');
const team = ref('All teams');
const windowValue = ref('Own');
const query = ref('');
const tab = ref<'All' | ViewRow['status']>('All');
const sort = ref<ReliabilitySort>('triage');
const ascending = ref(true);
const selectedId = ref('');
const dialog = ref<'details' | 'edit' | 'delete' | null>(null);
const activeId = ref<string>();
const dark = ref(false);
const toaster = createToaster();
const projection = computed(() =>
  projectReliability({
    data: data.value,
    scope: scope.value,
    team: team.value,
    windowValue: windowValue.value,
    query: query.value.trim().toLowerCase(),
    tab: tab.value,
    sort: sort.value,
    ascending: ascending.value,
  }),
);
const visible = computed(() =>
  projection.value.visible.map((row) => ({ ...row, trend: [...row.trend] })),
);
const activeRow = computed(() =>
  projection.value.all.find((row) => row.id === activeId.value),
);
const tabs = computed(() =>
  (['All', 'Exhausted', 'At Risk', 'Healthy'] as const).map((name) => ({
    value: name,
    label: name,
    count:
      name === 'All'
        ? projection.value.all.length
        : projection.value.all.filter((row) => row.status === name).length,
  })),
);
const tabCountClass = reliabilityTabCountClass;
const columnDialog = computed<ColumnDialogConfig>(() => ({
  ...reliabilityColumnDialog,
  theme: dark.value ? 'dark' : 'light',
}));
const dropdown = (ariaLabel: string, values: readonly string[]) => ({
  source: values.map((value) => ({ value, label: value })),
  config: { ariaLabel, topLayer: true, nativeTabNavigation: true },
});
const scopes = dropdown('Measure at objective', reliabilityScopes);
const teams = dropdown('Team', ['All teams', ...reliabilityTeams]);
const windows = reliabilityWindows.map((value) => ({ value, label: value }));
let activeChart: Awaited<ReturnType<typeof createLollipopChart>> | undefined;
let stopTheme: (() => void) | undefined;
let returnFocus: HTMLElement | null = null;
function grid() {
  const instance = gridRef.value;
  return (instance && '$el' in instance ? instance.$el : instance) as
    HTMLRevoGridElement | undefined;
}
const pluginReady = async () =>
  (await grid()?.getPlugins())?.find(
    (plugin) => plugin instanceof RowChartHoverPlugin,
  );
const hoverLink = createCategoryRowHoverLink({
  getChart: () => activeChart,
  getRowPlugin: pluginReady,
  highlightChartOnChartHover: true,
});
const rowHover = { key: 'id', onHover: hoverLink.onRowHover };
function chartReady(chart?: Awaited<ReturnType<typeof createLollipopChart>>) {
  activeChart = chart;
}
function sortBy(key: ReliabilitySort) {
  if (sort.value === key) ascending.value = !ascending.value;
  else {
    sort.value = key;
    ascending.value = true;
  }
}
function showDetails(row: ViewRow) {
  selectedId.value = row.id;
  activeId.value = row.id;
  dialog.value = 'details';
}
function edit(row?: Slo) {
  activeId.value = row?.id;
  dialog.value = 'edit';
}
const columns = createReliabilityColumns({
  sortBy,
  showDetails,
  getMeasurement: () => ({
    scope: scope.value,
    windowValue: windowValue.value,
  }),
});
function save(draft: SloDraft) {
  if (
    !draft.name.trim() ||
    !draft.service.trim() ||
    !Number.isFinite(draft.objective) ||
    draft.objective < 90 ||
    draft.objective >= 100
  )
    return;
  const active = data.value.find((item) => item.id === activeId.value);
  const values = {
    ...draft,
    name: draft.name.trim(),
    service: draft.service.trim(),
  };
  const row: Slo = active
    ? { ...active, ...values }
    : {
        ...values,
        id: `slo-${Date.now()}`,
        budget: 100,
        days: 0,
        alert: 'Quiet',
        kind: 'Availability',
        trend: Array(30).fill(100),
      };
  data.value = active
    ? data.value.map((item) => (item.id === active.id ? row : item))
    : [...data.value, row];
  dialog.value = null;
  toaster.show({
    title: active ? 'SLO updated.' : 'SLO created.',
    tone: 'success',
  });
}
function remove() {
  const index = data.value.findIndex((item) => item.id === activeId.value);
  if (index < 0) return;
  const row = data.value[index];
  data.value = data.value.filter((item) => item.id !== row.id);
  dialog.value = null;
  toaster.show({
    title: `${row.name} deleted.`,
    tone: 'success',
    action: {
      label: 'Undo',
      onClick: () => {
        const next = [...data.value];
        next.splice(Math.min(index, next.length), 0, row);
        data.value = next;
      },
    },
  });
}
async function showColumns() {
  const plugin = (await grid()?.getPlugins())?.find(
    (item) => item instanceof ColumnDialogPlugin,
  );
  if (columnsButton.value) plugin?.toggle(columnsButton.value);
}
async function exportGrid() {
  try {
    const plugin = (await grid()?.getPlugins())?.find(
      (item) => item instanceof ExportExcelPlugin,
    );
    await plugin?.export({ workbookName: 'reliability-index' });
  } catch {
    toaster.show({
      title: 'The workbook could not be exported.',
      tone: 'error',
    });
  }
}
watch(
  visible,
  (rows) => {
    hoverLink.reset();
    if (!rows.some((row) => row.id === selectedId.value))
      selectedId.value = rows[0]?.id ?? '';
  },
  { immediate: true },
);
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
onMounted(() => {
  if (root.value) applyDemoChartColors(root.value);
  stopTheme = observeCurrentTheme((value) => {
    dark.value = value;
  });
  if (props.headerSlots && titleSuffix.value && headerActions.value)
    emit('headerSlotsReady', {
      titleSuffix: titleSuffix.value,
      actions: headerActions.value,
    });
});
onBeforeUnmount(() => {
  stopTheme?.();
  hoverLink.destroy();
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
  <section ref="root" class="demo-shell workbench workbench--reliability-index">
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row">
          <h1>{{ headerTitle ?? 'Service Health' }}</h1>
          <span
            v-if="headerSlots"
            ref="titleSuffix"
            class="workbench-header-title-suffix"
          ></span>
        </div>
        <p>
          {{ projection.all.length }} SLOs •
          {{
            projection.all.filter((row) => row.status === 'Exhausted').length
          }}
          exhausted •
          {{ projection.all.filter((row) => row.alert === 'Paging').length }}
          paging
        </p>
      </div>
      <div
        v-if="headerSlots"
        ref="headerActions"
        class="workbench-header-host-actions"
      ></div>
      <button v-rv-control
        class="demo-shell__add rv-btn rv-btn-primary"
        aria-label="New SLO"
        @click="edit()"
        v-html="plusIcon"
      ></button>
    </header>
    <div class="workbench-summary">
      <Tabs
        class-name="reliability-tabs rv-tabs--underline"
        :count-class-name="tabCountClass"
        :options="tabs"
        :value="tab"
        v-bind="{ ariaLabel: 'Reliability status' }"
        @change="
          (value: string | number) => {
            if (typeof value === 'string') tab = value as typeof tab;
          }
        "
      />
    </div>
    <div class="demo-shell__body">
      <div class="workbench-toolbar">
        <SearchActionBar
          :value="query"
          aria-label="Search SLOs"
          placeholder="Search SLOs"
          type="search"
          @value-change="
            (value: string) => {
              query = value;
            }
          "
        >
          <template #actions
            ><button v-rv-control
              ref="columnsButton"
              class="rv-btn workbench-icon"
              @click="showColumns"
              aria-label="Columns"
              data-icon="columns"
            >
              Columns</button
            ><button v-rv-control
              class="rv-btn workbench-icon"
              @click="exportGrid"
              aria-label="Export XLSX"
              data-icon="download"
            >
              Export XLSX
            </button>
          </template>
        </SearchActionBar>
        <div class="workbench-toolbar-spacer"></div>
        <Dropdown
          class-name="rv-select"
          v-bind="scopes"
          :value="scope"
          @change="
            (value: unknown) => {
              if (typeof value === 'string') scope = value;
            }
          "
        />
        <div class="reliability-windows">
          <SegmentedSwitch
            :value="windowValue"
            role="group"
            v-bind="{ ariaLabel: 'Rolling window' }"
            :options="windows"
            @change="
              (value: string | number) => {
                if (typeof value === 'string') windowValue = value;
              }
            "
          />
        </div>
        <Dropdown
          class-name="rv-select"
          v-bind="teams"
          :value="team"
          @change="
            (value: unknown) => {
              if (typeof value === 'string') team = value;
            }
          "
        />
      </div>
      <Toaster :toaster="toaster" position="top-center" :visible-count="3" />
      <div class="reliability-grid-shell">
        <RevoGrid
          ref="gridRef"
          class="workbench-grid cell-border"
          theme="compact"
          :row-size="52"
          :frame-size="2"
          :columns="columns"
          :column-types="reliabilityColumnTypes"
          :source="visible"
          :plugins="reliabilityPlugins"
          :row-chart-hover.camel.prop="rowHover"
          :column-dialog.camel.prop="columnDialog"
          :data-grid-context-menu.camel.prop="reliabilityColumnMenu"
          :additional-data="{ stretch: 0 }"
          style="--revo-grid-header-height: 32px"
          readonly
          hide-attribution
        /><ReliabilityChart
          :rows="visible"
          :selected-id="selectedId"
          :on-chart-ready="chartReady"
          :on-chart-hover="hoverLink.onChartHover"
          @select="selectedId = $event"
          @details="showDetails"
        />
      </div>
    </div>
    <dialog
      ref="dialogElement"
      class="workbench-dialog job-native-dialog"
      :aria-label="
        dialog === 'edit'
          ? activeRow
            ? 'Edit SLO'
            : 'New SLO'
          : dialog === 'delete'
            ? 'Delete SLO?'
            : activeRow?.name
      "
      @cancel.prevent="dialog = null"
      @close="dialog = null"
    >
      <ReliabilityDetails
        v-if="dialog === 'details' && activeRow"
        :row="activeRow"
        @close="dialog = null"
        @edit="edit"
        @remove="dialog = 'delete'"
      /><ReliabilityEditForm
        v-else-if="dialog === 'edit'"
        :row="activeRow"
        @save="save"
        @cancel="dialog = null"
      /><template v-else-if="dialog === 'delete' && activeRow"
        ><h2>Delete SLO?</h2>
        <p>Delete {{ activeRow.name }}?</p>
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
