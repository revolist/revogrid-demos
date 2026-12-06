<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue';
import {
  DialogActionFooter,
  Dropdown,
  SearchActionBar,
  Switch,
  Tabs,
} from '@revolist/ui/vue';
import RevoGrid from '@revolist/vue3-datagrid';
import { ExportExcelPlugin } from '@revolist/revogrid-pro';
import { createToaster } from '@revolist/ui/toaster';
import { Toaster } from '@revolist/ui/vue';
import expandIcon from '@fortawesome/fontawesome-free/svgs/solid/angles-down.svg?raw';
import collapseIcon from '@fortawesome/fontawesome-free/svgs/solid/angles-up.svg?raw';
import { stretchedColumnWidth } from '../../../../../composables/column-stretch';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { number } from '../../../shared/workbench-values';
import {
  cohortPlugins,
  cohortColumnDialog,
  createCohortColumnMenu,
  cohortChoices,
  cohortRiskChoices,
  cohortGroupingChoices,
  cohortDropdown as makeDropdown,
} from '../cohort-config';
import { createCohortColumns } from '../cohort-columns';
import { bindCohortTooltip } from '../cohort-tooltip';
import {
  signals,
  cardiology,
  outcomes,
  stageNames,
  projectCohorts,
  summarizeCohorts,
  type CohortGrouping,
} from '../cohort-model';
import type { CohortSortKey } from '../cohort-sort';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../styles/cohort-framework.scss';

const props = withDefaults(
  defineProps<{ headerSlots?: boolean; headerTitle?: string }>(),
  { headerSlots: false },
);
const emit = defineEmits<{
  headerSlotsReady: [slots: { titleSuffix: HTMLElement; actions: HTMLElement }];
}>();
const titleSuffix = ref<HTMLElement>();
const headerActions = ref<HTMLElement>();
const root = ref<HTMLElement>();
const gridRef = ref<{ $el?: HTMLRevoGridElement } | HTMLRevoGridElement | null>(
  null,
);
const dialogElement = ref<HTMLDialogElement>();
const detailsHost = ref<HTMLElement>();
const mode = ref<CohortGrouping>('Intake area');
const cohort = ref('Community Rehabilitation');
const riskFilter = ref('All hold risk');
const stageFilter = ref('All stages');
const query = ref('');
const showNotes = ref(true);
const expanded = ref(new Set(['Clinical Fit', 'Coverage Fit']));
const sort = ref<{ key: CohortSortKey; direction: 1 | -1 } | null>(null);
const signalWidth = ref(292);
const compact = ref(false);
const dialogOpen = ref(false);
const toaster = createToaster();
let returnFocus: HTMLElement | null = null;
let resizeObserver: ResizeObserver | undefined;
let releaseTooltip: (() => void) | undefined;
let media: MediaQueryList | undefined;
const cohortSignals = computed(() =>
  cohort.value === 'Preventive Care Access' ? cardiology : signals,
);
const projection = computed(() =>
  projectCohorts({
    signals: cohortSignals.value,
    mode: mode.value,
    riskFilter: riskFilter.value,
    stageFilter: stageFilter.value,
    query: query.value.trim().toLowerCase(),
    expanded: expanded.value,
    sort: sort.value,
  }),
);
const rows = computed(() => projection.value.rows.map((row) => ({ ...row })));
const footer = computed(() =>
  projection.value.filtered.length
    ? [
        {
          ...projection.value.stats,
          label: 'Visible Signals',
          count: projection.value.filtered.length,
          footer: true,
        },
      ]
    : [],
);
const rowSize = computed(() => (compact.value ? 84 : 56));
const rowDefinitions = computed(() => [
  ...rows.value.map((row, index) => ({
    type: 'rgRow' as const,
    index,
    size: row.group ? 44 : rowSize.value,
  })),
  { type: 'rowPinEnd' as const, index: 0, size: 32 },
]);
const gridHeight = computed(
  () =>
    32 +
    rows.value.reduce((sum, row) => sum + (row.group ? 44 : rowSize.value), 0) +
    (footer.value.length ? 32 : 0),
);
const summary = computed(() => summarizeCohorts(projection.value.stats));
const columnDefinitions = createCohortColumns({
  sort: () => sort.value,
  showNotes: () => showNotes.value,
  signals: () => cohortSignals.value,
  toggleGroup: (name) => {
    const next = new Set(expanded.value);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    expanded.value = next;
  },
  showDetails: openDetails,
});
const columns = computed(() => {
  void showNotes.value;
  void sort.value;
  return [
    { ...columnDefinitions[0], size: signalWidth.value },
    ...columnDefinitions.slice(1),
  ];
});
const columnMenu = createCohortColumnMenu((next) => {
  sort.value = next;
}, grid);
const cohortDropdown = makeDropdown('Cohort', cohortChoices);
const riskDropdown = makeDropdown('Filter by hold risk', cohortRiskChoices);
const stageDropdown = makeDropdown('Filter by largest stage drop', [
  'All stages',
  ...stageNames,
]);
const tabOptions = cohortGroupingChoices.map((value) => ({
  value,
  label: value,
}));
function grid() {
  const instance = gridRef.value;
  return (instance && '$el' in instance ? instance.$el : instance) as
    HTMLRevoGridElement | undefined;
}
function setMode(value: string | number) {
  if (typeof value === 'string') {
    mode.value = value as CohortGrouping;
    expanded.value = new Set();
  }
}
function setCohort(value: unknown) {
  if (typeof value === 'string') {
    cohort.value = value;
    expanded.value = new Set();
  }
}
function toggleAll() {
  expanded.value = new Set(
    projection.value.allExpanded
      ? []
      : projection.value.groups.map((group) => group.name),
  );
}
async function openDetails(content: HTMLElement) {
  returnFocus =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  dialogOpen.value = true;
  await nextTick();
  detailsHost.value?.replaceChildren(content);
  if (dialogElement.value && !dialogElement.value.open)
    dialogElement.value.showModal();
}
function closeDetails() {
  dialogOpen.value = false;
  if (dialogElement.value?.open) dialogElement.value.close();
  if (returnFocus?.isConnected) returnFocus.focus();
  returnFocus = null;
}
async function exportGrid() {
  try {
    const plugin = (await grid()?.getPlugins())?.find(
      (item) => item instanceof ExportExcelPlugin,
    );
    await plugin?.export({ workbookName: 'patient-cohorts' });
  } catch {
    toaster.show({
      title: 'The workbook could not be exported.',
      tone: 'error',
    });
  }
}
function updateWidth() {
  const instance = grid();
  if (!instance) return;
  compact.value = !!media?.matches;
  const minimum = compact.value
    ? Math.max(150, Math.min(260, instance.clientWidth - 143))
    : 292;
  signalWidth.value = stretchedColumnWidth(
    instance.clientWidth,
    127 + outcomes.length * 145,
    minimum,
  );
}
onMounted(() => {
  if (root.value) applyDemoChartColors(root.value);
  if (props.headerSlots && titleSuffix.value && headerActions.value)
    emit('headerSlotsReady', {
      titleSuffix: titleSuffix.value,
      actions: headerActions.value,
    });
  media = window.matchMedia('(max-width: 650px)');
  media.addEventListener('change', updateWidth);
});
watch(
  gridRef,
  () => {
    releaseTooltip?.();
    resizeObserver?.disconnect();
    const instance = grid();
    if (!instance) return;
    releaseTooltip = bindCohortTooltip(instance);
    resizeObserver = new ResizeObserver(updateWidth);
    resizeObserver.observe(instance);
    updateWidth();
  },
  { flush: 'post' },
);
onBeforeUnmount(() => {
  releaseTooltip?.();
  resizeObserver?.disconnect();
  media?.removeEventListener('change', updateWidth);
  toaster.dismiss();
  if (dialogElement.value?.open) dialogElement.value.close();
});
</script>

<template>
  <section ref="root" class="demo-shell workbench workbench--patient-cohorts">
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row">
          <h1>{{ headerTitle ?? 'Patient Access' }}</h1>
          <span
            v-if="headerSlots"
            ref="titleSuffix"
            class="workbench-header-title-suffix"
          ></span>
        </div>
        <p>
          {{
            cohort === 'Preventive Care Access'
              ? 'Referral triage for high-intent heart care'
              : 'Care navigation signals for referral and appointment planning'
          }}
        </p>
      </div>
      <div
        v-if="headerSlots"
        ref="headerActions"
        class="workbench-header-host-actions"
      ></div>
    </header>
    <div class="demo-shell__body">
      <div class="workbench-summary cohort-tab-bar">
        <Tabs
          class-name="cohort-tabs rv-tabs--underline"
          v-bind="{ ariaLabel: 'Cohort grouping' }"
          :value="mode"
          :options="tabOptions"
          @change="setMode"
        />
      </div>
      <div class="cohort-stage-summary">
        <span
          >Answers<b>{{ number(summary.answers) }}</b></span
        ><span
          >Started care<b
            >{{ number(summary.started) }} / {{ number(summary.answers) }}</b
          ></span
        ><span class="cohort-stage-summary__hold"
          >Hold Risk<b>{{ number(summary.hold) }}</b></span
        ><span v-if="summary.drop"
          >Largest drop<b
            >{{ summary.drop.stage }} −{{ number(summary.drop.count) }}</b
          ></span
        >
      </div>
      <div class="workbench-toolbar">
        <div class="cohort-filter">
          <Dropdown
            class-name="rv-select"
            v-bind="cohortDropdown"
            :value="cohort"
            @change="setCohort"
          />
        </div>
        <div class="cohort-filter">
          <Dropdown
            class-name="rv-select"
            v-bind="riskDropdown"
            :value="riskFilter"
            @change="
              (value: unknown) => {
                if (typeof value === 'string') riskFilter = value;
              }
            "
          />
        </div>
        <div class="cohort-filter">
          <Dropdown
            class-name="rv-select"
            v-bind="stageDropdown"
            :value="stageFilter"
            @change="
              (value: unknown) => {
                if (typeof value === 'string') stageFilter = value;
              }
            "
          />
        </div>
        <div class="cohort-notes">
          <Switch
            :checked="showNotes"
            label="Notes"
            v-bind="{ ariaLabel: 'Toggle signal notes' }"
            @change="
              (value: boolean) => {
                showNotes = value;
              }
            "
          />
        </div>
        <div class="workbench-toolbar-spacer"></div>
        <div class="cohort-search-tools">
          <SearchActionBar
            :value="query"
            aria-label="Search signals"
            placeholder="Search signals"
            type="search"
            @value-change="
              (value: string) => {
                query = value;
              }
            "
          >
            <template #actions>
              <button v-rv-control
                class="rv-btn workbench-icon"
                :aria-label="
                  projection.allExpanded
                    ? 'Collapse all groups'
                    : 'Expand all groups'
                "
                :title="
                  projection.allExpanded
                    ? 'Collapse all groups'
                    : 'Expand all groups'
                "
                @click="toggleAll"
                v-html="projection.allExpanded ? collapseIcon : expandIcon"
              ></button>
              <button v-rv-control
                class="rv-btn workbench-icon"
                aria-label="Export"
                title="Export"
                data-icon="download"
                @click="exportGrid"
              >
                Export
              </button>
            </template>
          </SearchActionBar>
        </div>
      </div>
      <Toaster :toaster="toaster" position="top-center" :visible-count="3" />
      <RevoGrid
        ref="gridRef"
        class="workbench-grid cell-border"
        theme="compact"
        :row-size="56"
        :frame-size="2"
        :columns="columns"
        :source="rows"
        :pinned-bottom-source="footer"
        :row-definitions="rowDefinitions"
        :plugins="cohortPlugins"
        :column-dialog.camel.prop="cohortColumnDialog"
        :data-grid-context-menu.camel.prop="columnMenu"
        :style="{
          height: `${gridHeight}px`,
          '--revo-grid-header-height': '32px',
        }"
        readonly
        hide-attribution
      />
    </div>
    <dialog
      ref="dialogElement"
      class="workbench-dialog"
      aria-labelledby="patient-details-title"
      @cancel.prevent="closeDetails"
      @close="closeDetails"
    >
      <template v-if="dialogOpen"
        ><h2 id="patient-details-title">Checkpoint details</h2>
        <div ref="detailsHost"></div>
        <DialogActionFooter
          class-name="workbench-actions"
          :cancel="{ label: 'Close', onClick: closeDetails }"
          :save="false"
      /></template>
    </dialog>
  </section>
</template>
