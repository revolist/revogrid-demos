<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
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
import RevoGrid from '@revolist/vue3-datagrid';
import {
  ColumnDialogPlugin,
  ExportExcelPlugin,
  type ColumnDialogConfig,
} from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import {
  divisions,
  initial,
  type Division,
  type Disposition,
  type QualityRow,
  type Supplier,
  type Tier,
} from '../data/supplier-quality-data';
import { createSupplierColumns } from '../supplier-quality-columns';
import {
  qualityMonths,
  projectSupplierQuality,
  supplierQualitySummary,
  type QualitySortKey,
  type SupplierDraft,
} from '../supplier-quality-model';
import {
  supplierQualityPlugins,
  supplierQualityColumnTypes,
  supplierQualityColumnDialog,
  supplierQualityColumnMenu,
  supplierQualityTooltip,
  supplierQualityGroups,
  supplierQualityPeriods,
  supplierQualityDivisions,
  supplierQualityQueues,
} from '../supplier-quality-config';
import SupplierQualityEditForm from './SupplierQualityEditForm.vue';
import SupplierQualityDetails from './SupplierQualityDetails.vue';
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
const root = ref<HTMLElement>();
const titleSuffix = ref<HTMLElement>();
const headerActions = ref<HTMLElement>();
const gridRef = ref<{ $el?: HTMLRevoGridElement } | HTMLRevoGridElement | null>(
  null,
);
const columnsButton = ref<HTMLButtonElement>();
const dialogElement = ref<HTMLDialogElement>();
const suppliers = shallowRef<Supplier[]>(structuredClone(initial));
const groupMode = ref('Suppliers');
const period = ref('Last 12 months');
const divisionFilter = ref('All Divisions');
const exceptions = ref('All suppliers');
const query = ref('');
const expandedDivisions = ref(new Set<Division>(divisions));
const closedTiers = ref(new Set<string>());
const highlight = ref<Disposition>();
const sortKey = ref<QualitySortKey>();
const descending = ref(true);
const isDark = ref(false);
const dialog = ref<'details' | 'edit' | 'delete' | null>(null);
const activeId = ref<number>();
const editDivision = ref<Division>('Electronics');
const editTier = ref<Tier>('Trial');
const toaster = createToaster();
let returnFocus: HTMLElement | null = null;
let stopTheme: (() => void) | undefined;
const currentSupplier = computed(() =>
  suppliers.value.find((item) => item.id === activeId.value),
);
const projection = computed(() =>
  projectSupplierQuality({
    suppliers: suppliers.value,
    period: period.value,
    divisionFilter: divisionFilter.value,
    exceptions: exceptions.value,
    query: query.value.trim().toLowerCase(),
    groupMode: groupMode.value,
    expandedDivisions: expandedDivisions.value,
    closedTiers: closedTiers.value,
    highlight: highlight.value,
    sortKey: sortKey.value,
    descending: descending.value,
  }),
);
const summary = computed(() =>
  supplierQualitySummary(projection.value.current, qualityMonths(period.value)),
);
const columnDialog = computed<ColumnDialogConfig>(() => ({
  ...supplierQualityColumnDialog,
  theme: isDark.value ? 'dark' : 'light',
}));
const { columns, columnTypes: plotTypes } = createSupplierColumns({
  period: () => period.value,
  groupMode: () => groupMode.value,
  expandedDivisions: () => expandedDivisions.value,
  highlight: () => highlight.value,
  toggleHighlight: (key) => {
    highlight.value = highlight.value === key ? undefined : key;
  },
  toggleDivision,
  toggleTier,
  showSupplier: (supplier) => showSupplier(supplier),
  editSupplier: (supplier, division, tier) =>
    editSupplier(supplier, division, tier),
});
const columnTypes = { ...supplierQualityColumnTypes, ...plotTypes };
function grid() {
  const instance = gridRef.value;
  return (instance && '$el' in instance ? instance.$el : instance) as
    HTMLRevoGridElement | undefined;
}
function setSort(key: QualitySortKey) {
  if (sortKey.value === key) descending.value = !descending.value;
  else {
    sortKey.value = key;
    descending.value = true;
  }
}
function toggleDivision(division: Division) {
  const next = new Set(expandedDivisions.value);
  if (groupMode.value === 'Divisions') {
    groupMode.value = 'Tiers';
    next.add(division);
  } else if (next.has(division)) next.delete(division);
  else next.add(division);
  expandedDivisions.value = next;
}
function toggleTier(row: QualityRow) {
  if (!row.tier) return;
  const key = `${row.division}:${row.tier}`;
  const next = new Set(closedTiers.value);
  if (groupMode.value !== 'Suppliers') {
    groupMode.value = 'Suppliers';
    next.delete(key);
  } else if (next.has(key)) next.delete(key);
  else next.add(key);
  closedTiers.value = next;
}
function showSupplier(supplier: Supplier) {
  activeId.value = supplier.id;
  dialog.value = 'details';
}
function editSupplier(
  supplier?: Supplier,
  division: Division = 'Electronics',
  tier: Tier = 'Trial',
) {
  activeId.value = supplier?.id;
  editDivision.value = division;
  editTier.value = tier;
  dialog.value = 'edit';
}
function saveSupplier(draft: SupplierDraft) {
  if (!draft.name.trim()) return;
  const active = currentSupplier.value;
  const updated: Supplier = active
    ? { ...active, ...draft, name: draft.name.trim() }
    : {
        ...draft,
        name: draft.name.trim(),
        id: Math.max(-1, ...suppliers.value.map((item) => item.id)) + 1,
        lots: [],
      };
  suppliers.value = active
    ? suppliers.value.map((item) => (item.id === active.id ? updated : item))
    : [...suppliers.value, updated];
  expandedDivisions.value = new Set([
    ...expandedDivisions.value,
    draft.division,
  ]);
  const next = new Set(closedTiers.value);
  next.delete(`${draft.division}:${draft.tier}`);
  closedTiers.value = next;
  dialog.value = null;
  toaster.show({
    title: active ? 'Supplier updated.' : 'Supplier added.',
    tone: 'success',
  });
}
function deleteSupplier() {
  const supplier = currentSupplier.value;
  if (!supplier) return;
  const index = suppliers.value.findIndex((item) => item.id === supplier.id);
  if (index < 0) return;
  suppliers.value = suppliers.value.filter((item) => item.id !== supplier.id);
  dialog.value = null;
  toaster.show({
    title: `${supplier.name} deleted.`,
    tone: 'success',
    action: {
      label: 'Undo',
      onClick: () => {
        const next = [...suppliers.value];
        next.splice(Math.min(index, next.length), 0, supplier);
        suppliers.value = next;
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
    await plugin?.export({ workbookName: 'supplier-quality' });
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
onMounted(() => {
  if (root.value) applyDemoChartColors(root.value);
  stopTheme = observeCurrentTheme((dark) => {
    isDark.value = dark;
  });
  if (props.headerSlots && titleSuffix.value && headerActions.value)
    emit('headerSlotsReady', {
      titleSuffix: titleSuffix.value,
      actions: headerActions.value,
    });
});
onBeforeUnmount(() => {
  stopTheme?.();
  toaster.dismiss();
  if (dialogElement.value?.open) dialogElement.value.close();
});

const deleteAction = {
  label: 'Delete',
  variant: 'danger' as const,
  onClick: deleteSupplier,
};
</script>

<template>
  <section ref="root" class="demo-shell workbench workbench--supplier-quality">
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row">
          <h1>{{ headerTitle ?? 'Supplier Quality' }}</h1>
          <span
            v-if="headerSlots"
            ref="titleSuffix"
            class="workbench-header-title-suffix"
          ></span>
        </div>
        <p>
          {{ period }} • {{ projection.current.length }} suppliers • bubbles
          sized by lot value
        </p>
      </div>
      <div
        v-if="headerSlots"
        ref="headerActions"
        class="workbench-header-host-actions"
      ></div>
      <button v-rv-control
        class="demo-shell__add rv-btn rv-btn-primary"
        aria-label="Add Supplier"
        @click="editSupplier()"
        v-html="plusIcon"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div class="workbench-toolbar supplier-quality-toolbar">
        <div
          v-for="control in [
            {
              label: 'Division',
              values: supplierQualityDivisions,
              selected: divisionFilter,
            },
            {
              label: 'Quality queue',
              values: supplierQualityQueues,
              selected: exceptions,
            },
            {
              label: 'Rows',
              values: supplierQualityGroups,
              selected: groupMode,
            },
            {
              label: 'Period',
              values: supplierQualityPeriods,
              selected: period,
            },
          ]"
          :key="control.label"
          class="supplier-quality-filter"
        >
          <Dropdown
            class-name="rv-select"
            :source="options(control.values)"
            :config="config(control.label)"
            :value="control.selected"
            @change="
              (value: unknown) => {
                if (typeof value !== 'string') return;
                if (control.label === 'Division') divisionFilter = value;
                else if (control.label === 'Rows') groupMode = value;
                else if (control.label === 'Period') period = value;
                else exceptions = value;
              }
            "
          />
        </div>
        <div class="workbench-toolbar-spacer"></div>
        <SearchActionBar
          :value="query"
          aria-label="Search suppliers"
          placeholder="Search suppliers"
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
      </div>
      <div class="workbench-stats quality-summary">
        <button v-rv-control
          v-for="item in summary"
          :key="item.key"
          :class="`quality-summary__item quality-summary__item--${item.key}`"
          :aria-label="`${item.label} ${item.value}, sort by it`"
          :aria-pressed="sortKey === item.key"
          @click="setSort(item.key)"
        >
          <span>{{ item.label }}</span
          ><strong>{{ item.value }}</strong
          ><small>{{ item.detail }}</small>
        </button>
      </div>
      <Toaster :toaster="toaster" position="top-center" :visible-count="3" />
      <RevoGrid
        ref="gridRef"
        class="workbench-grid cell-border"
        theme="compact"
        :row-size="56"
        :frame-size="2"
        :columns="columns"
        :column-types="columnTypes"
        :source="projection.rows"
        :pinned-bottom-source="[projection.totalRow]"
        :plugins="supplierQualityPlugins"
        :row-class.camel.prop="'qualityRowClass'"
        :cell-merge.camel.prop="projection.merges"
        :tooltip.prop="supplierQualityTooltip"
        :column-dialog.camel.prop="columnDialog"
        :data-grid-context-menu.camel.prop="supplierQualityColumnMenu"
        :additional-data="{ stretch: 1 }"
        style="--revo-grid-header-height: 48px"
        readonly
        hide-attribution
      />
    </div>
    <dialog
      ref="dialogElement"
      class="workbench-dialog job-native-dialog"
      :aria-label="
        dialog === 'edit'
          ? currentSupplier
            ? 'Edit Supplier'
            : 'New Supplier'
          : dialog === 'delete'
            ? 'Delete supplier?'
            : currentSupplier?.name
      "
      @cancel.prevent="dialog = null"
      @close="dialog = null"
    >
      <SupplierQualityDetails
        v-if="dialog === 'details' && currentSupplier"
        :supplier="currentSupplier"
        :period="period"
        @close="dialog = null"
        @edit="editSupplier"
        @remove="dialog = 'delete'"
      />
      <SupplierQualityEditForm
        v-else-if="dialog === 'edit'"
        :supplier="currentSupplier"
        :initial-division="editDivision"
        :initial-tier="editTier"
        @save="saveSupplier"
        @cancel="dialog = null"
      />
      <template v-else-if="dialog === 'delete' && currentSupplier"
        ><h2>Delete supplier?</h2>
        <p>Delete {{ currentSupplier.name }}?</p>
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
