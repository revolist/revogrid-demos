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
  reactive,
  ref,
  toRaw,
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
  createDotHistogramElement,
  createSegmentedSummaryElement,
  releaseSummaryChartElement,
} from '@revolist/revogrid-pro';
import type { DataType } from '@revolist/revogrid';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import {
  applyDemoChartColors,
  demoColors,
} from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { number } from '../../../shared/workbench-values';
import {
  provinces,
  flags,
  answers,
  euros,
  capital,
  createCompanies,
  type Flag,
  type Company,
} from '../data/scale-up-data';
import { provincePaths, provincePathIndex } from '../scale-up-map';
import { scoreCompany, projectScaleUps } from '../scale-up-projection';
import { createScaleColumns } from '../scale-up-columns';
import {
  scaleUpPlugins,
  scaleUpColumnTypes,
  scaleUpColumnDialog,
  scaleUpColumnMenu,
  scaleUpTooltip,
} from '../scale-up-config';
import { mountScaleSummaryAlignment } from '../scale-up-summary-alignment';
import { scaleSummary } from '../scale-up-summary';
import {
  companyDraftValues,
  createCompany,
  updateCompanyScreen,
  type CompanyDraft,
} from '../scale-up-editor';
import CompanyEditForm from './CompanyEditForm.vue';
import CompanyDetails from './CompanyDetails.vue';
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
const root = ref<HTMLElement>(),
  titleSuffix = ref<HTMLElement>(),
  headerActions = ref<HTMLElement>(),
  dialogElement = ref<HTMLDialogElement>(),
  columnsButton = ref<HTMLButtonElement>(),
  summaryHost = ref<HTMLElement>();
const gridRef = ref<{ $el?: HTMLRevoGridElement } | HTMLRevoGridElement | null>(
  null,
);
function grid() {
  const instance = gridRef.value;
  return (instance && '$el' in instance ? instance.$el : instance) as
    HTMLRevoGridElement | undefined;
}
const companies = reactive(createCompanies()),
  expanded = new Set<string>([provinces[0]]),
  revision = ref(0),
  query = ref(''),
  province = ref('All provinces'),
  stage = ref('All companies'),
  rankBy = ref('Index Score'),
  compact = ref(false),
  dark = ref(false),
  dialog = ref<'company' | 'edit' | 'delete' | 'province' | 'screen' | null>(
    null,
  ),
  activeId = ref<string>(),
  fromView = ref(false),
  provinceModel = ref<DataType>(),
  screenKey = ref<Flag>(),
  screenValue = ref('N/A');
const toaster = createToaster();
let viewport: MediaQueryList | undefined,
  stopTheme: (() => void) | undefined,
  alignment: ReturnType<typeof mountScaleSummaryAlignment> | undefined,
  gridObserver: MutationObserver | undefined,
  returnFocus: HTMLElement | null = null;
const current = computed(() =>
  companies.find((item) => item.id === activeId.value),
);
const projection = computed(() => {
  void revision.value;
  return projectScaleUps(
    companies,
    query.value.trim().toLowerCase(),
    province.value,
    stage.value,
    rankBy.value,
    expanded,
    compact.value,
  );
});
const summary = computed(() => scaleSummary(projection.value));
const peers = computed(() => {
  const company = current.value;
  if (!company) return [];
  return projection.value.visible
    .filter((item) => item.province === company.province)
    .sort((a, b) => {
      const measure = (item: Company) =>
        rankBy.value === 'Revenue'
          ? item.revenue
          : rankBy.value === 'Growth'
            ? item.growth
            : scoreCompany(item);
      return (
        (measure(b) ?? -Infinity) - (measure(a) ?? -Infinity) ||
        a.label.localeCompare(b.label)
      );
    });
});
const peerIndex = computed(() =>
  Math.max(
    0,
    peers.value.findIndex((item) => item.id === activeId.value),
  ),
);
const provinceOptions = options(['All provinces', ...provinces]),
  stageOptions = options(['All companies', 'Shortlisted or in talks']),
  rankOptions = options(['Index Score', 'Revenue', 'Growth']),
  answerOptions = options(answers);
function refresh() {
  revision.value++;
}
function toggle(name: string) {
  if (expanded.has(name)) expanded.delete(name);
  else expanded.add(name);
  refresh();
}
function toggleAll() {
  if (expanded.size === provinces.length) expanded.clear();
  else provinces.forEach((item) => expanded.add(item));
  refresh();
}
function showCompany(company: Company) {
  activeId.value = company.id;
  dialog.value = 'company';
}
function editCompany(company?: Company, opened = false) {
  activeId.value = company?.id;
  fromView.value = opened;
  dialog.value = 'edit';
}
function showProvince(model: DataType) {
  provinceModel.value = model;
  dialog.value = 'province';
}
function openScreen(company: Company, key: Flag, value: string) {
  activeId.value = company.id;
  screenKey.value = key;
  screenValue.value = value;
  dialog.value = 'screen';
}
const { columns, compactColumns } = createScaleColumns({
  companies,
  expanded,
  toggleAll,
  toggle,
  showCompany,
  showProvince,
  edit: (company) => editCompany(company),
  openScreen,
});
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
function setScreen(key: Flag | 'Audited', value: string, opened = true) {
  const company = current.value;
  if (!company) return;
  const change = updateCompanyScreen(company, key, value);
  refresh();
  dialog.value = opened ? 'company' : null;
  report(change.message, change.undo);
}
function setStage(value: string) {
  const company = current.value;
  if (!company) return;
  const previous = company.stage;
  company.stage = value;
  refresh();
  report(`Moved to ${value}.`, () => {
    company.stage = previous;
  });
}
function save(draft: CompanyDraft) {
  const company = current.value;
  if (company) {
    const previous = structuredClone(toRaw(company));
    Object.assign(company, companyDraftValues(draft, company));
    expanded.add(company.province);
    refresh();
    report('Company saved.', () => Object.assign(company, previous));
    dialog.value = fromView.value ? 'company' : null;
  } else {
    const created = createCompany(draft, companies);
    companies.push(created);
    expanded.add(created.province);
    activeId.value = created.id;
    dialog.value = 'company';
    refresh();
    report('Company created.', () => {
      const index = companies.indexOf(created);
      if (index >= 0) companies.splice(index, 1);
    });
  }
}
function remove() {
  const company = current.value;
  if (!company) return;
  const index = companies.indexOf(company);
  companies.splice(index, 1);
  dialog.value = null;
  refresh();
  report(`${company.label} deleted.`, () =>
    companies.splice(Math.min(index, companies.length), 0, company),
  );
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
  await plugin?.export({ workbookName: 'growth-explorer' });
}
function clearCharts() {
  summaryHost.value
    ?.querySelectorAll('.rv-dot-histogram,.rv-segmented-summary')
    .forEach((chart) => {
      releaseSummaryChartElement(chart);
      chart.remove();
    });
}
async function renderCharts() {
  await nextTick();
  clearCharts();
  const host = summaryHost.value;
  if (!host) return;
  const cards = [...host.querySelectorAll<HTMLElement>('.workbench-stat')];
  summary.value.forEach(([name, , , samples, formatValue, tooltip], index) => {
    if (!samples?.length) return;
    cards[index]?.append(
      createDotHistogramElement(document, {
        values: samples,
        label: `${name} distribution`,
        formatValue,
        tooltip,
        isHighlighted: (_value, _index, level) => level === 3,
      }),
    );
  });
  const yes = projection.value.screening.filter(
      (value) => value === 'Yes',
    ).length,
    no = projection.value.screening.filter((value) => value === 'No').length,
    missing = projection.value.screening.filter(
      (value) => value === 'N/A',
    ).length;
  const chart = createSegmentedSummaryElement(document, {
    label: `Screening: Yes ${yes}, No ${no}, N/A ${missing}`,
    parts: [
      { label: 'Yes', value: yes, color: demoColors.teal },
      { label: 'N/A', value: missing, color: 'var(--rv-ui-border)' },
      { label: 'No', value: no, color: demoColors.pink },
    ],
    legendOrder: [0, 2, 1],
  });
  const placeholder = cards[1]?.querySelector('small');
  if (placeholder) placeholder.replaceWith(chart);
  else cards[1]?.append(chart);
  alignment?.align();
}
watch(
  [projection, rankBy],
  () => {
    void renderCharts();
  },
  { flush: 'post' },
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
const resize = () => {
  compact.value = viewport?.matches ?? false;
};
onMounted(async () => {
  if (root.value) applyDemoChartColors(root.value);
  viewport = window.matchMedia('(max-width: 650px)');
  resize();
  viewport.addEventListener('change', resize);
  stopTheme = observeCurrentTheme((value) => (dark.value = value));
  await nextTick();
  const connectGrid = () => {
    const instance =
      root.value?.querySelector<HTMLRevoGridElement>('revo-grid');
    if (!instance || !summaryHost.value) return;
    alignment = mountScaleSummaryAlignment(instance, summaryHost.value);
    alignment.align();
    gridObserver?.disconnect();
  };
  if (root.value) {
    gridObserver = new MutationObserver(connectGrid);
    gridObserver.observe(root.value, { childList: true, subtree: true });
    connectGrid();
  }
  await renderCharts();
  if (props.headerSlots && titleSuffix.value && headerActions.value)
    emit('headerSlotsReady', {
      titleSuffix: titleSuffix.value,
      actions: headerActions.value,
    });
});
onBeforeUnmount(() => {
  gridObserver?.disconnect();
  clearCharts();
  alignment?.destroy();
  stopTheme?.();
  viewport?.removeEventListener('change', resize);
  toaster.dismiss();
  if (dialogElement.value?.open) dialogElement.value.close();
});
</script>
<template>
  <section ref="root" class="demo-shell workbench workbench--scale-up-index">
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row">
          <h1>{{ headerTitle ?? 'Growth Explorer' }}</h1>
          <span
            v-if="headerSlots"
            ref="titleSuffix"
            class="workbench-header-title-suffix"
          ></span>
        </div>
        <p>Dutch provincial rankings and company screening for FY25</p>
      </div>
      <div
        v-if="headerSlots"
        ref="headerActions"
        class="workbench-header-host-actions"
      ></div>
      <div class="growth-header-controls">
        <div class="growth-search-filters">
          <Dropdown
            class-name="rv-select"
            :source="provinceOptions"
            :value="province"
            :config="config('Province')"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') province = v;
              }
            "
          /><Dropdown
            class-name="rv-select"
            :source="stageOptions"
            :value="stage"
            :config="config('Company view')"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') stage = v;
              }
            "
          />
          <button v-rv-control class="rv-btn" @click="toggleAll">
            {{
              expanded.size === provinces.length ? 'Collapse all' : 'Expand all'
            }}
          </button>
        </div>
        <SearchActionBar
          class-name="workbench-search-tools"
          :value="query"
          aria-label="Search companies"
          placeholder="Search companies"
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
      <button v-rv-control
        class="demo-shell__add rv-btn rv-btn-primary primary"
        aria-label="Add Company"
        data-icon="plus"
        @click="editCompany()"
        v-html="plusIcon"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div ref="summaryHost" class="workbench-stats">
        <div
          v-for="(item, index) in summary"
          :key="index"
          :class="`workbench-stat ${index === (rankBy === 'Index Score' ? 5 : 2) ? 'is-ranking' : ''}`"
        >
          <span
            >{{ item[0]
            }}<span
              v-if="index === (rankBy === 'Index Score' ? 5 : 2)"
              class="scale-ranking-indicator"
              >{{ rankBy === 'Growth' ? 'Growth ranking' : 'Ranking' }}</span
            ></span
          ><strong>{{ item[1] }}</strong
          ><small v-if="item[2]">{{ item[2] }}</small>
          <div v-if="index === 0" class="workbench-field province-rank-filter">
            <span>Rank provinces by</span
            ><Dropdown
              class-name="rv-select"
              :source="rankOptions"
              :value="rankBy"
              :config="config('Rank provinces by')"
              @change="
                (v: unknown) => {
                  if (typeof v === 'string') rankBy = v;
                }
              "
            />
          </div>
        </div>
      </div>
      <Teleport :to="dialog && dialogElement ? dialogElement : 'body'"
        ><div class="workbench-toast-host">
          <Toaster
            :toaster="toaster"
            position="top-center"
            :visible-count="3"
          /></div></Teleport
      ><RevoGrid
        ref="gridRef"
        class="workbench-grid cell-border"
        theme="compact"
        :row-size="44"
        :frame-size="2"
        :columns="compact ? compactColumns : columns"
        :column-types="scaleUpColumnTypes"
        :source="projection.gridRows"
        :pinned-top-source="
          compact && projection.visible.length ? [projection.countryRow] : []
        "
        :plugins="scaleUpPlugins"
        :cell-merge.camel.prop="projection.ranges"
        :tooltip.prop="scaleUpTooltip"
        :column-dialog.camel.prop="{
          ...scaleUpColumnDialog,
          theme: dark ? 'dark' : 'light',
        }"
        :data-grid-context-menu.camel.prop="scaleUpColumnMenu"
        :stretch.prop="compact ? 0 : 1"
        style="--revo-grid-header-height: 32px"
        readonly
        hide-attribution
      />
    </div>
    <dialog
      ref="dialogElement"
      class="workbench-dialog job-native-dialog"
      :aria-label="
        dialog === 'company'
          ? current?.label
          : dialog === 'edit'
            ? current
              ? 'Edit Company'
              : 'Add Company'
            : dialog === 'province'
              ? `${provinceModel?.province} · province overview`
              : dialog === 'screen'
                ? `${screenKey} · ${current?.label}`
                : 'Delete record?'
      "
      @cancel.prevent="dialog = null"
      @close="!dialogElement?.open && (dialog = null)"
    >
      <button v-rv-control
        v-if="dialog === 'company' || dialog === 'edit'"
        class="scale-drawer-close"
        type="button"
        aria-label="Close"
        @click="dialog = null"
      >
        ×</button
      ><CompanyDetails
        v-if="dialog === 'company' && current"
        :key="current.id"
        :company="current"
        :index="peerIndex"
        :count="peers.length"
        :province-rank="projection.provinceRanks.get(current.province)"
        @previous="showCompany(peers[peerIndex - 1])"
        @next="showCompany(peers[peerIndex + 1])"
        @edit="editCompany(current, true)"
        @remove="dialog = 'delete'"
        @screen="setScreen"
        @stage="setStage"
      /><CompanyEditForm
        v-else-if="dialog === 'edit'"
        :key="activeId ?? 'new'"
        :company="current"
        :companies="companies"
        :from-view="fromView"
        @save="save"
        @cancel="dialog = null"
        @back="dialog = 'company'"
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
          :save="{
            label: 'Delete',
            variant: 'danger',
            onClick: remove,
          }" /></template
      ><template v-else-if="dialog === 'screen' && current && screenKey"
        ><h2>{{ screenKey }} · {{ current.label }}</h2>
        <div class="workbench-field">
          <span>{{ screenKey }}</span
          ><Dropdown
            class-name="rv-select"
            :source="answerOptions"
            :value="screenValue"
            :config="config(screenKey)"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') screenValue = v;
              }
            "
          />
        </div>
        <DialogActionFooter
          class-name="workbench-actions"
          :cancel="{
            label: 'Cancel',
            onClick: () => {
              dialog = null;
            },
          }"
          :save="{
            label: 'Save',
            onClick: () => setScreen(screenKey!, screenValue, false),
          }" /></template
      ><template v-else-if="dialog === 'province' && provinceModel"
        ><h2>{{ provinceModel.province }} · province overview</h2>
        <div class="province-details">
          <div class="province-details__summary">
            <svg viewBox="0 0 84 100" aria-hidden="true">
              <path
                v-for="(path, index) in provincePaths"
                :key="index"
                :d="path"
                :class="
                  index === provincePathIndex[provinceModel.province]
                    ? 'is-active'
                    : ''
                "
              />
            </svg>
            <div>
              <span>Index score</span
              ><strong>{{
                provinceModel.provinceScore == null
                  ? 'Not scored'
                  : Number(provinceModel.provinceScore).toFixed(1)
              }}</strong
              ><small v-if="provinceModel.provinceScoreChange != null"
                >{{ provinceModel.provinceScoreChange >= 0 ? '+' : ''
                }}{{ Number(provinceModel.provinceScoreChange).toFixed(1) }} vs
                prior year</small
              >
            </div>
          </div>
          <dl class="province-details__fields">
            <dt>Capital</dt>
            <dd>{{ capital[provinceModel.province] ?? '—' }}</dd>
            <dt>Companies</dt>
            <dd>{{ number(provinceModel.provinceCount) }}</dd>
            <dt>Revenue</dt>
            <dd>{{ euros(Number(provinceModel.provinceRevenue)) }}</dd>
            <dt>Staff</dt>
            <dd>{{ number(provinceModel.provinceStaff) }}</dd>
          </dl>
        </div>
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
    </dialog>
  </section>
</template>
