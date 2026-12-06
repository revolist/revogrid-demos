<script setup lang="ts">
import { renderControl } from '@revolist/ui/control-presentation';
import { vRvControl } from '@revolist/ui/vue-control';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';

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
  shallowRef,
  watch,
} from 'vue';
import {
  CalendarNavigator,
  DialogActionFooter,
  Dropdown,
  MultiSelect,
  SearchActionBar,
  Toaster,
} from '@revolist/ui/vue';
import { createToaster } from '@revolist/ui/toaster';
import { diffInCalendarDays, type ISODateString } from '@revolist/ui/dates';
import RevoGrid from '@revolist/vue3-datagrid';
import {
  ColumnDialogPlugin,
  ExportExcelPlugin,
  GridPopoverPlugin,
  KeyedRowSelectionPlugin,
} from '@revolist/revogrid-pro';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import { fixedDate } from '../../../shared/workbench-values';
import {
  facilitySites,
  facilityVisits,
  facilityTechnicians,
} from '../data/facility-fixtures';
import {
  services,
  effectiveStatus,
  type Kitchen,
  type Service,
  type Status,
  type Visit,
} from '../visit-model';
import {
  projectVisits,
  serviceLabels,
  visitStatuses,
} from '../visit-projection';
import { createVisitColumns } from '../visit-columns';
import { visitPage } from '../visit-paging';
import {
  visitDate,
  visitDateLabel,
  visitWeekday,
  visitStatusOptions,
} from '../visit-display';
import {
  visitPlugins,
  visitSelectionColumn,
  visitKeyedSelection,
  visitColumnDialog,
  visitColumnMenu,
  visitTooltip,
} from '../visit-config';
import { addVisitActivities, type VisitActivity } from '../visit-activity';
import {
  bookDueVisits,
  confirmScheduledVisits,
  removeVisitSites,
  removeScheduledVisit,
  saveVisitBooking,
  updateScheduledVisit,
  updateVisitSite,
} from '../visit-actions';
import type { VisitPreset } from '../visit-booking-editor';
import SiteEditForm from './SiteEditForm.vue';
import SiteDetails from './SiteDetails.vue';
import VisitBookingForm from './VisitBookingForm.vue';
import VisitPopover from './VisitPopover.vue';
import '@revolist/ui/styles.scss';
import '@revolist/revogrid-pro/styles.css';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import '../../../styles/workbench.scss';
import '../styles/visit-framework.scss';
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
  gridRef = ref<{ $el?: HTMLRevoGridElement } | HTMLRevoGridElement | null>(
    null,
  ),
  columnsButton = ref<HTMLButtonElement>(),
  dialogElement = ref<HTMLDialogElement>();
function grid() {
  const item = gridRef.value;
  return (item && '$el' in item ? item.$el : item) as
    HTMLRevoGridElement | undefined;
}
const sites = reactive<Kitchen[]>(structuredClone(facilitySites)),
  visits = reactive<Visit[]>(structuredClone(facilityVisits)),
  activities = reactive<VisitActivity[]>([]);
const firstDay = ref(0),
  service = ref('All Services'),
  statuses = ref<Status[]>([]),
  query = ref(''),
  page = ref(0),
  pageSize = ref(10),
  selectedIds = ref<number[]>([]),
  compact = ref(false),
  dark = ref(false),
  gridReady = ref(false),
  activeId = ref<number>(),
  dialog = ref<
    | 'site'
    | 'edit-site'
    | 'booking'
    | 'remove-site'
    | 'remove-sites'
    | 'remove-visit'
    | 'multiple'
    | null
  >(null),
  fromView = ref(false),
  preset = shallowRef<VisitPreset>(),
  editingVisit = shallowRef<Visit>(),
  activeVisit = shallowRef<Visit>(),
  popoverHost = shallowRef<HTMLElement>(),
  multipleVisits = shallowRef<Visit[]>([]),
  multipleAnchor = shallowRef<HTMLElement>();
const toaster = createToaster();
let stopTheme: (() => void) | undefined,
  viewport: MediaQueryList | undefined,
  popover: GridPopoverPlugin | undefined,
  gridObserver: MutationObserver | undefined,
  returnFocus: HTMLElement | null = null,
  nextId = facilitySites.length;
const current = computed(() =>
  sites.find((site) => site.id === activeId.value),
);
const allRows = computed(() =>
  projectVisits(
    sites,
    visits,
    firstDay.value,
    query.value.trim().toLowerCase(),
    service.value,
    new Set(statuses.value),
    false,
  ),
);
const rows = computed(() =>
  statuses.value.length
    ? allRows.value.filter((row) =>
        row.visits.some((visit) => statuses.value.includes(visit.status)),
      )
    : allRows.value,
);
const statusOptions = computed(() =>
  visitStatusOptions.map((option) => ({
    ...option,
    count: allRows.value
      .flatMap((row) => row.visits)
      .filter((visit) => visit.status === option.value).length,
  })),
);
const renderStatusOption = (
  h: any,
  option: { label: string; count: number },
  selected: boolean,
) =>
  h('div', { class: 'option-content visit-status-multiselect-option' }, [
    renderControl(h, 'input', {
      type: 'checkbox',
      checked: selected,
      readonly: true,
      tabindex: -1,
      'aria-hidden': 'true',
    }),
    h('span', {}, option.label),
    h(
      'span',
      { class: 'visit-status-count rv-badge--neutral rv-badge--pill' },
      String(option.count),
    ),
  ]);
const selectedRows = computed(() =>
    rows.value.filter((row) => selectedIds.value.includes(row.id)),
  ),
  selectedVisits = computed(() =>
    selectedRows.value.flatMap((row) => row.visits),
  ),
  selectedDue = computed(() =>
    selectedVisits.value.filter((visit) => visit.status === 'Due'),
  ),
  selectedAwaiting = computed(() =>
    selectedVisits.value.filter((visit) => visit.status === 'Awaiting'),
  );
const due = computed(() =>
  rows.value
    .flatMap((row) => row.visits)
    .filter((visit) => visit.status === 'Due'),
);
const subtitle = computed(
  () =>
    `${visitDateLabel.format(fixedDate(firstDay.value))} to ${visitDateLabel.format(fixedDate(firstDay.value + 20))} • ${rows.value.length} sites`,
);
const pagination = computed(() => ({
  itemsPerPage: pageSize.value,
  initialPage: page.value,
  total: rows.value.length,
  buttonCount: 3,
  pageSizes: false,
  info: true,
  totalInfo: true,
  locales: { items: 'sites' },
  query: false,
  loadData: async (
    skip: number,
    take: number,
    order?: Record<string, 'asc' | 'desc' | undefined>,
  ) => ({
    data: JSON.parse(JSON.stringify(visitPage(rows.value, skip, take, order))),
    count: rows.value.length,
  }),
}));
const pageInfo = computed(
  () =>
    `${rows.value.length ? page.value * pageSize.value + 1 : 0} - ${Math.min((page.value + 1) * pageSize.value, rows.value.length)} of ${rows.value.length} sites`,
);
async function clearSelected() {
  selectedIds.value = [];
  const plugin = (await grid()?.getPlugins())?.find(
    (item) => item instanceof KeyedRowSelectionPlugin,
  );
  plugin?.clear();
}
function changeFilter() {
  page.value = 0;
  void clearSelected();
}
function shift(value: ISODateString) {
  firstDay.value = diffInCalendarDays(visitDate(0), value);
  void clearSelected();
}
function showSite(site: Kitchen) {
  activeId.value = site.id;
  dialog.value = 'site';
}
function editSite(site?: Kitchen, opened = false) {
  activeId.value = site?.id;
  fromView.value = opened;
  dialog.value = 'edit-site';
}
function bookVisit(value?: VisitPreset, editing?: Visit, opened = false) {
  preset.value = value;
  editingVisit.value = editing;
  fromView.value = opened;
  if (value) activeId.value = value.kitchen.id;
  dialog.value = 'booking';
}
const columns = computed(() => [
  visitSelectionColumn,
  ...createVisitColumns({
    firstDay: firstDay.value,
    compact: compact.value,
    bookVisit: (value) => bookVisit(value),
    showVisit,
    showKitchen: showSite,
    editKitchen: (site) => editSite(site),
    showMultiple: (items, anchor) => {
      multipleVisits.value = items;
      multipleAnchor.value = anchor;
      dialog.value = 'multiple';
    },
  }),
]);
function report(message: string, undo?: () => void) {
  toaster.show({
    title: message,
    tone: message.includes('could not') ? 'error' : 'success',
    ...(undo ? { action: { label: 'Undo', onClick: undo } } : {}),
  });
}
function saveSite(draft: Kitchen) {
  if (current.value) {
    const change = updateVisitSite(current.value, draft, visits, activities);
    report(change.message, change.undo);
    dialog.value = fromView.value ? 'site' : null;
  } else {
    nextId++;
    sites.push(draft);
    const undoActivity = addVisitActivities(activities, [
      { kitchen: draft.id, title: 'Site added', detail: '' },
    ]);
    page.value = 0;
    activeId.value = draft.id;
    dialog.value = 'site';
    report(`Site added. ${draft.label}`, () => {
      const index = sites.indexOf(draft);
      if (index >= 0) sites.splice(index, 1);
      undoActivity();
    });
  }
}
function removeSites(ids: number[]) {
  const result = removeVisitSites(new Set(ids), sites, visits);
  dialog.value = null;
  void clearSelected();
  report(
    ids.length === 1
      ? `Site removed. ${result.removedKitchens[0]?.kitchen.label} left the plan with ${result.removedVisits.length} visits.`
      : `${result.removedKitchens.length} ${result.removedKitchens.length === 1 ? 'site' : 'sites'} removed.`,
    result.undo,
  );
}
function saveBooking(draft: Visit) {
  const change = saveVisitBooking(
    draft,
    sites,
    visits,
    activities,
    editingVisit.value,
  );
  report(change.message, change.undo);
  dialog.value = fromView.value ? 'site' : null;
}
function bookDue(dueVisits: Visit[]) {
  if (!dueVisits.length) return;
  const change = bookDueVisits(
    dueVisits,
    sites,
    visits,
    facilityTechnicians,
    activities,
  );
  report(change.message, change.undo);
}
function confirmSelected() {
  const pending = selectedAwaiting.value.map(
    (visit) => (visit as Visit & { original?: Visit }).original ?? visit,
  );
  if (!pending.length) return;
  const undo = confirmScheduledVisits(pending, activities);
  report(
    `${pending.length} ${pending.length === 1 ? 'visit' : 'visits'} confirmed.`,
    undo,
  );
}
async function showVisit(visit: Visit, anchor: HTMLElement) {
  activeVisit.value =
    visits.find(
      (item) =>
        item.kitchen === visit.kitchen &&
        item.day === visit.day &&
        item.service === visit.service,
    ) ?? visit;
  popover = (await grid()?.getPlugins())?.find(
    (item) => item instanceof GridPopoverPlugin,
  );
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  if (!popover || !anchor.isConnected) return;
  const host = document.createElement('div');
  let positionFrame = 0;
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(positionFrame);
    positionFrame = requestAnimationFrame(() => popover?.position());
  });
  observer.observe(host);
  popoverHost.value = host;
  popover.open(anchor, {
    label: services[visit.service].label,
    content: host,
    positionAnchor: anchor.closest<HTMLElement>('.rgCell') ?? anchor,
    className: 'visit-popover',
    cleanup: () => {
      observer.disconnect();
      cancelAnimationFrame(positionFrame);
      if (popoverHost.value === host) popoverHost.value = undefined;
    },
  });
  await nextTick();
  requestAnimationFrame(() => popover?.position());
}
const visitSite = computed(() =>
  sites.find((item) => item.id === activeVisit.value?.kitchen),
);
function updateVisit(change: Partial<Visit>, message: string) {
  if (!activeVisit.value) return;
  const undo = updateScheduledVisit(activeVisit.value, change, activities);
  popover?.close();
  report(message, undo);
}
function deleteVisit() {
  if (!activeVisit.value) return;
  const completed = effectiveStatus(activeVisit.value) === 'Completed',
    undo = removeScheduledVisit(activeVisit.value, visits, activities);
  dialog.value = null;
  report(completed ? 'Record deleted.' : 'Visit cancelled.', undo);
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
  await plugin?.export({ workbookName: 'service-visits' });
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
  viewport = window.matchMedia('(max-width: 650px)');
  resize();
  viewport.addEventListener('change', resize);
  stopTheme = observeCurrentTheme((value) => (dark.value = value));
  gridReady.value = true;
  await nextTick();
  const connectGrid = () => {
    const instance =
      root.value?.querySelector<HTMLRevoGridElement>('revo-grid');
    if (!instance) return;
    gridObserver?.disconnect();
    void customElements
      .whenDefined('revo-grid')
      .then(() => instance.componentOnReady())
      .then(() => {
        instance.pagination = { ...pagination.value };
      });
  };
  if (root.value) {
    gridObserver = new MutationObserver(connectGrid);
    gridObserver.observe(root.value, { childList: true, subtree: true });
    connectGrid();
  }
  if (props.headerSlots && titleSuffix.value && headerActions.value)
    emit('headerSlotsReady', {
      titleSuffix: titleSuffix.value,
      actions: headerActions.value,
    });
});
onBeforeUnmount(() => {
  gridObserver?.disconnect();
  viewport?.removeEventListener('change', resize);
  stopTheme?.();
  popover?.close();
  toaster.dismiss();
  if (dialogElement.value?.open) dialogElement.value.close();
});
</script>
<template>
  <section ref="root" class="demo-shell workbench workbench--service-visits">
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row">
          <h1>{{ headerTitle ?? 'Visit Planner' }}</h1>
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
      <div class="visit-navigation">
        <CalendarNavigator
          :value="visitDate(firstDay)"
          :today="visitDate(0)"
          :step-days="7"
          :labels="{
            previous: 'Previous week',
            next: 'Next week',
            today: 'Today',
            calendar: 'Start date',
            dialog: 'Choose start date',
            title: (value: ISODateString) => `Start date: ${value}`,
          }"
          :calendar="{
            referenceDate: visitDate(firstDay),
            weekStartsOn: 0,
            showOutsideDays: true,
            fixedWeeks: false,
            enableYearView: false,
            formatWeekday: (value: ISODateString) =>
              visitWeekday.format(new Date(`${value}T00:00:00Z`)).slice(0, 2),
            popup: { className: 'visit-navigator-popup' },
          }"
          @change="shift"
        />
      </div>
      <button v-rv-control
        class="demo-shell__add rv-btn rv-btn-primary primary"
        aria-label="Add Site"
        @click="editSite()"
        v-html="plusIcon"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div class="workbench-toolbar">
        <template v-if="!selectedIds.length"
          ><div class="visit-toolbar-controls">
            <button v-rv-control
              class="rv-btn"
              data-icon="calendar-add"
              @click="bookVisit()"
            >
              Book Visit
            </button>
            <button v-rv-control
              class="rv-btn"
              data-icon="calendar-check"
              :disabled="!due.length"
              :aria-label="
                due.length
                  ? `Book all ${due.length} unbooked visits`
                  : 'Book all due visits'
              "
              @click="bookDue(due)"
            >
              Book All
            </button>
            <Dropdown
              class-name="rv-select"
              :source="
                options([compact ? 'All' : 'All Services', ...serviceLabels])
              "
              :value="service === 'All Services' && compact ? 'All' : service"
              :config="config('Service')"
              @change="
                (v: unknown) => {
                  if (typeof v === 'string') {
                    service = v === 'All' ? 'All Services' : v;
                    changeFilter();
                  }
                }
              "
            />
            <div class="visit-status-controls">
              <MultiSelect
                class-name="visit-status-select"
                :source="statusOptions"
                :render-option="renderStatusOption"
                :value="statuses"
                placeholder="Status"
                :config="{
                  ...config('Status'),
                  multiSelect: true,
                  selectedDisplay: 'count',
                }"
                @change="
                  (v: unknown) => {
                    statuses = (Array.isArray(v) ? v : [v]).filter(
                      (item): item is Status =>
                        typeof item === 'string' &&
                        visitStatuses.includes(item as Status),
                    );
                    changeFilter();
                  }
                "
              />
            </div>

            <div class="workbench-toolbar-spacer"></div>
            <SearchActionBar
              :value="query"
              aria-label="Search sites"
              placeholder="Site, manager or technician…"
              type="search"
              @value-change="
                (v: string) => {
                  query = v;
                  changeFilter();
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
          </div></template
        >
        <div
          v-else
          class="visit-selection"
          role="region"
          aria-label="Selected sites"
        >
          <div class="visit-selection__summary">
            <strong
              >{{ selectedIds.length }}
              {{ selectedIds.length === 1 ? 'site' : 'sites' }} selected</strong
            ><span>
              • {{ selectedAwaiting.length }} awaiting •
              {{ selectedDue.length }} unbooked</span
            >
          </div>
          <div class="visit-selection__actions">
            <button v-rv-control
              class="rv-btn"
              :disabled="!selectedAwaiting.length"
              @click="confirmSelected"
            >
              Confirm All</button
            ><button v-rv-control
              class="rv-btn"
              :disabled="!selectedDue.length"
              @click="bookDue(selectedDue)"
            >
              Book All</button
            ><button v-rv-control
              class="rv-btn visit-selection__remove"
              @click="dialog = 'remove-sites'"
            >
              Remove</button
            ><button v-rv-control class="rv-btn" @click="clearSelected">Clear</button>
          </div>
        </div>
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
        class="workbench-grid cell-border"
        theme="compact"
        :row-size="51"
        :frame-size="2"
        :columns="columns"
        :plugins="visitPlugins"
        :pagination.prop="pagination"
        :keyed-row-selection.camel.prop="visitKeyedSelection"
        :column-dialog.camel.prop="{
          ...visitColumnDialog,
          theme: dark ? 'dark' : 'light',
        }"
        :data-grid-context-menu.camel.prop="visitColumnMenu"
        :tooltip.prop="visitTooltip"
        :stretch.prop="1"
        style="--revo-grid-header-height: 52px"
        readonly
        hide-attribution
        @pagechange="page = $event.detail.skip"
        @keyedrowselectionchange="
          selectedIds = $event.detail.keys.filter(
            (key: unknown) => typeof key === 'number',
          )
        "
      />
      <div class="product-page-info">{{ pageInfo }}</div>
      <div class="workbench-field product-page-size">
        <span>Rows per page</span
        ><Dropdown
          class-name="rv-select"
          :source="options(['10', '25', '50'])"
          :value="String(pageSize)"
          :config="config('Rows per page')"
          @change="
            (v: unknown) => {
              pageSize = Number(v);
              page = 0;
            }
          "
        />
      </div>
    </div>
    <Teleport v-if="popoverHost && activeVisit && visitSite" :to="popoverHost"
      ><VisitPopover
        :site="visitSite"
        :visit="activeVisit"
        :visits="visits"
        @close="popover?.close()"
        @view="
          popover?.close();
          showSite(visitSite);
        "
        @edit="
          popover?.close();
          bookVisit(undefined, activeVisit);
        "
        @remove="
          popover?.close();
          dialog = 'remove-visit';
        "
        @update="updateVisit"
        @position="popover?.position()"
    /></Teleport>
    <dialog
      ref="dialogElement"
      class="workbench-dialog job-native-dialog"
      :aria-label="
        dialog === 'site'
          ? current?.label
          : dialog === 'edit-site'
            ? current
              ? 'Edit Site'
              : 'Add Site'
            : dialog === 'booking'
              ? editingVisit
                ? 'Edit Visit'
                : 'Book Visit'
              : dialog === 'remove-site'
                ? 'Remove site?'
                : dialog === 'remove-sites'
                  ? 'Remove sites?'
                  : dialog === 'remove-visit'
                    ? activeVisit &&
                      effectiveStatus(activeVisit) === 'Completed'
                      ? 'Delete record?'
                      : 'Cancel visit?'
                    : 'Visits on this day'
      "
      @cancel.prevent="dialog = null"
      @close="!dialogElement?.open && (dialog = null)"
    >
      <button v-rv-control
        v-if="
          dialog === 'site' || dialog === 'edit-site' || dialog === 'booking'
        "
        type="button"
        class="visit-book-close"
        aria-label="Close"
        @click="dialog = null"
      >
        ×
      </button>
      <SiteDetails
        v-if="dialog === 'site' && current"
        :site="current"
        :visits="visits"
        :activities="activities"
        :compact="compact"
        @edit="editSite(current, true)"
        @remove="dialog = 'remove-site'"
        @book="bookVisit($event, undefined, true)"
        @show-visit="showVisit"
      />
      <SiteEditForm
        v-else-if="dialog === 'edit-site'"
        :key="activeId ?? 'new'"
        :site="current"
        :sites="sites"
        :next-id="nextId"
        @save="saveSite"
        @cancel="dialog = null"
        @remove="dialog = 'remove-site'"
      />
      <VisitBookingForm
        v-else-if="dialog === 'booking'"
        :sites="sites"
        :visits="visits"
        :preset="preset"
        :editing="editingVisit"
        :from-view="fromView"
        @save="saveBooking"
        @cancel="dialog = null"
        @back="dialog = 'site'"
      />
      <template v-else-if="dialog === 'remove-site' && current"
        ><h2>Remove site?</h2>
        <p>
          {{ current.label }} and its
          {{ visits.filter((item) => item.kitchen === current!.id).length }}
          visits will leave the plan.
        </p>
        <DialogActionFooter
          class-name="workbench-actions"
          :cancel="{ label: 'Cancel', onClick: () => (dialog = null) }"
          :save="{
            label: 'Remove Site',
            onClick: () => removeSites([current!.id]),
          }"
      /></template>
      <template v-else-if="dialog === 'remove-sites'"
        ><h2>Remove sites?</h2>
        <p>
          {{ selectedIds.length }}
          {{ selectedIds.length === 1 ? 'site' : 'sites' }} and
          {{
            visits.filter((item) => selectedIds.includes(item.kitchen)).length
          }}
          visits will leave the plan.
        </p>
        <DialogActionFooter
          class-name="workbench-actions"
          :cancel="{ label: 'Cancel', onClick: () => (dialog = null) }"
          :save="{
            label: 'Remove Sites',
            onClick: () => removeSites(selectedIds),
          }"
      /></template>
      <template v-else-if="dialog === 'remove-visit' && activeVisit"
        ><h2>
          {{
            effectiveStatus(activeVisit) === 'Completed'
              ? 'Delete record?'
              : 'Cancel visit?'
          }}
        </h2>
        <p>
          {{ services[activeVisit.service].label }} at {{ visitSite?.label }}
        </p>
        <DialogActionFooter
          class-name="workbench-actions"
          :cancel="{ label: 'Cancel', onClick: () => (dialog = null) }"
          :save="{
            label:
              effectiveStatus(activeVisit) === 'Completed'
                ? 'Delete Record'
                : 'Cancel Visit',
            onClick: deleteVisit,
          }"
      /></template>
      <template v-else-if="dialog === 'multiple'"
        ><h2>Visits on this day</h2>
        <button v-rv-control
          v-for="(item, index) in multipleVisits"
          :key="index"
          class="rv-btn"
          @click="
            dialog = null;
            if (multipleAnchor)
              showVisit(
                (item as Visit & { original?: Visit }).original ?? item,
                multipleAnchor,
              );
          "
        >
          {{ services[item.service].label }} · {{ item.status }}
        </button></template
      >
    </dialog>
  </section>
</template>
