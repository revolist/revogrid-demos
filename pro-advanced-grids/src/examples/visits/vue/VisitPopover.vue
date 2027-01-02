<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { computed, nextTick, ref, watch } from 'vue';
import { CalendarPicker, Menu, MenuItem } from '@revolist/ui/vue';
import { startOfMonth, type ISODateString } from '@revolist/ui/dates';
import { fixedDate } from '../../../shared/workbench-values';
import {
  services,
  serviceStates,
  effectiveStatus,
  visitWindows,
  type Kitchen,
  type Visit,
} from '../visit-model';
import {
  formatVisitWeekday,
  visitDate,
  visitDateLabel,
  visitWeekday,
} from '../visit-display';
import { bookingDay } from '../visit-booking-editor';
import { visitVendors } from '../visit-vendors';
const props = defineProps<{ site: Kitchen; visit: Visit; visits: Visit[] }>();
const emit = defineEmits<{
  close: [];
  view: [];
  edit: [];
  remove: [];
  position: [];
  update: [change: Partial<Visit>, message: string];
}>();
const mode = ref<'body' | 'move' | 'signoff'>('body'),
  selected = ref(visitDate(props.visit.day)),
  report = ref('');
const menuTrigger = ref<HTMLElement>();
const menuElement = ref<HTMLDetailsElement>();
function closeMenu() {
  if (menuElement.value) menuElement.value.open = false;
  menuTrigger.value?.focus();
}
watch(mode, async () => {
  await nextTick();
  requestAnimationFrame(() => emit('position'));
});
const effective = computed(() => effectiveStatus(props.visit));
const state = computed(() =>
  serviceStates(props.site, props.visits).find(
    (item) => item.service === props.visit.service,
  ),
);
const vendor = computed(() => visitVendors[props.visit.service]);
const fullDate = (day: number) =>
  `${visitWeekday.format(fixedDate(day))}, ${visitDateLabel.format(fixedDate(day))}`;
const cycle = computed(() => {
  const current = state.value;
  if (!current) return '';
  const delta = props.visit.day - current.due;
  return effective.value === 'Completed'
    ? `Every ${services[props.visit.service][props.site.volume]} days`
    : effective.value === 'Missed'
      ? `Was due ${visitDateLabel.format(fixedDate(current.due))}`
      : delta > 0
        ? `${delta} ${delta === 1 ? 'day' : 'days'} after due ${visitDateLabel.format(fixedDate(current.due))}`
        : `Covers due ${visitDateLabel.format(fixedDate(current.due))}`;
});
function open(next: 'move' | 'signoff') {
  mode.value = next;
  selected.value = visitDate(
    next === 'move' ? props.visit.day : Math.min(props.visit.day, 4),
  );
}
function disabled(date: string) {
  const day = bookingDay(date);
  return (
    (mode.value === 'move' ? day < 4 : day > 4) ||
    props.visits.some(
      (item) =>
        item !== props.visit &&
        item.kitchen === props.visit.kitchen &&
        item.day === day,
    )
  );
}
function select(date: ISODateString | undefined) {
  if (!date) return;
  selected.value = date;
  if (mode.value === 'move') {
    const day = bookingDay(date);
    if (day === props.visit.day) emit('close');
    else
      emit(
        'update',
        { day, status: 'Awaiting' },
        `Visit moved. ${services[props.visit.service].label} awaits its vendor's confirmation.`,
      );
  }
}
function signOff() {
  emit(
    'update',
    {
      day: bookingDay(selected.value),
      status: 'Completed',
      report: report.value.trim(),
    },
    `${services[props.visit.service].label} signed off.`,
  );
}
</script>
<template>
  <div v-if="mode === 'body'" class="visit-popover__body">
    <div class="visit-popover__header">
      <div class="visit-popover__title">
        <strong>{{ services[visit.service].label }}</strong
        ><small>{{ site.label }}</small>
      </div>
      <span
        :class="`visit-popover__badge visit-popover__badge--${effective.toLowerCase()}`"
        >{{
          effective === 'Booked'
            ? 'Confirmed'
            : effective === 'Completed'
              ? 'Done'
              : effective
        }}</span
      >
      <details ref="menuElement" class="visit-popover__menu">
        <summary v-rv-control
          ref="menuTrigger"
          aria-label="More visit actions"
          role="button"
          aria-haspopup="menu"
        >
          ⋯
        </summary>
        <div class="visit-popover__menu-items">
          <Menu label="Visit actions" @close="closeMenu">
            <MenuItem @click="() => emit('view')">View Site</MenuItem>
            <MenuItem
              v-if="effective !== 'Completed'"
              @click="() => emit('edit')"
              >Edit Visit</MenuItem
            >
            <MenuItem @click="() => emit('remove')">{{
              effective === 'Completed' ? 'Delete Record' : 'Cancel Visit'
            }}</MenuItem>
          </Menu>
        </div>
      </details>
    </div>
    <dl class="visit-popover__rows">
      <dt>Date</dt>
      <dd>{{ fullDate(visit.day) }}</dd>
      <dt>Time</dt>
      <dd>{{ visitWindows[visit.window ?? 'opening'] }}</dd>
      <dt>Crew</dt>
      <dd class="visit-popover__crew">
        <span class="visit-popover__avatar" aria-hidden="true">{{
          visit.crew
            ? visit.crew
                .split(' ')
                .map((part) => part[0])
                .join('')
                .slice(0, 2)
            : '?'
        }}</span
        ><span
          ><span>{{ visit.crew || 'Unassigned' }}</span
          ><small>{{ vendor[0] }}</small></span
        >
      </dd>
      <dt>Contact</dt>
      <dd class="visit-popover__contact-row">
        <a
          class="visit-popover__contact"
          :href="`tel:${vendor[1].replace(/[^+0-9]/g, '')}`"
          >{{ vendor[1] }}</a
        ><a
          class="visit-popover__contact visit-popover__email"
          :href="`mailto:${vendor[2]}?subject=${encodeURIComponent(`${services[visit.service].label} at ${site.label}, ${fullDate(visit.day)}`)}`"
          :aria-label="`Email ${vendor[0]}`"
        ></a>
      </dd>
      <template v-if="visit.report"
        ><dt>Report</dt>
        <dd>{{ visit.report }}</dd></template
      ><template v-if="state"
        ><dt>Cycle</dt>
        <dd :class="{ 'visit-popover__overdue': effective === 'Missed' }">
          {{ cycle }}
        </dd></template
      ><template v-if="visit.notes"
        ><dt>Notes</dt>
        <dd>{{ visit.notes }}</dd></template
      >
    </dl>
    <div v-if="effective !== 'Completed'" class="visit-popover__actions">
      <button v-rv-control class="rv-btn" data-visit-icon="calendar" @click="open('move')">
        Reschedule</button
      ><button v-rv-control
        v-if="effective === 'Awaiting'"
        class="rv-btn rv-btn-primary primary"
        @click="emit('update', { status: 'Booked' }, 'Visit confirmed.')"
      >
        Confirm</button
      ><button v-rv-control
        v-else-if="effective === 'Missed' || visit.day <= 4"
        class="rv-btn rv-btn-primary primary"
        data-visit-icon="check"
        @click="open('signoff')"
      >
        Mark Done
      </button>
    </div>
  </div>
  <form
    v-else
    :class="`visit-popover__form visit-calendar-form visit-calendar-form--${mode}`"
    role="dialog"
    :aria-label="mode === 'move' ? 'Move Visit' : 'Sign Off Visit'"
    @submit.prevent="signOff"
  >
    <strong>{{ mode === 'move' ? 'Move Visit' : 'Sign Off Visit' }}</strong
    ><small>{{
      mode === 'move'
        ? `${services[visit.service].label} is due ${state ? visitDateLabel.format(fixedDate(state.due)) : 'today'}, the underlined day`
        : `${services[visit.service].label}, on the day the crew came`
    }}</small>
    <div class="visit-calendar">
      <CalendarPicker
        :selected="selected"
        :default-month="startOfMonth(selected)"
        :reference-date="visitDate(4)"
        :week-starts-on="0"
        :show-outside-days="true"
        :fixed-weeks="false"
        :enable-year-view="false"
        :format-weekday="formatVisitWeekday"
        :is-date-disabled="disabled"
        :day-class-name="
          (date: string) =>
            mode === 'move' && state && date === visitDate(state.due)
              ? 'visit-calendar__due'
              : undefined
        "
        @selection-change="select"
      />
    </div>
    <label v-if="mode === 'signoff'" class="workbench-field"
      ><span>Report No.</span
      ><input v-rv-control
        v-model="report"
        class="rv-control"
        aria-label="Report No."
        maxlength="24"
        placeholder="Job sheet or certificate"
    /></label>
    <div class="visit-popover__actions">
      <button v-rv-control type="button" class="rv-btn" @click="mode = 'body'">Back</button
      ><button v-rv-control
        v-if="mode === 'signoff'"
        type="submit"
        class="rv-btn rv-btn-primary primary"
        data-visit-icon="check"
      >
        Sign Off
      </button>
    </div>
  </form>
</template>
