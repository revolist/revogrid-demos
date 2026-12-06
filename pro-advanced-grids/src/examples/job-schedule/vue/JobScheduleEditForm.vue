<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { dropdownConfig } from '../../../../../composables/demo-dropdown';
import { ref } from 'vue';
import { DateTimeField, DialogActionFooter, Dropdown } from '@revolist/ui/vue';
import { crewMembers, type Job, type JobType } from '../data/job-schedule-data';
import { jobTypes } from '../job-schedule-config';
import { renderPersonOption } from '../../../shared/person-option';
import { createJobDraft, type JobDraft } from '../job-schedule-model';

const props = defineProps<{ job?: Job }>();
const emit = defineEmits<{ save: [draft: JobDraft]; cancel: [] }>();
const draft = ref(createJobDraft(props.job, crewMembers[0]));
const types = jobTypes.map((value) => ({ value, label: value }));
const leads = crewMembers.map((value) => ({ value, label: value }));
const typeConfig = dropdownConfig('Job Type');
const leadConfig = dropdownConfig('Lead');
const cancel = { label: 'Cancel', onClick: () => emit('cancel') };
function setType(value: unknown) {
  if (typeof value === 'string') draft.value.type = value as JobType;
}
function setLead(value: unknown) {
  if (typeof value === 'string') draft.value.lead = value;
}
</script>

<template>
  <form @submit.prevent="emit('save', draft)">
    <h2>{{ job ? 'Edit Job' : 'Add Job' }}</h2>
    <p>Crew days are planned from the job type.</p>
    <label class="workbench-field"
      ><span>Event</span
      ><input v-rv-control v-model="draft.event" class="rv-control" required
    /></label>
    <label class="workbench-field"
      ><span>Phone</span><input v-rv-control v-model="draft.phone" class="rv-control"
    /></label>
    <label class="workbench-field"
      ><span>Venue</span
      ><input v-rv-control v-model="draft.street" class="rv-control" required
    /></label>
    <label class="workbench-field"
      ><span>City</span
      ><input v-rv-control
        v-model="draft.town"
        class="rv-control"
        :required="!job || !!job.town"
    /></label>
    <div class="workbench-field">
      <span>Job Type</span>
      <Dropdown
        class-name="rv-select"
        :source="types"
        :value="draft.type"
        :config="typeConfig"
        @change="setType"
      />
    </div>
    <div class="workbench-field">
      <span>Lead</span>
      <Dropdown
        class-name="rv-select"
        :source="leads"
        :render-option="renderPersonOption"
        :render-value="renderPersonOption"
        :value="draft.lead"
        :config="leadConfig"
        @change="setLead"
      />
    </div>
    <label v-if="!job" class="workbench-field"
      ><span>Start</span>
      <DateTimeField
        aria-label="Start"
        :value="draft.start"
        :picker="{ text: { chooseDate: 'Choose Start' } }"
        @value-change="
          (value: string) => {
            draft.start = value;
          }
        "
      />
    </label>
    <label class="workbench-field"
      ><span>Due Date</span>
      <DateTimeField
        aria-label="Due Date"
        :value="draft.due"
        :picker="{ text: { chooseDate: 'Choose Due Date' } }"
        @value-change="
          (value: string) => {
            draft.due = value;
          }
        "
      />
    </label>
    <DialogActionFooter
      class-name="workbench-actions"
      :cancel="cancel"
      :save="{ label: job ? 'Save' : 'Add Job' }"
    />
  </form>
</template>
