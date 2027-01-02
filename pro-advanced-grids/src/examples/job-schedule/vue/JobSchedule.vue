<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  toRaw,
  watch,
} from 'vue';
import {
  ActionBar,
  Dropdown,
  SearchActionBar,
  Toaster,
} from '@revolist/ui/vue';
import '@revolist/ui/styles.scss';
import { createToaster } from '@revolist/ui/toaster';
import '../../../../../composables/clickup-theme.scss';
import '../../../../../composables/demo-palette.scss';
import { applyDemoChartColors } from '../../../../../composables/demo-colors';
import { observeCurrentTheme } from '../../../../../composables/useRandomData';
import plusIcon from '@fortawesome/fontawesome-free/svgs/solid/plus.svg?raw';
import RevoGrid from '@revolist/vue3-datagrid';
import {
  ColumnDialogPlugin,
  type ColumnDialogConfig,
  KeyedRowSelectionPlugin,
  GridPopoverPlugin,
} from '@revolist/revogrid-pro';
import { parseIsoDate } from '@revolist/ui/dates';
import { initialJobs, crewMembers, type Job } from '../data/job-schedule-data';
import { makeJobScheduleColumns } from '../job-schedule-columns';
import JobScheduleEditForm from './JobScheduleEditForm.vue';
import JobScheduleSlideForm from './JobScheduleSlideForm.vue';
import JobScheduleDetails from './JobScheduleDetails.vue';
import JobScheduleDayPopover from './JobScheduleDayPopover.vue';
import JobScheduleMenu from './JobScheduleMenu.vue';
import {
  jobSchedulePlugins,
  jobScheduleKeyedSelection,
  jobScheduleTooltip,
  jobScheduleColumnDialog,
  jobScheduleColumnMenu,
  jobSchedulePageSize,
  jobSchedulePagination,
  jobScheduleSelectionColumn,
  jobTypes,
  jobStatuses,
} from '../job-schedule-config';
import {
  crewLoad,
  filterJobs,
  planJobDays,
  scheduleDayText,
  selectedFutureHours,
  canSlideJobs,
  type JobDraft,
  type ScheduleChange,
} from '../job-schedule-model';
import '../../../styles/workbench.scss';
import '../styles/job-schedule-framework.scss';
import '@revolist/revogrid-pro/styles.css';

const props = withDefaults(
  defineProps<{ headerSlots?: boolean; headerTitle?: string }>(),
  { headerSlots: false },
);
const emit = defineEmits<{
  headerSlotsReady: [slots: { titleSuffix: HTMLElement; actions: HTMLElement }];
}>();
const root = ref<HTMLElement>();
const isDark = ref(false);
let stopThemeObservation: (() => void) | undefined;
const columnDialog = computed<ColumnDialogConfig>(() => ({
  ...jobScheduleColumnDialog,
  theme: isDark.value ? 'dark' : 'light',
}));
const titleSuffix = ref<HTMLElement>();
const headerActions = ref<HTMLElement>();
onMounted(() => {
  if (root.value) applyDemoChartColors(root.value);
  stopThemeObservation = observeCurrentTheme((dark) => {
    isDark.value = dark;
  });
  if (props.headerSlots && titleSuffix.value && headerActions.value)
    emit('headerSlotsReady', {
      titleSuffix: titleSuffix.value,
      actions: headerActions.value,
    });
});

// The scenario owns its state and interactions; the shared files contain only
// fixture data, scheduling calculations and public RevoGrid column metadata.
const jobs = ref<Job[]>(structuredClone(initialJobs));
const firstDay = ref(7);
const query = ref('');
const typeOptions = ['All Types', ...jobTypes].map((value) => ({
  value,
  label: value,
}));
const statusOptions = ['All Jobs', ...jobStatuses].map((value) => ({
  value,
  label: value,
}));
const typeDropdownConfig = dropdownConfig('Job type');
const statusDropdownConfig = dropdownConfig('Show jobs');
const type = ref('All Types');
const status = ref('All Jobs');
const page = ref(0);
const selectedIds = ref<number[]>([]);
const gridRef = ref<{ $el?: HTMLRevoGridElement } | HTMLRevoGridElement | null>(
  null,
);
const columnsButton = ref<HTMLButtonElement>();
const dialogElement = ref<HTMLDialogElement>();
let returnFocus: HTMLElement | null = null;
const dialog = ref<'details' | 'crew' | 'edit' | 'slide' | null>(null);
const popoverHost = ref<HTMLElement>();
const popoverKind = ref<'day' | 'menu'>();
let popoverPlugin: GridPopoverPlugin | undefined;
let popoverRequest = 0;
let menuAnchor: HTMLElement | undefined;
const activeJob = ref<Job>();
const activeDay = ref(0);
const slideJobIds = ref<number[]>([]);
const toaster = createToaster();

const filtered = computed(() =>
  filterJobs(
    jobs.value,
    type.value,
    status.value,
    query.value.trim().toLowerCase(),
  ),
);
const pageSize = jobSchedulePageSize;
const visible = computed(() =>
  filtered.value
    .slice(page.value * pageSize, (page.value + 1) * pageSize)
    .map((job) => ({
      ...job,
      days: Object.fromEntries(
        Object.entries(job.days).map(([day, entry]) => [day, { ...entry }]),
      ),
    })),
);
const pagination = computed(() =>
  jobSchedulePagination(filtered.value.length, page.value),
);
const pinned = computed(() => [
  crewLoad(jobs.value, crewMembers.length, firstDay.value),
]);
const selected = computed(() =>
  jobs.value.filter((job) => selectedIds.value.includes(job.id)),
);
const slideJobs = computed(() =>
  jobs.value.filter((job) => slideJobIds.value.includes(job.id)),
);
const selectedHours = computed(() => selectedFutureHours(selected.value));
const canSlideSelected = computed(() => canSlideJobs(selected.value));
const selectionActions = computed(() => [
  { id: 'slide', label: 'Slide', disabled: !canSlideSelected.value },
  { id: 'delete', label: 'Delete', variant: 'danger' as const },
  { id: 'clear', label: 'Clear' },
]);
function selectionAction(id: string) {
  if (id === 'slide') startSlide(selected.value);
  else if (id === 'delete') deleteJobs(selected.value);
  else if (id === 'clear') void clearSelection();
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
onBeforeUnmount(() => {
  stopThemeObservation?.();
  popoverRequest++;
  popoverPlugin?.close();
  toaster.dismiss();
  if (dialogElement.value?.open) dialogElement.value.close();
});
watch([query, type, status], () => {
  page.value = 0;
});
watch(filtered, (rows) => {
  page.value = Math.min(
    page.value,
    Math.max(0, Math.ceil(rows.length / pageSize) - 1),
  );
});

async function openPopover(
  anchor: HTMLElement,
  kind: 'day' | 'menu',
  label: string,
) {
  const request = ++popoverRequest;
  // Let the search input finish its blur/scroll before opening a scroll-sensitive popover.
  await new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
  const plugin = (await grid()?.getPlugins())?.find(
    (item) => item instanceof GridPopoverPlugin,
  );
  if (request !== popoverRequest || !plugin || !anchor.isConnected) return;
  plugin.close();
  const host = document.createElement('div');
  popoverPlugin = plugin;
  popoverKind.value = kind;
  popoverHost.value = host;
  plugin.open(anchor, {
    label,
    content: host,
    align: kind === 'menu' ? 'end' : 'start',
    className:
      kind === 'menu'
        ? 'job-schedule__menu-shell'
        : 'job-schedule__popover-shell',
    cleanup: () => {
      if (popoverHost.value === host) {
        popoverHost.value = undefined;
        popoverKind.value = undefined;
      }
    },
  });
}
function closePopover(restoreFocus = false) {
  popoverRequest++;
  popoverPlugin?.close(restoreFocus);
}
function openDay(job: Job, day: number, anchor: HTMLElement) {
  activeJob.value = jobs.value.find((item) => item.id === job.id);
  if (!activeJob.value) return;
  activeDay.value = day;
  void openPopover(anchor, 'day', `Crew day for ${job.label}`);
}
function menuAction(
  action: 'day' | 'slide' | 'status' | 'view' | 'edit' | 'delete',
) {
  const job = activeJob.value;
  if (!job) return;
  if (action === 'day' && menuAnchor)
    openDay(job, firstDay.value + 8, menuAnchor);
  else if (action === 'slide') startSlide([job]);
  else if (action === 'status') toggleStatus(job);
  else if (action === 'view') showJob(job);
  else if (action === 'edit') editJob(job);
  else if (action === 'delete') deleteJobs([job]);
}
function showJob(job: Job) {
  activeJob.value = jobs.value.find((item) => item.id === job.id);
  if (!activeJob.value) return;
  closePopover();
  dialog.value = 'details';
}
function openMenu(job: Job, anchor: HTMLElement) {
  activeJob.value = jobs.value.find((item) => item.id === job.id);
  if (!activeJob.value) return;
  menuAnchor = anchor;
  void openPopover(anchor, 'menu', `Job menu for ${job.label}`);
}
const columns = computed(() => [
  jobScheduleSelectionColumn,
  ...makeJobScheduleColumns(firstDay.value, {
    openDay,
    openJobMenu: openMenu,
    showCrewLoad: () => {
      dialog.value = 'crew';
    },
    showJob,
  }),
]);
function grid() {
  const instance = gridRef.value;
  return (instance && '$el' in instance ? instance.$el : instance) as
    HTMLRevoGridElement | undefined;
}
async function clearSelection() {
  const instance = grid();
  const plugin = (await instance?.getPlugins())?.find(
    (item) => item instanceof KeyedRowSelectionPlugin,
  );
  plugin?.clear();
  selectedIds.value = [];
}
function notice(text: string, action?: () => void) {
  toaster.show({
    title: text,
    tone: 'success',
    ...(action ? { action: { label: 'Undo', onClick: action } } : {}),
  });
}
function editJob(job?: Job) {
  closePopover();
  activeJob.value = job;
  dialog.value = 'edit';
}
function saveJob(values: JobDraft) {
  if (
    !values.event.trim() ||
    !values.street.trim() ||
    (!activeJob.value && !values.town.trim())
  )
    return;
  let job = activeJob.value;
  const editing = !!job;
  if (!job) {
    job = {
      id: Math.max(-1, ...jobs.value.map((item) => item.id)) + 1,
      label: '',
      type: values.type,
      status: 'Not Started',
      lead: '',
      street: '',
      finish: '',
      due: '',
      days: {},
    };
    jobs.value.push(job);
  }
  job.label = `${values.event.trim()} ${values.type}`;
  job.type = values.type;
  job.lead = values.lead;
  job.street = values.street;
  job.phone = values.phone.trim();
  job.town = values.town.trim();
  if (values.due) {
    job.dueDate = values.due;
    job.due = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(parseIsoDate(values.due));
  } else if (job.dueDate) {
    job.dueDate = undefined;
    job.due = job.finish;
  }
  if (!editing)
    Object.assign(job, planJobDays(job.type, values.start, values.due));
  dialog.value = null;
  notice(editing ? 'Job updated.' : 'Job added.');
}
function saveDay(hours: number, remove = false) {
  const job = activeJob.value;
  if (!job) return;
  if (remove) delete job.days[activeDay.value];
  else if (Number.isFinite(hours) && hours >= 1 && hours <= 24) {
    const entry = job.days[activeDay.value];
    job.days[activeDay.value] = {
      ...entry,
      kind: entry?.kind ?? (activeDay.value < 15 ? 'done' : 'planned'),
      hours,
    };
  } else return;
  closePopover();
}
function startSlide(items: Job[]) {
  closePopover();
  slideJobIds.value = items.map((item) => item.id);
  dialog.value = 'slide';
}
function applySlide(changes: ScheduleChange[]) {
  const previous = changes.map(({ job }) => ({
    job,
    days: structuredClone(toRaw(job.days)),
    finish: job.finish,
  }));
  for (const change of changes) {
    change.job.days = Object.fromEntries(change.next);
    change.job.finish = change.finish;
  }
  const count = changes.length;
  void clearSelection();
  dialog.value = null;
  notice(`${count} ${count === 1 ? 'job' : 'jobs'} rescheduled.`, () => {
    for (const item of previous) {
      item.job.days = item.days;
      item.job.finish = item.finish;
    }
  });
}
function deleteJobs(items: Job[]) {
  closePopover();
  const removed = jobs.value.flatMap((job, index) =>
    items.includes(job) ? [{ job, index }] : [],
  );
  for (const { index } of [...removed].reverse()) jobs.value.splice(index, 1);
  void clearSelection();
  dialog.value = null;
  notice(
    `${removed.length} ${removed.length === 1 ? 'job' : 'jobs'} deleted.`,
    () => {
      for (const { job, index } of removed)
        jobs.value.splice(Math.min(index, jobs.value.length), 0, job);
    },
  );
}
function toggleStatus(job: Job) {
  closePopover();
  const previous = job.status;
  job.status = previous === 'On Hold' ? 'On Track' : 'On Hold';
  dialog.value = null;
  notice('Job status updated.', () => {
    job.status = previous;
  });
}
async function showColumns() {
  const plugin = (await grid()?.getPlugins())?.find(
    (item) => item instanceof ColumnDialogPlugin,
  );
  if (columnsButton.value) plugin?.toggle(columnsButton.value);
}
</script>

<template>
  <section ref="root" class="demo-shell workbench workbench--job-schedule">
    <header class="demo-shell__heading workbench-heading">
      <div>
        <div class="workbench-header-title-row">
          <h1>{{ headerTitle ?? 'Crew Timesheets' }}</h1>
          <span
            v-if="headerSlots"
            ref="titleSuffix"
            class="workbench-header-title-suffix"
          ></span>
        </div>
        <p>
          {{ scheduleDayText(firstDay) }} to
          {{ scheduleDayText(firstDay + 25) }} · {{ filtered.length }} jobs ·
          {{ crewMembers.length }} crew members
        </p>
      </div>
      <div
        v-if="headerSlots"
        ref="headerActions"
        class="workbench-header-host-actions"
      ></div>
      <button v-rv-control
        class="demo-shell__add rv-btn rv-btn-primary"
        aria-label="Add Job"
        @click="editJob()"
        v-html="plusIcon"
      ></button>
    </header>
    <div class="demo-shell__body">
      <div v-if="!selected.length" class="workbench-toolbar">
        <div class="job-toolbar-select">
          <Dropdown
            class-name="rv-select"
            :source="typeOptions"
            :value="type"
            :config="typeDropdownConfig"
            @change="
              (value: unknown) => {
                if (typeof value === 'string') type = value;
              }
            "
          />
        </div>
        <div class="job-toolbar-select">
          <Dropdown
            class-name="rv-select"
            :source="statusOptions"
            :value="status"
            :config="statusDropdownConfig"
            @change="
              (value: unknown) => {
                if (typeof value === 'string') status = value;
              }
            "
          />
        </div>
        <div class="job-schedule__weeks" role="group" aria-label="Weeks">
          <button v-rv-control
            class="rv-btn"
            aria-label="Earlier week"
            @click="firstDay -= 7"
          >
            ‹
          </button>
          <button v-rv-control
            class="rv-btn"
            :disabled="firstDay === 7"
            @click="firstDay = 7"
          >
            Today
          </button>
          <button v-rv-control class="rv-btn" aria-label="Later week" @click="firstDay += 7">
            ›
          </button>
        </div>
        <div class="workbench-toolbar-spacer"></div>
        <SearchActionBar
          :value="query"
          aria-label="Event, venue or crew…"
          placeholder="Event, venue or crew…"
          type="search"
          @value-change="
            (value: string) => {
              query = value;
            }
          "
        >
          <template #actions>
            <button v-rv-control
              ref="columnsButton"
              class="rv-btn workbench-icon"
              @click="showColumns"
              aria-label="Columns"
              data-icon="columns"
            >
              Columns
            </button>
          </template>
        </SearchActionBar>
      </div>
      <ActionBar
        v-else
        label="Selected jobs"
        :count="selected.length"
        :selection-label="`${selected.length} ${selected.length === 1 ? 'job' : 'jobs'} selected  •  ${selectedHours}h of crew time ahead`"
        :positioning="{ mode: 'inline' }"
        :actions="selectionActions"
        @action="selectionAction"
        @open-change="
          (open: boolean) => {
            if (!open) void clearSelection();
          }
        "
      />
      <Toaster :toaster="toaster" position="top-center" :visible-count="3" />
      <RevoGrid
        ref="gridRef"
        class="workbench-grid cell-border"
        theme="compact"
        :row-size="50"
        :frame-size="2"
        :columns="columns"
        :source="visible"
        :pinned-top-source="pinned"
        :plugins="jobSchedulePlugins"
        :pagination.prop="pagination"
        :keyed-row-selection.camel.prop="jobScheduleKeyedSelection"
        :tooltip.prop="jobScheduleTooltip"
        :column-dialog.camel.prop="columnDialog"
        :data-grid-context-menu.camel.prop="jobScheduleColumnMenu"
        :additional-data="{ stretch: 1 }"
        style="--revo-grid-header-height: 41px"
        readonly
        hide-attribution
        @pagechange="page = $event.detail.skip"
        @keyedrowselectionchange="
          selectedIds = $event.detail.keys.filter(
            (key: unknown) => typeof key === 'number',
          )
        "
      />
    </div>
    <Teleport v-if="popoverHost && activeJob" :to="popoverHost">
      <JobScheduleDayPopover
        v-if="popoverKind === 'day'"
        :job="activeJob"
        :day="activeDay"
        @save="saveDay"
        @remove="saveDay(0, true)"
      />
      <JobScheduleMenu
        v-else
        :job="activeJob"
        @action="menuAction"
        @close="closePopover(true)"
      />
    </Teleport>
    <dialog
      ref="dialogElement"
      class="workbench-dialog job-native-dialog"
      :aria-label="
        dialog === 'edit'
          ? activeJob
            ? 'Edit Job'
            : 'Add Job'
          : dialog === 'slide'
            ? 'Slide Schedule'
            : dialog === 'crew'
              ? 'Crew Load'
              : activeJob?.label
      "
      @cancel.prevent="dialog = null"
      @close="dialog = null"
    >
      <JobScheduleDetails
        v-if="dialog === 'details' || dialog === 'crew'"
        :job="dialog === 'details' ? activeJob : undefined"
        :jobs="jobs"
        :first-day="firstDay"
        @edit="editJob"
        @close="dialog = null"
      />
      <JobScheduleEditForm
        v-else-if="dialog === 'edit'"
        :job="activeJob"
        @save="saveJob"
        @cancel="dialog = null"
      />
      <JobScheduleSlideForm
        v-else-if="dialog === 'slide'"
        :jobs="jobs"
        :selected="slideJobs"
        @apply="applySlide"
        @cancel="dialog = null"
      />
    </dialog>
  </section>
</template>
