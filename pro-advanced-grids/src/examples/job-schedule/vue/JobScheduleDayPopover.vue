<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { ref } from 'vue';
import type { Job } from '../data/job-schedule-data';
import { scheduleDayText } from '../job-schedule-model';

const props = defineProps<{ job: Job; day: number }>();
const emit = defineEmits<{ save: [hours: number]; remove: [] }>();
const hours = ref<number | ''>(props.job.days[props.day]?.hours ?? 8);
</script>

<template>
  <div class="job-schedule__popover">
    <strong>{{ job.label }} · {{ scheduleDayText(day) }}</strong>
    <p>
      {{ job.days[day]?.note ?? job.days[day]?.kind ?? 'No crew scheduled'
      }}{{ job.days[day]?.hours ? ` · ${job.days[day].hours}h crew time` : '' }}
    </p>
    <label class="workbench-field"
      ><span>Crew hours</span
      ><input
        v-rv-control
        v-model.number="hours"
        class="rv-control"
        type="number"
        min="1"
        max="24"
    /></label>
    <button v-rv-control class="rv-btn" @click="emit('save', Number(hours))">
      {{ job.days[day] ? 'Update crew day' : 'Add crew day' }}
    </button>
    <button
      v-rv-control
      v-if="job.days[day]"
      class="rv-btn rv-btn-danger"
      @click="emit('remove')"
    >
      Remove
    </button>
  </div>
</template>
