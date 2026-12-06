<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { computed } from 'vue';
import { DialogActionFooter, StatusBadge } from '@revolist/ui/vue';
import { crewMembers, type Job } from '../data/job-schedule-data';
import { crewMemberHours, scheduleDayText } from '../job-schedule-model';

const props = defineProps<{ job?: Job; jobs: Job[]; firstDay: number }>();
const emit = defineEmits<{ close: []; edit: [job: Job] }>();
const cancel = { label: 'Close', onClick: () => emit('close') };
const tone = computed(() => {
  if (props.job?.status === 'Late') return 'danger';
  if (props.job?.status === 'On Hold') return 'warning';
  if (props.job?.status === 'Complete' || props.job?.status === 'On Track')
    return 'success';
  return 'neutral';
});
const location = computed(
  () => [props.job?.street, props.job?.town].filter(Boolean).join(', ') || '—',
);
</script>

<template>
  <h2>{{ job?.label ?? 'Crew Load' }}</h2>
  <section class="job-detail">
    <template v-if="job">
      <div class="job-detail__summary">
        <span class="job-detail__type">{{ job.type }}</span
        ><StatusBadge :label="job.status" :tone="tone" />
      </div>
      <h3>Job details</h3>
      <dl class="job-detail__fields">
        <div>
          <dt>Location</dt>
          <dd>{{ location }}</dd>
        </div>
        <div>
          <dt>Crew lead</dt>
          <dd>{{ job.lead || 'Unassigned' }}</dd>
        </div>
        <div>
          <dt>Planned finish</dt>
          <dd>{{ job.finish || '—' }}</dd>
        </div>
        <div>
          <dt>Due date</dt>
          <dd>{{ job.due || '—' }}</dd>
        </div>
      </dl>
      <div class="job-detail__actions">
        <button v-rv-control class="rv-btn" @click="emit('edit', job)">Edit Job</button>
      </div>
    </template>
    <template v-else>
      <p>
        {{ scheduleDayText(firstDay) }} to {{ scheduleDayText(firstDay + 25) }}
      </p>
      <dl class="job-detail__fields">
        <div v-for="member in crewMembers" :key="member">
          <dt>{{ member }}</dt>
          <dd>{{ crewMemberHours(jobs, member, firstDay) }}h</dd>
        </div>
      </dl>
    </template>
  </section>
  <DialogActionFooter
    class-name="workbench-actions"
    :cancel="cancel"
    :save="false"
  />
</template>
