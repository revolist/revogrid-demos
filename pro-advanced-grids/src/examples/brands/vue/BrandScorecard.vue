<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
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
import {
  DialogActionFooter,
  Dropdown,
  SearchActionBar,
  SegmentedSwitch,
  Toaster,
} from '@revolist/ui/vue';
import { badgeClassName } from '@revolist/ui/native';
import { createToaster } from '@revolist/ui/toaster';
import RevoGrid from '@revolist/vue3-datagrid';
import { ColumnDialogPlugin, ExportExcelPlugin } from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import sortIcon from '@fortawesome/fontawesome-free/svgs/solid/arrow-down-wide-short.svg?raw';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { total } from '../../../shared/workbench-values';
import {
  decisions,
  metrics,
  createBrands,
  projectBrands,
  type Brand,
} from '../brand-model';
import { projectBrandGrid } from '../brand-projection';
import { createBrandColumns } from '../brand-columns';
import {
  brandPlugins,
  brandColumnTypes,
  brandColumnDialog,
  brandColumnMenu,
  brandTooltip,
  brandRowDefinitions,
} from '../brand-config';
import {
  brandDraftValues,
  createBrand,
  type BrandDraft,
} from '../brand-editor';
import BrandEditForm from './BrandEditForm.vue';
import BrandDetails from './BrandDetails.vue';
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
  searchHost = ref<HTMLElement>();
const gridRef = ref<{ $el?: HTMLRevoGridElement } | HTMLRevoGridElement | null>(
  null,
);
function grid() {
  const instance = gridRef.value;
  return (instance && '$el' in instance ? instance.$el : instance) as
    HTMLRevoGridElement | undefined;
}
const brands = shallowRef<Brand[]>(createBrands()),
  query = ref(''),
  decision = ref('All decisions'),
  reviewOnly = ref(false),
  reverse = ref(false),
  metric = ref('Net Sales'),
  view = ref('Months'),
  compact = ref(false),
  dark = ref(false),
  revision = ref(0),
  dialog = ref<'details' | 'edit' | 'delete' | null>(null),
  activeId = ref<string>(),
  fromView = ref(false);
const collapsed = new Set<string>(),
  toaster = createToaster(),
  sortSvg = sortIcon.replace('<svg', '<svg aria-hidden="true"');
let viewport: MediaQueryList | undefined,
  stopTheme: (() => void) | undefined,
  returnFocus: HTMLElement | null = null;
const selected = computed(
  () => metrics.find((item) => item.label === metric.value) ?? metrics[0],
);
const filtered = computed(() =>
  projectBrands(
    brands.value,
    query.value,
    decision.value,
    reviewOnly.value,
    reverse.value,
    selected.value,
  ),
);
const projection = computed(() => {
  void revision.value;
  return projectBrandGrid(
    filtered.value.visible,
    filtered.value.active,
    selected.value,
    reverse.value,
    collapsed,
    compact.value,
  );
});
const current = computed(() =>
  brands.value.find((brand) => brand.id === activeId.value),
);
const peers = computed(() => {
  const filteredPeers = projectBrands(
    brands.value,
    query.value,
    decision.value,
    reviewOnly.value,
    reverse.value,
    selected.value,
  ).visible;
  if (current.value && !filteredPeers.includes(current.value))
    filteredPeers.push(current.value);
  return filteredPeers;
});
const peerIndex = computed(() =>
  peers.value.findIndex((brand) => brand.id === activeId.value),
);
const subtitle = computed(
  () =>
    `Oct 2025 to Sep 2026 • ${filtered.value.visible.length} ${filtered.value.visible.length === 1 ? 'brand' : 'brands'} • ${total(filtered.value.visible, (brand) => brand.styles)} styles`,
);
const modes = ['Months', 'Styles'].map((value) => ({
  value,
  label: value,
  buttonAttributes: { 'data-icon': value === 'Months' ? 'bar-chart' : 'cube' },
}));
const metricOptions = metrics.map((item) => ({
  value: item.label,
  label: item.label,
}));
const decisionOptions = ['All decisions', ...decisions].map((value) => ({
  value,
  label: value,
}));
const countClass =
  badgeClassName({ variant: 'neutral', shape: 'rounded' }) +
  ' demo-inline-badge';
function refresh() {
  revision.value++;
  brands.value = [...brands.value];
}
function toggle(section: string) {
  if (collapsed.has(section)) collapsed.delete(section);
  else collapsed.add(section);
  refresh();
}
function showBrand(brand: Brand) {
  activeId.value = brand.id;
  dialog.value = 'details';
}
function editBrand(brand?: Brand, opened = false) {
  activeId.value = brand?.id;
  fromView.value = opened;
  dialog.value = 'edit';
}
const columns = computed(() =>
  createBrandColumns({
    brands: brands.value,
    visible: filtered.value.visible,
    active: filtered.value.active,
    selected: selected.value,
    compact: compact.value,
    view: view.value,
    projection: projection.value,
    toggle,
    showBrand,
    edit: (brand) => editBrand(brand),
  }),
);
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
function setDecision(value: string) {
  const brand = current.value;
  if (!brand || brand.decision === value) return;
  const previous = brand.decision;
  brand.decision = value;
  refresh();
  report(`Buy call set to ${value}.`, () => {
    brand.decision = previous;
  });
}
function save(draft: BrandDraft) {
  const brand = current.value;
  if (brand) {
    const previous = structuredClone(brand);
    Object.assign(brand, brandDraftValues(draft));
    refresh();
    report('Brand saved.', () => Object.assign(brand, previous));
    dialog.value = fromView.value ? 'details' : null;
  } else {
    const created = createBrand(draft, brands.value);
    brands.value = [...brands.value, created];
    activeId.value = created.id;
    dialog.value = 'details';
    report('Brand created.', () => {
      brands.value = brands.value.filter((item) => item !== created);
    });
  }
}
function remove() {
  const brand = current.value;
  if (!brand) return;
  const index = brands.value.indexOf(brand);
  brands.value = brands.value.filter((item) => item !== brand);
  dialog.value = null;
  report(`${brand.label} deleted.`, () => {
    const next = [...brands.value];
    next.splice(Math.min(index, next.length), 0, brand);
    brands.value = next;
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
  await plugin?.export({ workbookName: 'brand-scorecard' });
}
function shortcut(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null;
  if (
    event.key !== '/' ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    target?.isContentEditable ||
    target?.matches('input, textarea, select')
  )
    return;
  event.preventDefault();
  searchHost.value?.querySelector<HTMLInputElement>('input')?.focus();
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
const resize = () => (compact.value = viewport?.matches ?? false);
onMounted(() => {
  if (root.value) applyDemoChartColors(root.value);
  viewport = window.matchMedia('(max-width: 650px)');
  resize();
  viewport.addEventListener('change', resize);
  stopTheme = observeCurrentTheme((value) => (dark.value = value));
  document.addEventListener('keydown', shortcut);
  if (props.headerSlots && titleSuffix.value && headerActions.value)
    emit('headerSlotsReady', {
      titleSuffix: titleSuffix.value,
      actions: headerActions.value,
    });
});
onBeforeUnmount(() => {
  stopTheme?.();
  viewport?.removeEventListener('change', resize);
  document.removeEventListener('keydown', shortcut);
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
  <section ref="root" class="demo-shell workbench workbench--brand-scorecard">
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row">
          <h1>{{ headerTitle ?? 'Brand Scorecard' }}</h1>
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
      <button v-rv-control
        class="demo-shell__add rv-btn rv-btn-primary primary"
        aria-label="Add Brand"
        data-icon="plus"
        @click="editBrand()"
        v-html="plusIcon"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div class="workbench-toolbar">
        <div class="workbench-stats brand-chart-controls">
          <Dropdown
            class-name="rv-select"
            :source="metricOptions"
            :value="metric"
            :config="config('Charted metric')"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') {
                  metric = v;
                  view = v === 'Profit per Style' ? 'Styles' : 'Months';
                }
              }
            "
          /><button v-rv-control
            class="rv-btn"
            :aria-label="`Rank brands by ${selected.label}`"
            :aria-pressed="reverse"
            :title="
              reverse
                ? `Showing brands ranked by ${selected.label}`
                : `Rank brands by ${selected.label}`
            "
            @click="reverse = !reverse"
            v-html="sortSvg"
          ></button>
        </div>
        <Dropdown
          class-name="rv-select"
          :source="decisionOptions"
          :value="decision"
          :config="config('Season decision')"
          @change="
            (v: unknown) => {
              if (typeof v === 'string') decision = v;
            }
          "
        /><button v-rv-control
          class="rv-btn"
          :aria-label="`Review trim and exit calls, ${filtered.reviewCount} ${filtered.reviewCount === 1 ? 'brand' : 'brands'}`"
          :aria-pressed="reviewOnly"
          @click="reviewOnly = !reviewOnly"
        >
          Review trim &amp; exit
          <span :class="countClass">{{ filtered.reviewCount }}</span>
        </button>
        <div class="workbench-toolbar-spacer"></div>
        <div ref="searchHost">
          <SearchActionBar
            :value="query"
            aria-label="Search brands"
            placeholder="Search brands"
            type="search"
            @value-change="(value: string) => (query = value)"
          >
            <template #actions>
              <button v-rv-control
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
        <SegmentedSwitch
          :value="view"
          :options="modes"
          role="group"
          v-bind="{ ariaLabel: 'Scorecard view' }"
          @change="
            (v: string | number) => {
              if (v === 'Months' || v === 'Styles') {
                view = v;
                metric = v === 'Styles' ? 'Profit per Style' : 'Net Sales';
              }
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
        ref="gridRef"
        class="workbench-grid cell-border"
        theme="compact"
        :row-size="28"
        :frame-size="2"
        :columns="columns"
        :column-types="brandColumnTypes"
        :source="
          filtered.visible.length
            ? compact
              ? [...projection.rows, { overall: true }]
              : projection.rows
            : []
        "
        :pinned-top-source="
          filtered.visible.length ? [{ band: true }, { call: true }] : []
        "
        :pinned-bottom-source="
          filtered.visible.length && !compact ? [{ overall: true }] : []
        "
        :plugins="brandPlugins"
        :row-definitions.camel.prop="brandRowDefinitions"
        :cell-merge.camel.prop="projection.ranges"
        :tooltip.prop="brandTooltip"
        :column-dialog.camel.prop="{
          ...brandColumnDialog,
          theme: dark ? 'dark' : 'light',
        }"
        :data-grid-context-menu.camel.prop="brandColumnMenu"
        style="--revo-grid-header-height: 56px"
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
              ? 'Edit Brand'
              : 'New Brand'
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
      ><BrandDetails
        v-if="dialog === 'details' && current"
        :key="current.id"
        :brand="current"
        :brands="brands"
        :visible="peers"
        :index="peerIndex"
        :count="peers.length"
        @previous="showBrand(peers[peerIndex - 1])"
        @next="showBrand(peers[peerIndex + 1])"
        @edit="editBrand(current, true)"
        @remove="dialog = 'delete'"
        @decision="setDecision"
      /><BrandEditForm
        v-else-if="dialog === 'edit'"
        :key="activeId ?? 'new'"
        :brand="current"
        :brands="brands"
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
