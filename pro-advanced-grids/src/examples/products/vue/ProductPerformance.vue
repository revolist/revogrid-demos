<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { stringOptions as options } from '../../../../../composables/demo-dropdown';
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
  SegmentedSwitch,
  Toaster,
} from '@revolist/ui/vue';
import { createToaster } from '@revolist/ui/toaster';
import { TooltipController } from '@revolist/ui/core/popover-controller';
import RevoGrid from '@revolist/vue3-datagrid';
import {
  AdvanceFilterPlugin,
  ColumnDialogPlugin,
  GridPopoverPlugin,
  KeyedRowSelectionPlugin,
  compileFilterAst,
  type FilterAst,
  type FilterAstEditorHandle,
} from '@revolist/revogrid-pro';
import type { ColumnRegular } from '@revolist/revogrid';
import { badgeClassName } from '@revolist/ui/native';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import saveIcon from '@fortawesome/fontawesome-free/svgs/solid/floppy-disk.svg?raw';
import deleteIcon from '@fortawesome/fontawesome-free/svgs/solid/trash.svg?raw';
import exportIcon from '@fortawesome/fontawesome-free/svgs/solid/download.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import {
  createProducts,
  projectProductCandidates,
  projectProductView,
  type Product,
} from '../product-model';
import { createProductColumns } from '../product-columns';
import {
  createProductCalendarType,
  productCalendarDates,
  refreshProductPreviewCells,
  type ProductPreview,
} from '../product-calendar';
import {
  createProductFilter,
  productPlugins,
  productSelection,
  productSelectionColumn,
  productColumnTypes,
  productColumnMenu,
  productColumnDialog,
  productStatusLine,
} from '../product-config';
import {
  createProduct,
  updateProduct,
  type ProductDraft,
} from '../product-editor';
import {
  loadDecisionViews,
  saveDecisionViews,
  type DecisionView,
} from '../product-decision-views';
import { formatProductDecision } from '../product-detail';
import { defaultProductTargets } from '../product-targets';
import { productWeekDetails } from '../product-week';
import { exportProductSelection, needsStockReview } from '../product-selection';
import { productPage } from '../product-paging';
import type { ProductGuardrails } from '../product-guardrails';
import ProductEditForm from './ProductEditForm.vue';
import ProductTargets from './ProductTargets.vue';
import ProductDetails from './ProductDetails.vue';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '@revolist/ui/styles/calendar.scss';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/campaign-rich-options.scss';
import '../../../styles/workbench.scss';
import '../../job-schedule/styles/job-schedule-framework.scss';
const saveIconHidden = saveIcon.replace('<svg', '<svg aria-hidden="true"');
const deleteIconHidden = deleteIcon.replace('<svg', '<svg aria-hidden="true"');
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
  filterButton = ref<HTMLButtonElement>(),
  targetsButton = ref<HTMLButtonElement>(),
  columnsButton = ref<HTMLButtonElement>();
const gridRef = ref<{ $el?: HTMLRevoGridElement } | HTMLRevoGridElement | null>(
  null,
);
const grid = () => {
  const instance = gridRef.value;
  return (instance && '$el' in instance ? instance.$el : instance) as
    HTMLRevoGridElement | undefined;
};
const rows = reactive<Product[]>(createProducts()),
  weeks = ref(13),
  targets = ref<ProductGuardrails>({ ...defaultProductTargets }),
  query = ref(''),
  guardrail = ref<number>(),
  page = ref(0),
  pageSize = ref(10),
  selectedIds = ref<string[]>([]),
  activeFilter = shallowRef<FilterAst>(),
  filterPlugin = shallowRef<AdvanceFilterPlugin>();
const savedViews = ref<DecisionView[]>(loadDecisionViews()),
  view = ref('Current view'),
  viewName = ref(''),
  dialog = ref<'details' | 'edit' | 'delete' | 'week' | 'save-view' | null>(
    null,
  ),
  activeId = ref<string>(),
  fromView = ref(false),
  weekDetails = ref<{
    label: string;
    product: string;
    items: [string, string][];
  }>(),
  dark = ref(false);
const gridReady = ref(false);
const toaster = createToaster(),
  popoverHost = ref<HTMLElement>(),
  popoverKind = ref<'targets'>();
const targetsTooltip = new TooltipController();
let popover: GridPopoverPlugin | undefined,
  filterEditor: FilterAstEditorHandle | undefined,
  filterVersion = 0,
  preview: ProductPreview | undefined,
  stopTheme: (() => void) | undefined,
  returnFocus: HTMLElement | null = null;
const current = computed(() => rows.find((row) => row.id === activeId.value)),
  selected = computed(() =>
    rows.filter((row) => selectedIds.value.includes(row.id)),
  );
function showProduct(product: Product) {
  activeId.value = product.id;
  dialog.value = 'details';
}
function editProduct(product?: Product, opened = false) {
  activeId.value = product?.id;
  fromView.value = opened;
  dialog.value = 'edit';
}
function previewWeek(row: Record<string, any>) {
  return preview && preview.sku === row.sku
    ? (row.product as Product).weeks[
        (row.product as Product).weeks.length - 26 + preview.index
      ]
    : undefined;
}
const columns = createProductColumns({
  rows,
  getWindow: () => weeks.value,
  previewWeek,
  showProduct,
  editProduct,
});
const allColumns = [productSelectionColumn, ...columns];
const calendar = createProductCalendarType({
  getPreview: () => preview,
  setPreview: (value) => {
    preview = value;
  },
  getWindow: () => weeks.value,
  getWeeklySalesTarget: () => targets.value.weeklySalesTarget,
  refreshCells: (row) => {
    const instance = grid();
    if (instance) void refreshProductPreviewCells(instance, row);
  },
  openWeek: (product, week, label) => {
    weekDetails.value = {
      label,
      product: product.label,
      items: productWeekDetails(product, week, weeks.value),
    };
    dialog.value = 'week';
  },
});
const columnTypes = { ...productColumnTypes, promotionCalendar: calendar };
const candidates = computed(() =>
  projectProductCandidates({
    rows,
    query: query.value,
    weeks: weeks.value,
    weeklySalesTarget: targets.value.weeklySalesTarget,
    minimumMargin: targets.value.marginFloor,
    maxDiscount: targets.value.discountCeiling,
  }),
);
const filterConfig = createProductFilter(rows, () => candidates.value);
const projection = computed(() => {
  const compiled =
    activeFilter.value && filterPlugin.value
      ? compileFilterAst(activeFilter.value, {
          columns: columns as ColumnRegular[],
          operators: filterPlugin.value.filterFunctionsIndexedByType,
        })
      : undefined;
  return projectProductView(
    candidates.value,
    guardrail.value,
    compiled ? (row) => compiled.matches(row) : undefined,
  );
});
const gridRows = computed(() =>
  projection.value.displayed.map((row) => {
    const product = structuredClone(toRaw(row.product));
    return {
      ...row,
      ...product,
      product,
      trend: [...row.trend],
      priorTrend: [...row.priorTrend],
      promo: [...row.promo],
    };
  }),
);
const pagination = computed(() => ({
  itemsPerPage: pageSize.value,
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
    data: productPage(gridRows.value, skip, take, order),
    count: gridRows.value.length,
  }),
}));
const pageInfo = computed(
  () =>
    `${gridRows.value.length ? page.value * pageSize.value + 1 : 0} - ${Math.min((page.value + 1) * pageSize.value, gridRows.value.length)} of ${gridRows.value.length} products`,
);
const quickFilters = [
  { label: 'Sales below target', short: 'Low sales' },
  { label: 'Margin below floor', short: 'Low margin' },
  { label: 'Discount above cap', short: 'High discount' },
  { label: 'Cover < 4 wk', short: 'Low cover' },
];
const countClass =
  badgeClassName({ variant: 'neutral', shape: 'rounded' }) +
  ' demo-inline-badge';
const periodOptions = [4, 13, 26].map((value) => ({
  value,
  label: `${value}W`,
  ariaLabel: `${value}W, last ${value} weeks`,
}));
const statusConfig = { showDelayMs: 200, animation: true };
const filterViews = computed(() =>
  options(['Current view', ...savedViews.value.map((item) => item.name)]),
);
const selectionActions = computed(() => [
  {
    id: 'promos',
    label: 'Stop promos',
    disabled: !selected.value.some((row) => row.decision !== 'stopPromos'),
  },
  {
    id: 'stock',
    label: 'Review low stock',
    disabled: !selected.value.some(needsStockReview),
  },
  { id: 'export', label: 'Export', icon: exportIcon },
  {
    id: 'delete',
    label: 'Delete',
    icon: deleteIcon,
    variant: 'danger' as const,
  },
  { id: 'clear', label: 'Clear' },
]);
async function clearSelection() {
  const plugin = (await grid()?.getPlugins())?.find(
    (item) => item instanceof KeyedRowSelectionPlugin,
  );
  await plugin?.clear();
  selectedIds.value = [];
}
function resetView() {
  view.value = 'Current view';
}
function changePeriod(value: string | number) {
  if (typeof value === 'number') {
    weeks.value = value;
    resetView();
    page.value = 0;
  }
}
function setView(value: unknown) {
  if (typeof value !== 'string') return;
  view.value = value;
  const saved = savedViews.value.find((item) => item.name === value);
  if (!saved) return;
  weeks.value = saved.weeks;
  guardrail.value = saved.guardrail ?? undefined;
  targets.value = {
    weeklySalesTarget: saved.weeklySalesTarget,
    marginFloor: saved.minimumMargin,
    discountCeiling: saved.maxDiscount,
  };
  page.value = 0;
  void clearSelection();
}
function saveView() {
  const name = viewName.value.trim();
  if (!name || name === 'Current view') return;
  const saved: DecisionView = {
    name,
    weeks: weeks.value,
    guardrail: guardrail.value ?? null,
    weeklySalesTarget: targets.value.weeklySalesTarget,
    minimumMargin: targets.value.marginFloor,
    maxDiscount: targets.value.discountCeiling,
  };
  savedViews.value = [
    ...savedViews.value.filter((item) => item.name !== name),
    saved,
  ];
  saveDecisionViews(savedViews.value);
  view.value = name;
  dialog.value = null;
}
function deleteView() {
  savedViews.value = savedViews.value.filter(
    (item) => item.name !== view.value,
  );
  saveDecisionViews(savedViews.value);
  resetView();
}
function report(title: string, undo: () => void) {
  toaster.show({
    title,
    tone: 'success',
    action: { label: 'Undo', onClick: undo },
  });
}
function save(draft: ProductDraft) {
  const product = current.value;
  if (product) {
    const updated = structuredClone(toRaw(product));
    const previous = updateProduct(updated, draft);
    Object.assign(product, updated);
    report('Product saved.', () => Object.assign(product, previous));
    dialog.value = fromView.value ? 'details' : null;
  } else {
    const created = createProduct(draft, rows);
    rows.push(created);
    page.value = 0;
    activeId.value = created.id;
    dialog.value = 'details';
    report('Product added.', () => {
      const index = rows.indexOf(created);
      if (index >= 0) rows.splice(index, 1);
    });
  }
}
function remove() {
  const index = rows.findIndex((row) => row.id === activeId.value);
  if (index < 0) return;
  const [row] = rows.splice(index, 1);
  dialog.value = null;
  report(`${row.label} deleted.`, () =>
    rows.splice(Math.min(index, rows.length), 0, row),
  );
}
function decide(value: string | null, cap: number | null) {
  const product = current.value;
  if (!product) return;
  const previous = {
    decision: product.decision,
    cap: product.cap,
    activity: structuredClone(toRaw(product).activity),
  };
  product.decision = value;
  product.cap = cap;
  product.activity.unshift({
    text: value
      ? `Decision set to ${formatProductDecision(product)}`
      : 'Decision cleared',
    by: 'You',
    when: 'Today',
  });
  report('Decision updated.', () => Object.assign(product, previous));
}
function selectionAction(action: string) {
  const selectedRows = selected.value;
  if (action === 'clear') {
    void clearSelection();
    return;
  }
  if (action === 'export') {
    exportProductSelection(selectedRows);
    return;
  }
  if (action === 'promos' || action === 'stock') {
    const decision = action === 'stock' ? 'replenish' : 'stopPromos',
      label = action === 'stock' ? 'Review Replenishment' : 'Stop Promos';
    const changed = selectedRows
      .filter((row) =>
        action === 'stock' ? needsStockReview(row) : row.decision !== decision,
      )
      .map((row) => ({
        row,
        decision: row.decision,
        cap: row.cap,
        activity: structuredClone(toRaw(row).activity),
      }));
    changed.forEach(({ row }) => {
      row.decision = decision;
      row.cap = null;
      row.activity.unshift({
        text: `Decision set to ${label}`,
        by: 'You',
        when: 'Today',
      });
    });
    void clearSelection();
    report(
      `${changed.length} ${changed.length === 1 ? 'product' : 'products'} updated.`,
      () =>
        changed.forEach(({ row, decision, cap, activity }) =>
          Object.assign(row, { decision, cap, activity }),
        ),
    );
  }
  if (action === 'delete') {
    const removed = rows
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => selectedIds.value.includes(row.id));
    for (let i = rows.length - 1; i >= 0; i--)
      if (selectedIds.value.includes(rows[i].id)) rows.splice(i, 1);
    void clearSelection();
    report(
      `${removed.length} ${removed.length === 1 ? 'product' : 'products'} deleted.`,
      () =>
        removed.forEach(({ row, index }) =>
          rows.splice(Math.min(index, rows.length), 0, row),
        ),
    );
  }
}
async function openFilters() {
  if (popover?.isOpen) {
    popover.close();
    return;
  }
  const plugins = await grid()?.getPlugins();
  filterPlugin.value = plugins?.find(
    (plugin) => plugin instanceof AdvanceFilterPlugin,
  );
  popover = plugins?.find((plugin) => plugin instanceof GridPopoverPlugin);
  if (!filterPlugin.value || !popover || !filterButton.value) return;
  const host = document.createElement('div');
  if (
    !popover.open(filterButton.value, {
      label: 'Product filters',
      content: host,
      className: 'product-ast-filter',
      align: 'start',
      cleanup: () => {
        filterEditor?.destroy();
        filterEditor = undefined;
      },
    })
  )
    return;
  filterEditor = filterPlugin.value.mountFilterAstEditor(host, {
    currentProp: 'status',
    onCancel: () => popover?.close(),
  });
}
async function openTargets() {
  if (popover?.isOpen) {
    popover.close();
    return;
  }
  popover = (await grid()?.getPlugins())?.find(
    (plugin) => plugin instanceof GridPopoverPlugin,
  );
  if (!popover || !targetsButton.value) return;
  const host = document.createElement('div');
  popoverHost.value = host;
  popoverKind.value = 'targets';
  popover.open(targetsButton.value, {
    label: 'Performance targets',
    content: host,
    className: 'product-targets-popover',
    align: 'start',
    cleanup: () => {
      if (popoverHost.value === host) {
        popoverHost.value = undefined;
        popoverKind.value = undefined;
      }
    },
  });
}
function applyTargets(value: ProductGuardrails) {
  targets.value = value;
  resetView();
  popover?.close(true);
}
function filterChanged(
  event: CustomEvent<{ filterAst?: FilterAst; origin?: string }>,
) {
  activeFilter.value = event.detail.filterAst;
  if (event.detail.origin === 'ui') queueMicrotask(() => popover?.close());
  page.value = 0;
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
async function showColumns() {
  const plugin = (await grid()?.getPlugins())?.find(
    (item) => item instanceof ColumnDialogPlugin,
  );
  if (columnsButton.value) plugin?.toggle(columnsButton.value);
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
const gridStyle = computed(() => {
  const months = new Set(
    productCalendarDates.slots
      .slice(-weeks.value)
      .map((slot) => slot.date.slice(0, 7)),
  );
  return Object.fromEntries([
    ['--revo-grid-header-height', '32px'],
    ...productCalendarDates.labelDates.map((date) => {
      const month = date.slice(0, 7);
      return [
        `--rv-time-range-month-${month}`,
        months.has(month)
          ? 'var(--rv-ui-text, var(--demo-palette-hex-171717))'
          : 'var(--rv-ui-text-muted, var(--demo-palette-hex-737373))',
      ];
    }),
  ]);
});
onMounted(async () => {
  if (root.value) applyDemoChartColors(root.value);
  gridReady.value = true;
  await nextTick();
  if (targetsButton.value)
    targetsTooltip.bind(targetsButton.value, 'Performance targets', {
      delay: 200,
    });
  const instance = grid();
  if (instance) {
    await customElements.whenDefined('revo-grid');
    await instance.componentOnReady();
    instance.pagination = { ...pagination.value };
  }
  stopTheme = observeCurrentTheme((value) => (dark.value = value));
  if (props.headerSlots && titleSuffix.value && headerActions.value)
    emit('headerSlotsReady', {
      titleSuffix: titleSuffix.value,
      actions: headerActions.value,
    });
});
onBeforeUnmount(() => {
  filterVersion++;
  targetsTooltip.destroy();
  popover?.close();
  filterEditor?.destroy();
  stopTheme?.();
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
  <section ref="root" class="demo-shell workbench workbench--product-kpis">
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row">
          <h1>{{ headerTitle ?? 'Sales Performance' }}</h1>
          <span
            v-if="headerSlots"
            ref="titleSuffix"
            class="workbench-header-title-suffix"
          ></span>
        </div>
        <p>
          {{ weeks }} weeks to Oct 11 ·
          {{ projection.measured.length }} products with sales
        </p>
      </div>
      <div
        v-if="headerSlots"
        ref="headerActions"
        class="workbench-header-host-actions"
      ></div>
      <SegmentedSwitch
        :value="weeks"
        :options="periodOptions"
        role="group"
        v-bind="{ ariaLabel: 'Reporting period' }"
        @change="changePeriod"
      /><button v-rv-control
        class="demo-shell__add rv-btn rv-btn-primary primary"
        aria-label="Add Product"
        data-icon="plus"
        @click="editProduct()"
        v-html="plusIcon"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div v-show="!selected.length" class="workbench-toolbar">
        <Dropdown
          class-name="rv-select"
          :source="filterViews"
          :value="view"
          :config="dropdownConfig('Decision view')"
          @change="setView"
        />
        <SearchActionBar
          :value="query"
          aria-label="Search products"
          placeholder="Search products"
          type="search"
          @value-change="
            (value: string) => {
              query = value;
              page = 0;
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
              Filter</button
            ><button v-rv-control
              ref="targetsButton"
              class="rv-btn workbench-icon"
              aria-label="Performance targets"
              data-icon="sliders"
              @click="openTargets"
            >
              Performance targets</button
            ><button v-rv-control
              ref="columnsButton"
              class="rv-btn workbench-icon"
              aria-label="Columns"
              data-icon="columns"
              @click="showColumns"
            >
              Columns</button
            ><button v-rv-control
              class="rv-btn workbench-icon product-view-icon"
              aria-label="Save view"
              @click="
                viewName = '';
                dialog = 'save-view';
              "
              v-html="saveIconHidden"
            ></button
            ><button v-rv-control
              class="rv-btn rv-btn-danger workbench-icon product-view-icon"
              aria-label="Delete view"
              :disabled="view === 'Current view'"
              @click="deleteView"
              v-html="deleteIconHidden"
            ></button
            ><button v-rv-control
              v-for="(item, index) in quickFilters"
              :key="item.label"
              class="rv-btn workbench-quick-filter"
              :aria-label="`${item.label}: ${projection.guardrailCounts[index].failures} of ${projection.guardrailCounts[index].eligible} products ${index === 3 ? 'with estimated cover' : 'with sales'}`"
              :aria-pressed="guardrail === index"
              @click="
                guardrail = guardrail === index ? undefined : index;
                resetView();
                page = 0;
                void clearSelection();
              "
            >
              {{ item.short
              }}<strong :class="countClass">{{
                projection.guardrailCounts[index].failures
              }}</strong>
            </button>
          </template>
        </SearchActionBar>
      </div>
      <div v-if="selected.length" class="campaign-bulk-host">
        <ActionBar
          label="Selected products"
          :count="selected.length"
          :selection-label="`${selected.length} ${selected.length === 1 ? 'product' : 'products'} selected`"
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
      <RevoGrid
        v-if="gridReady"
        ref="gridRef"
        class="workbench-grid cell-border product-column-lines"
        theme="compact"
        :row-size="51"
        :frame-size="2"
        :columns="allColumns"
        :column-types="columnTypes"
        :plugins="productPlugins"
        :pagination.prop="pagination"
        :filter.prop="filterConfig"
        :keyed-row-selection.camel.prop="productSelection"
        :grid-status-line.camel.prop="productStatusLine"
        :column-dialog.camel.prop="{
          ...productColumnDialog,
          theme: dark ? 'dark' : 'light',
        }"
        :data-grid-context-menu.camel.prop="productColumnMenu"
        :tooltip.prop="statusConfig"
        :additional-data="{ stretch: 1 }"
        :resize="true"
        :style="gridStyle"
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
      <div class="product-page-info">{{ pageInfo }}</div>
      <div class="workbench-field product-page-size">
        <span>Rows per page</span
        ><Dropdown
          class-name="rv-select"
          :source="options(['10', '25', '50'])"
          :value="String(pageSize)"
          :config="dropdownConfig('Rows per page')"
          @change="
            (value: unknown) => {
              pageSize = Number(value);
              page = 0;
            }
          "
        />
      </div>
    </div>
    <Teleport v-if="popoverHost && popoverKind === 'targets'" :to="popoverHost"
      ><ProductTargets
        :rows="rows"
        :weeks="weeks"
        :targets="targets"
        :portal-target="popoverHost"
        @apply="applyTargets"
        @cancel="popover?.close(true)"
    /></Teleport>
    <dialog
      ref="dialogElement"
      class="workbench-dialog job-native-dialog"
      :aria-label="
        dialog === 'details'
          ? current?.label
          : dialog === 'edit'
            ? current
              ? 'Edit Product'
              : 'New Product'
            : dialog === 'week'
              ? weekDetails?.label
              : dialog === 'save-view'
                ? 'Save decision view'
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
      ><ProductDetails
        v-if="dialog === 'details' && current"
        :product="current"
        :weeks="weeks"
        :targets="targets"
        @edit="editProduct(current, true)"
        @remove="dialog = 'delete'"
        @decision="decide"
      /><ProductEditForm
        v-else-if="dialog === 'edit'"
        :product="current"
        :rows="rows"
        :from-view="fromView"
        @save="save"
        @cancel="dialog = null"
        @back="dialog = 'details'"
      /><template v-else-if="dialog === 'week' && weekDetails"
        ><h2>{{ weekDetails.label }}</h2>
        <p class="product-week-name">{{ weekDetails.product }}</p>
        <dl class="product-week-details">
          <template v-for="[label, value] in weekDetails.items" :key="label"
            ><dt>{{ label }}</dt>
            <dd>{{ value }}</dd></template
          >
        </dl>
        <DialogActionFooter
          class-name="workbench-actions"
          :cancel="{
            label: 'Close',
            onClick: () => {
              dialog = null;
            },
          }"
          :save="false"
      /></template>
      <form v-else-if="dialog === 'save-view'" @submit.prevent="saveView">
        <h2>Save decision view</h2>
        <p>
          Saves the reporting period, selected guardrail and performance
          targets. Search and advanced filters remain separate.
        </p>
        <label class="workbench-field"
          ><span>View name</span
          ><input v-rv-control
            v-model="viewName"
            aria-label="View name"
            class="rv-control"
            required /></label
        ><DialogActionFooter
          class-name="workbench-actions"
          :cancel="{
            label: 'Cancel',
            onClick: () => {
              dialog = null;
            },
          }"
          :save="{ label: 'Save' }"
        />
      </form>
      <template v-else-if="dialog === 'delete' && current"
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
