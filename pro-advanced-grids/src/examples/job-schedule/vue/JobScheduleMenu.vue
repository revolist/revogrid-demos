<script setup lang="ts">
import { Menu, MenuItem, MenuSeparator } from '@revolist/ui/vue';
import type { Job } from '../data/job-schedule-data';
import { jobScheduleIcons as icons } from '../job-schedule-icons';

defineProps<{ job: Job }>();
const emit = defineEmits<{
  action: [action: 'day' | 'slide' | 'status' | 'view' | 'edit' | 'delete'];
  close: [];
}>();
</script>

<template>
  <Menu
    :label="`Actions for ${job.label}`"
    class-name="job-schedule__menu"
    @close="() => emit('close')"
  >
    <MenuItem @click="() => emit('action', 'day')"
      ><span
        class="job-schedule__menu-icon"
        aria-hidden="true"
        v-html="icons.calendarPlus"
      ></span
      >Add Crew Day</MenuItem
    >
    <MenuItem @click="() => emit('action', 'slide')"
      ><span
        class="job-schedule__menu-icon"
        aria-hidden="true"
        v-html="icons.arrows"
      ></span
      >Slide Schedule</MenuItem
    >
    <MenuItem @click="() => emit('action', 'status')"
      ><span
        class="job-schedule__menu-icon"
        aria-hidden="true"
        v-html="job.status === 'On Hold' ? icons.play : icons.pause"
      ></span
      >{{ job.status === 'On Hold' ? 'Resume Job' : 'Put On Hold' }}</MenuItem
    >
    <MenuSeparator />
    <MenuItem @click="() => emit('action', 'view')"
      ><span
        class="job-schedule__menu-icon"
        aria-hidden="true"
        v-html="icons.eye"
      ></span
      >View Job</MenuItem
    >
    <MenuItem @click="() => emit('action', 'edit')"
      ><span
        class="job-schedule__menu-icon"
        aria-hidden="true"
        v-html="icons.pen"
      ></span
      >Edit Job</MenuItem
    >
    <MenuItem @click="() => emit('action', 'delete')"
      ><span
        class="job-schedule__menu-icon"
        aria-hidden="true"
        v-html="icons.trash"
      ></span
      >Delete Job</MenuItem
    >
  </Menu>
</template>
