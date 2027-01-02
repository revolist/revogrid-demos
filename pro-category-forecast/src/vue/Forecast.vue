<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { editNewForecastLine } from '../forecast-new-line-editor';
import { dropdownConfig as config } from '../../../composables/demo-dropdown';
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
  Toaster,
} from '@revolist/ui/vue';
import { createToaster } from '@revolist/ui/toaster';
import {
  PopoverController,
  TooltipController,
} from '@revolist/ui/core/popover-controller';
import RevoGrid from '@revolist/vue3-datagrid';
import { ColumnDialogPlugin, ExportExcelPlugin } from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import filterIcon from '../../../composables/filter-icon.svg?raw';
import { applyDemoChartColors } from '../../../composables/demo-colors';
import {
  departments,
  initialLines,
  months,
  newLine,
  type Department,
  type Line,
} from '../forecast-data';
import {
  createColumns,
  forecastText,
  signed,
  type ForecastText,
} from '../forecast-columns';
import {
  forecastPlugins,
  forecastColumnTypes,
  forecastTooltip,
  forecastColumnDialog,
  forecastColumnMenu,
} from '../forecast-config';
import { projectForecast } from '../forecast-projection';
import { mountForecastAlignment } from '../forecast-alignment';
import { renderSummary, releaseSummary } from '../forecast-summary';
import { orderedForecastLines } from '../forecast-detail';
import {
  saveForecastLine,
  removeForecastLine,
  type ForecastDraft,
} from '../forecast-editor';
import ForecastLineForm from './ForecastLineForm.vue';
import ForecastLineDetails from './ForecastLineDetails.vue';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../composables/demo-palette.scss';
import '../../../composables/clickup-theme.scss';
import '../../../pro-advanced-grids/src/styles/campaign-rich-options.scss';
import '../forecast.scss';
const props = withDefaults(
  defineProps<{
    headerSlots?: boolean;
    headerTitle?: string;
    messages?: Partial<ForecastText>;
  }>(),
  { headerSlots: false },
);
const emit = defineEmits<{
  headerSlotsReady: [slots: { titleSuffix: HTMLElement; actions: HTMLElement }];
}>();
const text = computed(() => ({ ...forecastText, ...props.messages }));
const root = ref<HTMLElement>(),
  titleSuffix = ref<HTMLElement>(),
  headerActions = ref<HTMLElement>(),
  gridRef = ref<{ $el?: HTMLRevoGridElement } | HTMLRevoGridElement | null>(
    null,
  ),
  summary = ref<HTMLElement>(),
  summaryTrack = ref<HTMLElement>(),
  filterButton = ref<HTMLButtonElement>(),
  filterPanel = ref<HTMLElement>(),
  columnsButton = ref<HTMLButtonElement>(),
  addButton = ref<HTMLButtonElement>(),
  searchHost = ref<HTMLElement>(),
  dialogElement = ref<HTMLDialogElement>();
function grid() {
  const item = gridRef.value;
  return (item && '$el' in item ? item.$el : item) as
    HTMLRevoGridElement | undefined;
}
const lines = shallowRef(initialLines.slice()),
  closeMonth = ref(7),
  query = ref(''),
  department = ref(''),
  status = ref(''),
  heat = ref('all'),
  compact = ref(false),
  revision = ref(0),
  editingLineId = ref<string>(),
  activeId = ref<string>(),
  dialog = ref<'profile' | 'edit' | 'delete' | 'growth' | null>(null),
  fromProfile = ref(false),
  group = ref<Department>(),
  growthDialog = ref<Department>(),
  growthOriginal = ref(0),
  growthSaved = ref(false),
  filterOpen = ref(false);
const collapsed = new Set<Department>(),
  growth = new Map(departments.map((item) => [item.name, Number(item.growth)])),
  savedGrowth = new Map(growth),
  bands = new Map<Department | 'all', number>();
const toaster = createToaster(),
  filterPopover = new PopoverController(),
  addTooltip = new TooltipController();
let nextId = 0,
  viewport: MediaQueryList | undefined,
  disposeAlignment: (() => void) | undefined,
  gridObserver: MutationObserver | undefined,
  returnFocus: HTMLElement | null = null;
const projection = computed(() => {
  void revision.value;
  return projectForecast({
    lines: lines.value,
    closeMonth: closeMonth.value,
    growth,
    savedGrowth,
    collapsed,
    compact: compact.value,
    query: query.value,
    department: department.value,
    status: status.value,
    totalLabel: text.value.total,
  });
});
const ordered = computed(() =>
  orderedForecastLines(
    lines.value,
    query.value,
    department.value,
    status.value,
  ),
);
const current = computed(() =>
  lines.value.find((item) => item.id === activeId.value),
);
const currentIndex = computed(() =>
  ordered.value.findIndex((item) => item.id === activeId.value),
);
const scenarioMoney = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const scenarioDelta = computed(
  () => projection.value.totals.outlook - projection.value.savedOutlook,
);
const departmentOptions = computed(() => [
  { value: '', label: text.value.allDepartments },
  ...departments.map((item) => ({ value: item.name, label: item.name })),
]);
const statusOptions = computed(() => [
  { value: '', label: text.value.allStatuses },
  { value: 'Active', label: text.value.active },
  { value: 'New', label: text.value.new },
  { value: 'Exit', label: text.value.exit },
]);
const periodOptions = months.map((month, index) => ({
  value: String(index),
  label: `${month} ${index < 2 ? 2025 : 2026}`,
}));
const heatOptions = computed(() => [
  { value: 'all', label: text.value.globalHeat },
  { value: 'department', label: text.value.departmentHeat },
]);
function refresh() {
  revision.value++;
}
function toggleDepartment(name: Department) {
  if (collapsed.has(name)) collapsed.delete(name);
  else collapsed.add(name);
  refresh();
}
function toggleAll() {
  const all = projection.value.allFolded;
  collapsed.clear();
  if (!all) departments.forEach((item) => collapsed.add(item.name));
  refresh();
}
function report(title: string, undo: () => void) {
  toaster.show({
    title,
    tone: 'success',
    action: {
      label: text.value.undo,
      onClick: () => {
        undo();
        refresh();
      },
    },
  });
}
function addGridLine(name: Department) {
  if (editingLineId.value) return;
  const info = departments.find((item) => item.name === name)!;
  const line = newLine(`added-${++nextId}`, {
    name: text.value.newLine,
    department: name,
    planner: info.planner,
    status: 'New',
    plan: 0,
  });
  let index = lines.value.length;
  for (let i = lines.value.length - 1; i >= 0; i--)
    if (lines.value[i].department === name) {
      index = i + 1;
      break;
    }
  lines.value.splice(index, 0, line);
  collapsed.delete(name);
  query.value = '';
  if (department.value && department.value !== name) department.value = '';
  if (status.value && status.value !== 'New') status.value = '';
  editingLineId.value = line.id;
  refresh();
  nextTick(() => {
    const row = projection.value.source.findIndex(
      (item) => item.line?.id === line.id,
    );
    if (row >= 0)
      void editNewForecastLine(grid()!, row, (value, cancel) =>
        finishNewLine(line.id, value, cancel),
      );
  });
}
function finishNewLine(id: string, value: string, cancel: boolean) {
  if (editingLineId.value !== id) return;
  editingLineId.value = undefined;
  if (cancel) lines.value = lines.value.filter((item) => item.id !== id);
  else {
    const name = value.trim() || text.value.newLine;
    lines.value = lines.value.map((item) =>
      item.id === id ? { ...item, name } : item,
    );
    report(text.value.created(name), () => {
      lines.value = lines.value.filter((item) => item.id !== id);
    });
  }
  refresh();
}
function openProfile(line: Line) {
  activeId.value = line.id;
  dialog.value = 'profile';
}
function openLine(line?: Line, selectedGroup?: Department, opened = false) {
  activeId.value = line?.id;
  group.value = selectedGroup;
  fromProfile.value = opened;
  dialog.value = 'edit';
}
function openGrowth(name: Department) {
  growthDialog.value = name;
  growthOriginal.value = growth.get(name) ?? 0;
  growthSaved.value = false;
  dialog.value = 'growth';
}
const columns = computed(() =>
  createColumns({
    text: text.value,
    closeMonth: closeMonth.value,
    bands,
    heatByDepartment: heat.value === 'department',
    compact: compact.value,
    lineWidth: compact.value ? 183 : 156,
    toggleAll,
    allCollapsed: () => projection.value.allFolded,
    toggleDepartment,
    adjust: openGrowth,
    setGrowth: (name, value) => {
      if (growth.get(name) !== value) {
        growth.set(name, value);
        refresh();
      }
    },
    hasGrowthDraft: (name) => growth.get(name) !== savedGrowth.get(name),
    saveGrowth: (name) => {
      savedGrowth.set(name, growth.get(name)!);
      refresh();
    },
    revertGrowth: (name) => {
      growth.set(name, savedGrowth.get(name)!);
      refresh();
    },
    edit: (line) => openLine(line),
    open: openProfile,
    addLine: addGridLine,
  }),
);
function saveLine(draft: ForecastDraft) {
  const line = current.value,
    change = saveForecastLine(
      lines.value,
      draft,
      line?.id ?? `added-${++nextId}`,
      line,
    );
  lines.value = change.lines;
  collapsed.delete(draft.department);
  report(
    line ? text.value.updated(draft.name) : text.value.created(draft.name),
    () => {
      lines.value = change.undo(lines.value);
    },
  );
  refresh();
  dialog.value = fromProfile.value && line ? 'profile' : null;
}
function deleteLine() {
  const line = current.value;
  if (!line) return;
  const change = removeForecastLine(lines.value, line);
  if (!change) return;
  lines.value = change.lines;
  dialog.value = null;
  report(text.value.deleted(line.name), () => {
    lines.value = change.undo(lines.value);
  });
  refresh();
}
function setGrowth(value: number) {
  if (!growthDialog.value) return;
  growth.set(growthDialog.value, value);
  refresh();
}
function saveGrowth() {
  if (growthDialog.value) {
    savedGrowth.set(growthDialog.value, growth.get(growthDialog.value)!);
    growthSaved.value = true;
    refresh();
  }
  dialog.value = null;
}
function toggleFilter() {
  if (filterPopover.isOpen) filterPopover.close(false);
  else if (root.value && filterPanel.value && filterButton.value) {
    filterOpen.value = true;
    filterPopover.open({
      anchor: filterButton.value,
      content: filterPanel.value,
      appendTo: root.value,
      display: 'grid',
      onClose: () => (filterOpen.value = false),
    });
  }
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
    await plugin?.export({ workbookName: 'category-forecast' });
  } catch {
    toaster.show({ title: text.value.reportError, tone: 'error' });
  }
}
watch(
  projection,
  async (value) => {
    for (const [key, amount] of value.bands) bands.set(key, amount);
    await nextTick();
    if (summaryTrack.value)
      renderSummary(
        summaryTrack.value,
        value.totals,
        closeMonth.value,
        value.planned,
        text.value,
      );
    void grid()?.refresh?.('all');
  },
  { immediate: true, flush: 'post' },
);
watch(
  dialog,
  async (value, previous) => {
    if (
      previous === 'growth' &&
      value !== 'growth' &&
      growthDialog.value &&
      !growthSaved.value
    ) {
      growth.set(growthDialog.value, growthOriginal.value);
      refresh();
    }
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
  viewport = window.matchMedia('(max-width: 650px)');
  resize();
  viewport.addEventListener('change', resize);
  document.addEventListener('keydown', shortcut);
  if (addButton.value)
    addTooltip.bind(addButton.value, text.value.add, { delay: 200 });
  await nextTick();
  const connect = () => {
    const instance =
      root.value?.querySelector<HTMLRevoGridElement>('revo-grid');
    if (!instance || !root.value || !summary.value || !summaryTrack.value)
      return;
    disposeAlignment = mountForecastAlignment(
      instance,
      root.value,
      summary.value,
      summaryTrack.value,
    );
    void instance.componentOnReady().then(() => {
      instance.cellMerge = projection.value.merges;
      instance.source = projection.value.source;
      void instance.refresh('all');
    });
    gridObserver?.disconnect();
  };
  if (root.value) {
    gridObserver = new MutationObserver(connect);
    gridObserver.observe(root.value, { childList: true, subtree: true });
    connect();
  }
  if (summaryTrack.value)
    renderSummary(
      summaryTrack.value,
      projection.value.totals,
      closeMonth.value,
      projection.value.planned,
      text.value,
    );
  if (props.headerSlots && titleSuffix.value && headerActions.value)
    emit('headerSlotsReady', {
      titleSuffix: titleSuffix.value,
      actions: headerActions.value,
    });
});
onBeforeUnmount(() => {
  gridObserver?.disconnect();
  disposeAlignment?.();
  filterPopover.destroy();
  addTooltip.destroy();
  viewport?.removeEventListener('change', resize);
  document.removeEventListener('keydown', shortcut);
  if (summaryTrack.value) releaseSummary(summaryTrack.value);
  toaster.dismiss();
  if (dialogElement.value?.open) dialogElement.value.close();
});
</script>
<template>
  <section
    ref="root"
    class="demo-shell forecast"
    :aria-label="headerTitle ?? text.title"
  >
    <header
      class="demo-shell__heading forecast-heading"
      :class="{ 'workbench-heading': headerSlots }"
    >
      <div>
        <div class="workbench-header-title-row">
          <h1>{{ headerTitle ?? text.title }}</h1>
          <span
            v-if="headerSlots"
            ref="titleSuffix"
            class="workbench-header-title-suffix"
          ></span>
        </div>
        <p class="forecast-muted">
          {{ text.actualTo(months[closeMonth]) }} •
          {{ text.lineCount(projection.matching.length) }} •
          {{ projection.visibleDepartments.length }} departments
        </p>
      </div>
      <div
        v-if="headerSlots"
        ref="headerActions"
        class="workbench-header-host-actions"
      ></div>
      <template v-if="!headerSlots"
        ><div class="forecast-toolbar">
          <div ref="searchHost">
            <SearchActionBar
              :value="query"
              :aria-label="text.find"
              :placeholder="text.find"
              type="search"
              @value-change="(v: string) => (query = v)"
            >
              <template #actions>
                <div class="forecast-filter">
                  <button v-rv-control
                    ref="filterButton"
                    type="button"
                    class="rv-btn forecast-filter__trigger"
                    :aria-label="text.filter"
                    :title="text.filter"
                    aria-haspopup="dialog"
                    :aria-expanded="filterOpen"
                    :data-filter-active="String(!!department || !!status)"
                    @click="toggleFilter"
                    v-html="filterIcon"
                  ></button>
                </div>
                <button v-rv-control
                  ref="columnsButton"
                  class="rv-btn forecast-button forecast-icon"
                  data-icon="columns"
                  :aria-label="text.columns"
                  @click="showColumns"
                >
                  {{ text.columns }}</button
                ><button v-rv-control
                  class="rv-btn forecast-button forecast-icon"
                  data-icon="download"
                  :aria-label="text.export"
                  @click="exportGrid"
                >
                  {{ text.export }}
                </button>
              </template>
            </SearchActionBar>
          </div>
        </div>
        <div data-forecast-dropdown>
          <Dropdown
            class-name="rv-select"
            :source="periodOptions"
            :value="String(closeMonth)"
            :config="config(text.actualPeriod)"
            @change="(v: unknown) => (closeMonth = Number(v))"
          /></div></template
      ><button v-rv-control
        ref="addButton"
        class="demo-shell__add forecast-button primary rv-btn rv-btn-primary"
        :aria-label="text.add"
        data-icon="plus"
        @click="addGridLine((department || departments[0].name) as Department)"
        v-html="plusIcon"
      ></button>
    </header>
    <div
      ref="filterPanel"
      class="forecast-filter-panel"
      hidden
      role="dialog"
      :aria-label="text.filter"
    >
      <div class="forecast-field">
        <span>{{ text.department }}</span
        ><Dropdown
          class-name="rv-select"
          :source="departmentOptions"
          :value="department"
          :config="config(text.department)"
          @change="(v: unknown) => (department = String(v))"
        />
      </div>
      <div class="forecast-field">
        <span>{{ text.status }}</span
        ><Dropdown
          class-name="rv-select"
          :source="statusOptions"
          :value="status"
          :config="config(text.status)"
          @change="(v: unknown) => (status = String(v))"
        />
      </div>
      <button v-rv-control
        class="forecast-button rv-btn"
        :disabled="!projection.visibleDepartments.length"
        @click="toggleAll"
      >
        {{ projection.allFolded ? text.expandAll : text.collapseAll }}
      </button>
    </div>
    <div class="demo-shell__body">
      <div :class="headerSlots ? 'forecast-overview-bar' : ''">
        <div
          class="forecast-scenario"
          role="group"
          :aria-label="text.scenarioImpact"
        >
          <span class="forecast-scenario__item"
            ><span>{{ text.scenarioBaseline }}</span
            ><strong>{{
              scenarioMoney.format(projection.savedOutlook)
            }}</strong></span
          ><span class="forecast-scenario__item"
            ><span>{{ text.scenarioRevised }}</span
            ><strong>{{
              scenarioMoney.format(projection.totals.outlook)
            }}</strong></span
          ><span class="forecast-scenario__item"
            ><span>{{ text.scenarioChange }}</span
            ><strong
              >{{ scenarioDelta < 0 ? '−' : '+'
              }}{{ scenarioMoney.format(Math.abs(scenarioDelta)) }}</strong
            ></span
          ><span class="forecast-scenario__count">{{
            text.scenarioLines(projection.affected)
          }}</span>
        </div>
        <div v-if="headerSlots" class="forecast-toolbar">
          <div ref="searchHost">
            <SearchActionBar
              :value="query"
              :aria-label="text.find"
              :placeholder="text.find"
              type="search"
              @value-change="(v: string) => (query = v)"
            >
              <template #actions>
                <button v-rv-control
                  ref="filterButton"
                  type="button"
                  class="rv-btn forecast-filter__trigger"
                  :aria-label="text.filter"
                  :title="text.filter"
                  aria-haspopup="dialog"
                  :aria-expanded="filterOpen"
                  :data-filter-active="String(!!department || !!status)"
                  @click="toggleFilter"
                  v-html="filterIcon"
                ></button
                ><button v-rv-control
                  ref="columnsButton"
                  class="rv-btn forecast-button forecast-icon"
                  data-icon="columns"
                  :aria-label="text.columns"
                  @click="showColumns"
                >
                  {{ text.columns }}</button
                ><button v-rv-control
                  class="rv-btn forecast-button forecast-icon"
                  data-icon="download"
                  :aria-label="text.export"
                  @click="exportGrid"
                >
                  {{ text.export }}
                </button>
              </template>
            </SearchActionBar>
          </div>
          <div data-forecast-dropdown>
            <Dropdown
              class-name="rv-select"
              :source="periodOptions"
              :value="String(closeMonth)"
              :config="config(text.actualPeriod)"
              @change="(v: unknown) => (closeMonth = Number(v))"
            />
          </div>
        </div>
      </div>
      <div ref="summary" class="forecast-summary">
        <div class="forecast-legend">
          <div class="forecast-field">
            <span>Heat by</span
            ><Dropdown
              class-name="rv-select"
              :source="heatOptions"
              :value="heat"
              :config="config(text.heat)"
              @change="(v: unknown) => (heat = String(v))"
            />
          </div>
          <p class="forecast-muted">{{ text.heatHint }}</p>
        </div>
        <div class="forecast-summary-scroll">
          <div ref="summaryTrack" class="forecast-summary-track"></div>
        </div>
      </div>
      <Teleport :to="dialog && dialogElement ? dialogElement : (root ?? 'body')"
        ><div class="forecast-toast-host">
          <Toaster :toaster="toaster" position="top-center" /></div
      ></Teleport>
      <RevoGrid
        v-show="projection.matching.length"
        ref="gridRef"
        class="forecast-grid cell-border"
        theme="compact"
        :row-size="36"
        :frame-size="2"
        :columns="columns"
        :column-types="forecastColumnTypes"
        :source="projection.source"
        :pinned-bottom-source="projection.pinnedBottom"
        :plugins="forecastPlugins"
        :cell-merge.camel.prop="projection.merges"
        :tooltip.prop="forecastTooltip"
        :column-dialog.camel.prop="forecastColumnDialog(text.columns)"
        :data-grid-context-menu.camel.prop="forecastColumnMenu"
        :additional-data="{ stretch: compact ? 0 : 1 }"
        :can-focus="false"
        :disable-virtual-x="true"
        style="--revo-grid-header-height: 32px"
        readonly
        hide-attribution
      />
      <p v-show="!projection.matching.length" class="forecast-empty">
        {{ text.noResults }}
      </p>
      <dialog
        ref="dialogElement"
        :class="[
          'forecast-dialog',
          'rv-dialog',
          {
            'is-profile':
              dialog === 'profile' || (dialog === 'edit' && fromProfile),
          },
        ]"
        aria-labelledby="forecast-dialog-title"
        @cancel.prevent="dialog = null"
        @close="!dialogElement?.open && (dialog = null)"
      >
        <ForecastLineDetails
          v-if="dialog === 'profile' && current"
          :key="current.id"
          :line="current"
          :index="currentIndex"
          :count="ordered.length"
          :close-month="closeMonth"
          :growth="growth.get(current.department) ?? 0"
          :text="text"
          @previous="openProfile(ordered[currentIndex - 1])"
          @next="openProfile(ordered[currentIndex + 1])"
          @edit="openLine(current, undefined, true)"
          @remove="dialog = 'delete'"
          @close="dialog = null"
        /><ForecastLineForm
          v-else-if="dialog === 'edit'"
          :key="activeId ?? 'new'"
          :line="current"
          :group="group"
          :from-profile="fromProfile"
          :text="text"
          @save="saveLine"
          @cancel="dialog = null"
          @back="dialog = 'profile'"
          @remove="dialog = 'delete'"
        />
        <form
          v-else-if="dialog === 'delete' && current"
          class="rv-dialog__surface"
          @submit.prevent="deleteLine"
        >
          <h2 id="forecast-dialog-title">{{ text.deletePrompt }}</h2>
          <p>{{ current.name }}</p>
          <DialogActionFooter
            :cancel="{ label: text.cancel, onClick: () => (dialog = null) }"
            :save="{ label: 'Delete' }"
          />
        </form>
        <form
          v-else-if="dialog === 'growth' && growthDialog"
          class="rv-dialog__surface"
          @submit.prevent="saveGrowth"
        >
          <h2 id="forecast-dialog-title">
            {{ growthDialog }} · {{ text.growth }}
          </h2>
          <label class="forecast-field"
            ><span>{{ text.growth }}</span
            ><input v-rv-control
              type="range"
              class="rv-native-slider"
              min="-20"
              max="20"
              :value="growth.get(growthDialog)"
              @input="
                setGrowth(Number(($event.target as HTMLInputElement).value))
              " /></label
          ><output class="forecast-growth-value">{{
            signed.format((growth.get(growthDialog) ?? 0) / 100)
          }}</output
          ><DialogActionFooter
            :cancel="{ label: text.cancel, onClick: () => (dialog = null) }"
            :save="{ label: text.save }"
          />
        </form>
      </dialog>
    </div>
  </section>
</template>
