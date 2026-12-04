<script setup lang="ts">
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { computed, ref } from 'vue';
import {
  DateTimeField,
  DialogActionFooter,
  Dropdown,
  NumberStepper,
} from '@revolist/ui/vue';
import type { Job } from '../data/job-schedule-data';
import { slideReasons } from '../job-schedule-config';
import {
  calculateScheduleChanges,
  hasScheduleDoubleBooking,
  scheduleCapacityChanges,
  scheduleDayText,
  type ScheduleChange,
} from '../job-schedule-model';

const props = defineProps<{ jobs: Job[]; selected: Job[] }>();
const emit = defineEmits<{ apply: [changes: ScheduleChange[]]; cancel: [] }>();
const from = ref('2026-10-27');
const amount = ref(1);
const reason = ref('Schedule adjustment');
const reasons = slideReasons.map((value) => ({ value, label: value }));
const reasonConfig = dropdownConfig('Reason');
const cancel = { label: 'Cancel', onClick: () => emit('cancel') };
const changes = computed(() =>
  calculateScheduleChanges(props.selected, from.value, amount.value),
);
const capacity = computed(() =>
  changes.value ? scheduleCapacityChanges(props.jobs, changes.value) : [],
);
const warning = computed(() => {
  if (!changes.value)
    return 'Choose a start date and a non-zero workday adjustment.';
  if (changes.value.some((change) => change.collision))
    return 'A moved entry overlaps an existing entry on the same job.';
  if (hasScheduleDoubleBooking(props.jobs, changes.value))
    return 'Crew booked twice: check the affected days after the slide.';
  return '';
});
function submit() {
  if (changes.value && !changes.value.some((change) => change.collision))
    emit('apply', changes.value);
}
function setReason(value: unknown) {
  if (typeof value === 'string') reason.value = value;
}
</script>

<template>
  <form @submit.prevent="submit">
    <h2>Slide Schedule</h2>
    <p>
      {{
        selected.length === 1
          ? selected[0].label
          : `${selected.length} jobs selected`
      }}
    </p>
    <label class="workbench-field"
      ><span>From</span>
      <DateTimeField
        aria-label="From"
        :value="from"
        :picker="{ text: { chooseDate: 'Choose From' } }"
        @value-change="
          (value: string) => {
            from = value;
          }
        "
      />
    </label>
    <NumberStepper
      :value="amount"
      :min="-60"
      :max="60"
      label="Workdays"
      decrease-label="Decrease workdays"
      increase-label="Increase workdays"
      @change="
        (value: number) => {
          amount = value;
        }
      "
    />
    <small>Below 0 pulls the work in</small>
    <div class="workbench-field">
      <span>Reason</span
      ><Dropdown
        class-name="rv-select"
        :source="reasons"
        :value="reason"
        :config="reasonConfig"
        @change="setReason"
      />
    </div>
    <small>What moves</small>
    <div class="job-slide__preview">
      <p v-for="item in changes" :key="item.job.id">
        {{ item.job.label }} · Finish {{ item.job.finish }} to {{ item.finish }}
      </p>
      <table v-if="capacity.length" class="job-slide__capacity">
        <caption>
          Crew hours across all jobs
        </caption>
        <thead>
          <tr>
            <th>Day</th>
            <th>Current</th>
            <th>Proposed</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in capacity" :key="item.day">
            <th>{{ scheduleDayText(item.day) }}</th>
            <td>{{ item.before }}h</td>
            <td>{{ item.after }}h</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="job-slide__warning" role="status">{{ warning }}</p>
    <DialogActionFooter
      class-name="workbench-actions"
      :cancel="cancel"
      :save="{ label: 'Slide jobs' }"
    />
  </form>
</template>
