<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { dropdownConfig as config } from '../../../../../composables/demo-dropdown';
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';
import {
  CalendarPicker,
  DialogActionFooter,
  Dropdown,
  RadioGroup,
} from '@revolist/ui/vue';
import { PopoverController } from '@revolist/ui/core/popover-controller';
import { isValidIsoDate, startOfMonth } from '@revolist/ui/dates';
import { facilityTechnicians } from '../data/facility-fixtures';
import {
  services,
  visitWindows,
  bookingError,
  serviceStates,
  suggestCrew,
  technicianConflict,
  type Kitchen,
  type Service,
  type Visit,
  type VisitWindow,
} from '../visit-model';
import { visitDate, visitDateLabel, visitWeekday } from '../visit-display';
import { fixedDate } from '../../../shared/workbench-values';
import {
  bookingDay,
  bookingDraftValue,
  createBookingDraft,
  type VisitPreset,
} from '../visit-booking-editor';
const props = defineProps<{
  sites: Kitchen[];
  visits: Visit[];
  preset?: VisitPreset;
  editing?: Visit;
  fromView?: boolean;
}>();
const emit = defineEmits<{ save: [visit: Visit]; cancel: []; back: [] }>();
const draft = ref(
    createBookingDraft(
      props.visits,
      facilityTechnicians,
      props.preset,
      props.editing,
    ),
  ),
  error = ref('');
const calendarDate = computed(() =>
  isValidIsoDate(draft.value.date) ? draft.value.date : undefined,
);
const dateTrigger = ref<HTMLButtonElement>();
const calendarHost = shallowRef<HTMLElement>();
const calendarPopover = new PopoverController();
function openCalendar() {
  if (!dateTrigger.value) return;
  if (calendarPopover.isOpen) {
    calendarPopover.close();
    return;
  }
  const host = document.createElement('div');
  host.className = 'visit-calendar visit-date-popup';
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-label', 'Choose visit date');
  calendarHost.value = host;
  calendarPopover.open({
    anchor: dateTrigger.value,
    content: host,
    appendTo: dateTrigger.value.closest('dialog') ?? document.body,
    onClose: () => {
      calendarHost.value = undefined;
    },
  });
}
function chooseDate(value: string | undefined) {
  if (!value) return;
  setDate(value);
  calendarPopover.close();
  dateTrigger.value?.focus();
}
onBeforeUnmount(() => calendarPopover.destroy());
const site = computed(() =>
  draft.value.kitchen
    ? props.sites.find((item) => item.id === Number(draft.value.kitchen))
    : undefined,
);
const siteOptions = computed(() => [
  { value: '', label: 'Pick a site' },
  ...props.sites.map((item) => ({ value: String(item.id), label: item.label })),
]);
const serviceOptions = computed(() => [
  { value: '', label: site.value ? 'Pick a service' : 'Pick a site first' },
  ...(site.value?.services ?? []).map((key) => ({
    value: key,
    label: services[key].label,
  })),
]);
const crewOptions = computed(() => [
  {
    value: '',
    label: draft.value.service ? 'Pick a technician' : 'Pick a service first',
  },
  ...facilityTechnicians
    .filter((person) => person.service === draft.value.service)
    .map((person) => ({ value: person.name, label: person.name })),
]);
const windows = Object.entries(visitWindows).map(([value, label]) => ({
  value,
  label,
}));
const statuses = [
  { value: 'Awaiting', label: 'Awaiting' },
  { value: 'Booked', label: 'Confirmed' },
];
function suggest() {
  if (!draft.value.service) return;
  const proposal = suggestCrew(
    draft.value.service,
    draft.value.date ? bookingDay(draft.value.date) : 4,
    props.visits,
    facilityTechnicians,
  );
  draft.value.crew = proposal.crew;
  draft.value.window = proposal.window;
}
function setSite(value: unknown) {
  if (typeof value !== 'string') return;
  draft.value.kitchen = value;
  draft.value.service = '';
  draft.value.crew = '';
  error.value = '';
}
function setService(value: unknown) {
  if (typeof value !== 'string') return;
  draft.value.service = value as Service | '';
  suggest();
  error.value = '';
}
function setDate(value: string) {
  draft.value.date = value;
  suggest();
  error.value = '';
}
const state = computed(() =>
  site.value && draft.value.service
    ? serviceStates(site.value, props.visits).find(
        (item) => item.service === draft.value.service,
      )
    : undefined,
);
const availability = computed(() => {
  if (!draft.value.crew || !draft.value.date || !draft.value.window)
    return 'Select a date, time and technician to check availability.';
  const clash = technicianConflict(
    draft.value.crew,
    bookingDay(draft.value.date),
    draft.value.window,
    props.visits,
    props.editing,
  );
  const place = props.sites.find((item) => item.id === clash?.kitchen)?.label;
  const phrase =
    draft.value.window === 'afternoon'
      ? 'in the afternoon'
      : visitWindows[draft.value.window].toLowerCase();
  return clash
    ? `${draft.value.crew} is already booked at ${place ?? 'another site'} ${phrase}.`
    : `${draft.value.crew} is available ${phrase} on ${visitDateLabel.format(fixedDate(bookingDay(draft.value.date)))}.`;
});
function dateDisabled(value: string) {
  const day = bookingDay(value);
  return (
    day < 4 ||
    (!!site.value &&
      props.visits.some(
        (item) =>
          item !== props.editing &&
          item.kitchen === site.value?.id &&
          item.day === day,
      ))
  );
}
function submit() {
  if (!draft.value.kitchen) {
    error.value = 'Pick the site to visit.';
    return;
  }
  const value = bookingDraftValue(draft.value);
  const problem = bookingError(
    value,
    props.sites,
    props.visits,
    facilityTechnicians,
    props.editing,
  );
  if (problem) {
    error.value = problem;
    return;
  }
  emit('save', value);
}
</script>
<template>
  <form @submit.prevent="submit">
    <h2>{{ editing ? 'Edit Visit' : 'Book Visit' }}</h2>
    <div class="visit-book-editor visit-book-editor--visit">
      <p class="visit-book-description">
        {{
          site
            ? draft.service
              ? `${services[draft.service].label} at ${site.label}`
              : site.label
            : 'One visit a day per site.'
        }}
      </p>
      <div class="visit-book-row">
        <div class="workbench-field">
          <span>Site</span
          ><Dropdown
            class-name="rv-select"
            :trigger-attributes="{ 'aria-required': 'true' }"
            :source="siteOptions"
            :value="draft.kitchen"
            :disabled="!!editing"
            :config="config('Site')"
            @change="setSite"
          />
        </div>
        <div class="workbench-field">
          <span>Service</span
          ><Dropdown
            class-name="rv-select"
            :trigger-attributes="{ 'aria-required': 'true' }"
            :source="serviceOptions"
            :value="draft.service"
            :disabled="!site"
            :config="config('Service')"
            @change="setService"
          />
        </div>
      </div>
      <div class="visit-book-row">
        <div class="workbench-field">
          <span>Date</span
          ><button v-rv-control
            ref="dateTrigger"
            type="button"
            class="visit-book-date-trigger"
            :class="{ empty: !draft.date }"
            data-icon="calendar-add"
            aria-label="Visit date"
            aria-describedby="visit-date-description"
            aria-haspopup="dialog"
            @click="openCalendar"
          >
            {{
              draft.date
                ? visitDateLabel.format(fixedDate(bookingDay(draft.date)))
                : 'Pick a day'
            }}
          </button>
          <span id="visit-date-description" class="visit-date-description">{{
            draft.date
              ? `Selected ${visitDateLabel.format(fixedDate(bookingDay(draft.date)))}`
              : 'No date selected'
          }}</span>
          <Teleport v-if="calendarHost" :to="calendarHost"
            ><CalendarPicker
              :selected="calendarDate"
              :default-month="startOfMonth(calendarDate ?? visitDate(4))"
              :reference-date="visitDate(4)"
              :week-starts-on="0"
              :show-outside-days="true"
              :fixed-weeks="false"
              :enable-year-view="false"
              :is-date-disabled="dateDisabled"
              @selection-change="chooseDate"
          /></Teleport>
          <small v-if="state" class="visit-book-help"
            >Due {{ visitWeekday.format(fixedDate(state.due)) }},
            {{ visitDateLabel.format(fixedDate(state.due)) }}</small
          >
        </div>
        <div class="workbench-field">
          <span>Time</span
          ><Dropdown
            class-name="rv-select"
            :source="windows"
            :value="draft.window"
            :config="config('Time')"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') draft.window = v as VisitWindow;
              }
            "
          />
        </div>
      </div>
      <div class="workbench-field">
        <span>Technician</span
        ><Dropdown
          class-name="rv-select"
          :trigger-attributes="{ 'aria-required': 'true' }"
          :source="crewOptions"
          :value="draft.crew"
          :disabled="!draft.service"
          :config="config('Technician')"
          @change="
            (v: unknown) => {
              if (typeof v === 'string') draft.crew = v;
            }
          "
        /><small v-if="draft.service" class="visit-book-help"
          >Only crews certified for
          {{ services[draft.service].label.toLowerCase() }}</small
        >
      </div>
      <p class="visit-book-availability" role="status" aria-live="polite">
        {{ availability }}
      </p>
      <RadioGroup
        label="Status"
        name="visit-status"
        class-name="visit-book-status"
        :value="draft.status"
        :options="statuses"
        @change="
          (v: string | number) => {
            if (v === 'Awaiting' || v === 'Booked') draft.status = v;
          }
        "
      /><small class="visit-book-help"
        >Confirmed once the vendor has said yes to the day</small
      ><label class="workbench-field"
        ><span>Notes for the Crew</span
        ><textarea v-rv-control
          v-model="draft.notes"
          aria-label="Notes for the Crew"
          placeholder="Access, parking, who to ask for"
          maxlength="160"
        ></textarea>
      </label>
      <p v-if="error" class="visit-book-error" role="alert">{{ error }}</p>
    </div>
    <button v-rv-control v-if="fromView" type="button" class="rv-btn" @click="emit('back')">
      Back</button
    ><DialogActionFooter
      class-name="workbench-actions"
      :cancel="{ label: 'Cancel', onClick: () => emit('cancel') }"
      :save="{ label: editing ? 'Save Changes' : 'Book Visit' }"
    />
  </form>
</template>
