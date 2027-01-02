<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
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
  Toaster,
} from '@revolist/ui/vue';
import { createToaster } from '@revolist/ui/toaster';
import RevoGrid from '@revolist/vue3-datagrid';
import { ColumnDialogPlugin, ExportExcelPlugin } from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { compactMoney } from '../../../shared/workbench-values';
import {
  months,
  regions,
  createStores,
  storeStanding,
  projectStoreRows,
  summarizeStores,
  filterStores,
  type Region,
  type Store,
} from '../sales-model';
import { createSalesColumns } from '../sales-columns';
import { createSalesLegend } from '../sales-legend';
import {
  installSalesHeader,
  salesPlugins,
  salesColumnTypes,
  salesColumnDialog,
  salesColumnMenu,
} from '../sales-config';
import {
  createStore,
  storeDraftValues,
  type StoreDraft,
} from '../sales-editor';
import StoreDetails from './StoreDetails.vue';
import StoreEditForm from './StoreEditForm.vue';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/campaign-rich-options.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
const props = withDefaults(
  defineProps<{ headerSlots?: boolean; headerTitle?: string }>(),
  { headerSlots: false },
);
const emit = defineEmits<{
  headerSlotsReady: [slots: { titleSuffix: HTMLElement; actions: HTMLElement }];
}>();
const root = ref<HTMLElement>(),
  titleSuffix = ref<HTMLElement>(),
  headerActions = ref<HTMLElement>(),
  dialogElement = ref<HTMLDialogElement>(),
  columnsButton = ref<HTMLButtonElement>(),
  legend = ref<HTMLElement>();
const gridRef = ref<{ $el?: HTMLRevoGridElement } | HTMLRevoGridElement | null>(
  null,
);
function grid() {
  const instance = gridRef.value;
  return (instance && '$el' in instance ? instance.$el : instance) as
    HTMLRevoGridElement | undefined;
}
const rows = shallowRef<Store[]>(createStores()),
  month = ref(10),
  query = ref(''),
  status = ref('Behind'),
  sort = ref('Region order'),
  folded = new Set<Region>();
const regionValue = ref('Jump to region');
const version = ref(0),
  compact = ref(false),
  dark = ref(false),
  dialog = ref<'details' | 'edit' | 'delete' | null>(null),
  activeId = ref<string>(),
  fromView = ref(false);
const toaster = createToaster();
let stopTheme: (() => void) | undefined,
  stopHeader: (() => void) | undefined,
  viewport: MediaQueryList | undefined,
  returnFocus: HTMLElement | null = null;
const current = computed(() =>
  rows.value.find((row) => row.id === activeId.value),
);
const filtered = computed(() =>
  filterStores(rows.value, query.value, month.value, status.value),
);
const matching = computed(() => filtered.value.matching);
const list = computed(() => filtered.value.list);
const summary = computed(() => summarizeStores(list.value, month.value));
const projection = computed(() => {
  void version.value;
  return projectStoreRows(list.value, month.value, sort.value, folded);
});
const peers = computed(() => {
  const result = [...list.value];
  if (current.value && !result.includes(current.value))
    result.push(current.value);
  return result;
});
const peerIndex = computed(() =>
  peers.value.findIndex((row) => row.id === activeId.value),
);
const monthOptions = months.map((label, index) => ({
  value: `${label} ${index < 2 ? 2025 : 2026}`,
  label: `${label} ${index < 2 ? 2025 : 2026}`,
}));
const sortOptions = [
  'Region order',
  'Store name',
  'Monthly sales',
  'Monthly attainment',
].map((value) => ({ value, label: value }));
const statusOptions = computed(() =>
  ['Behind', 'Close', 'On target', 'No comparison'].map((value) => ({
    value,
    label: `${value === 'On target' ? 'On Target' : value}  ${matching.value.filter((row) => storeStanding(row, month.value) === value).length}`,
    buttonAttributes: { 'data-status': value },
  })),
);
const statusConfig = dropdownConfig('Sort stores');
const regionConfig = dropdownConfig('Jump to region');
const monthConfig = dropdownConfig('Reporting month');
const subtitle = computed(
  () =>
    `${months[month.value]} ${month.value < 2 ? 2025 : 2026} closed • ${list.value.length} co-op stores${compact.value ? '' : ` • ${summary.value.regionCount} regions`}`,
);
const shortfall = computed(() =>
  summary.value.largestShortfall
    ? `Largest gap: ${summary.value.largestShortfall.label} (−${compactMoney(summary.value.largestShortfall.gap)})`
    : 'No sales shortfall in view',
);
function refresh() {
  version.value++;
  rows.value = [...rows.value];
}
function toggleAll() {
  if (folded.size === regions.length) folded.clear();
  else regions.forEach((region) => folded.add(region));
  refresh();
}
function showStore(store: Store) {
  activeId.value = store.id;
  dialog.value = 'details';
}
function editStore(store?: Store, opened = false) {
  activeId.value = store?.id;
  fromView.value = opened;
  dialog.value = 'edit';
}
const { columns, compactColumns } = createSalesColumns({
  getMonth: () => month.value,
  folded,
  toggleAll,
  refresh,
  showStore,
  edit: (row) => editStore(row),
});
function toggleSelectedStatus(event: MouseEvent) {
  const button = (event.target as Element).closest<HTMLButtonElement>(
    'button[data-status]',
  );
  if (button?.dataset.status === status.value) {
    event.stopPropagation();
    status.value = 'All stores';
  }
}
function setStatus(value: string | number) {
  if (typeof value === 'string')
    status.value = status.value === value ? 'All stores' : value;
}
function navigate(value: unknown) {
  if (typeof value !== 'string' || !regions.includes(value as Region)) return;
  regionValue.value = value;
  folded.delete(value as Region);
  refresh();
  void nextTick().then(() => {
    const instance = grid();
    if (!instance) return;
    const index = projection.value.data.findIndex(
      (row) => row.regionLabel === value,
    );
    if (index >= 0) {
      instance.addEventListener(
        'aftersourceset',
        () =>
          requestAnimationFrame(() => {
            void instance.scrollToRow(index);
          }),
        { once: true },
      );
      void instance.scrollToRow(index);
    }
  });
}
function report(title: string, undo: () => void) {
  toaster.show({
    title,
    tone: 'success',
    action: {
      label: 'Undo',
      onClick: () => {
        undo();
        refresh();
      },
    },
  });
}
function save(draft: StoreDraft) {
  const store = current.value;
  if (store) {
    const previous = structuredClone(store);
    Object.assign(store, storeDraftValues(draft, store));
    folded.delete(store.region);
    refresh();
    report('Store saved.', () => Object.assign(store, previous));
    dialog.value = fromView.value ? 'details' : null;
  } else {
    const created = createStore(draft, rows.value);
    rows.value = [...rows.value, created];
    folded.delete(created.region);
    activeId.value = created.id;
    dialog.value = 'details';
    report('Store created.', () => {
      rows.value = rows.value.filter((row) => row !== created);
    });
  }
}
function remove() {
  const store = current.value;
  if (!store) return;
  const index = rows.value.indexOf(store);
  rows.value = rows.value.filter((row) => row !== store);
  dialog.value = null;
  report(`${store.label} deleted.`, () => {
    const next = [...rows.value];
    next.splice(Math.min(index, next.length), 0, store);
    rows.value = next;
  });
}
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
  await plugin?.export({ workbookName: 'sales-to-target' });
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
const resize = () => {
  compact.value = viewport?.matches ?? false;
};
onMounted(async () => {
  if (root.value) applyDemoChartColors(root.value);
  if (legend.value) legend.value.append(createSalesLegend(document));
  viewport = window.matchMedia('(max-width: 650px)');
  resize();
  viewport.addEventListener('change', resize);
  stopTheme = observeCurrentTheme((value) => (dark.value = value));
  await nextTick();
  const instance = grid();
  if (instance) {
    stopHeader = installSalesHeader(instance, () => month.value);
  }
  if (props.headerSlots && titleSuffix.value && headerActions.value)
    emit('headerSlotsReady', {
      titleSuffix: titleSuffix.value,
      actions: headerActions.value,
    });
});
onBeforeUnmount(() => {
  stopHeader?.();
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
  <section ref="root" class="demo-shell workbench workbench--sales-to-target">
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row">
          <h1>{{ headerTitle ?? 'Store Sales vs. Targets' }}</h1>
          <span
            v-if="headerSlots"
            ref="titleSuffix"
            class="workbench-header-title-suffix"
          ></span>
        </div>
        <p>{{ subtitle }}</p>
      </div>
      <div
        v-if="headerSlots"
        ref="headerActions"
        class="workbench-header-host-actions"
      ></div>
      <Dropdown
        class-name="rv-select"
        :source="monthOptions"
        :value="monthOptions[month].value"
        :config="monthConfig"
        @change="
          (v: unknown) => {
            if (typeof v === 'string')
              month = monthOptions.findIndex((item) => item.value === v);
          }
        "
      /><button v-rv-control
        class="demo-shell__add rv-btn rv-btn-primary primary"
        aria-label="Add Store"
        data-icon="plus"
        @click="editStore()"
        v-html="plusIcon"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div class="workbench-toolbar">
        <div class="sales-status-tools" @click.capture="toggleSelectedStatus">
          <SegmentedSwitch
            :value="status"
            :options="statusOptions"
            role="group"
            v-bind="{ ariaLabel: 'Store attainment' }"
            @change="setStatus"
          /><span>{{ shortfall }}</span>
          <div class="sales-legend">
            <span>% to target</span><span>Behind</span>
            <span ref="legend"></span>
            <span>Ahead</span>
          </div>
        </div>
        <Dropdown
          class-name="rv-select"
          :source="sortOptions"
          :value="sort"
          :config="statusConfig"
          @change="
            (v: unknown) => {
              if (typeof v === 'string') sort = v;
            }
          "
        /><button v-rv-control class="rv-btn" @click="toggleAll">
          {{
            folded.size === regions.length
              ? 'Expand regions'
              : 'Collapse regions'
          }}</button
        ><Dropdown
          class-name="rv-select"
          :source="summary.navigation"
          :value="regionValue"
          :config="regionConfig"
          @change="navigate"
        />
        <div class="workbench-toolbar-spacer"></div>
        <SearchActionBar
          :value="query"
          aria-label="Search stores"
          placeholder="Search stores"
          type="search"
          @value-change="(value: string) => (query = value)"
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
      </div>
      <Teleport :to="dialog && dialogElement ? dialogElement : 'body'"
        ><div class="workbench-toast-host">
          <Toaster
            :toaster="toaster"
            position="top-center"
            :visible-count="3"
          /></div
      ></Teleport>
      <RevoGrid
        ref="gridRef"
        class="workbench-grid cell-border"
        theme="compact"
        :row-size="36"
        :frame-size="2"
        :columns="compact ? compactColumns : columns"
        :column-types="salesColumnTypes"
        :source="projection.data"
        :pinned-bottom-source="list.length ? [projection.grand] : []"
        :plugins="salesPlugins"
        :cell-merge.camel.prop="compact ? [] : projection.ranges"
        :column-dialog.camel.prop="{
          ...salesColumnDialog,
          theme: dark ? 'dark' : 'light',
        }"
        :data-grid-context-menu.camel.prop="salesColumnMenu"
        style="--revo-grid-header-height: 40px"
        readonly
        hide-attribution
      />
    </div>
    <dialog
      ref="dialogElement"
      class="workbench-dialog job-native-dialog"
      :aria-label="
        dialog === 'details'
          ? current?.label
          : dialog === 'edit'
            ? current
              ? 'Edit Store'
              : 'New Store'
            : 'Delete record?'
      "
      @cancel.prevent="dialog = null"
      @close="!dialogElement?.open && (dialog = null)"
    >
      <button v-rv-control
        v-if="dialog === 'details' || dialog === 'edit'"
        class="scale-drawer-close"
        type="button"
        aria-label="Close"
        @click="dialog = null"
      >
        ×</button
      ><StoreDetails
        v-if="dialog === 'details' && current"
        :key="current.id"
        :store="current"
        :month="month"
        :index="peerIndex"
        :count="peers.length"
        @previous="showStore(peers[peerIndex - 1])"
        @next="showStore(peers[peerIndex + 1])"
        @edit="editStore(current, true)"
        @remove="dialog = 'delete'"
      /><StoreEditForm
        v-else-if="dialog === 'edit'"
        :key="activeId ?? 'new'"
        :store="current"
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
