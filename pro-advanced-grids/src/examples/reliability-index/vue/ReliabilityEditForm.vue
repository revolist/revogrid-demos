<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { ref } from 'vue';
import { DialogActionFooter, Dropdown } from '@revolist/ui/vue';
import { createSloDraft, type Slo, type SloDraft } from '../reliability-model';
import { reliabilityTeams } from '../reliability-config';
const props = defineProps<{ row?: Slo }>();
const emit = defineEmits<{ save: [draft: SloDraft]; cancel: [] }>();
type SloFormDraft = Omit<SloDraft, 'objective'> & { objective: number | '' };
const draft = ref<SloFormDraft>(createSloDraft(props.row));

function submit() {
  emit('save', { ...draft.value, objective: Number(draft.value.objective) });
}
</script>
<template>
  <form @submit.prevent="submit">
    <h2>{{ row ? 'Edit SLO' : 'New SLO' }}</h2>
    <label class="workbench-field"
      ><span>Name</span
      ><input v-rv-control v-model="draft.name" class="rv-control" required
    /></label>
    <label class="workbench-field"
      ><span>Service</span
      ><input v-rv-control v-model="draft.service" class="rv-control" required
    /></label>
    <label class="workbench-field"
      ><span>Objective %</span
      ><input
        v-rv-control
        v-model.number="draft.objective"
        class="rv-control"
        type="number"
        min="90"
        max="99.999"
        step="0.001"
        required
    /></label>
    <div class="workbench-field">
      <span>Window days</span
      ><Dropdown
        class-name="rv-select"
        :source="options(['7', '28', '30'])"
        :config="config('Window')"
        :value="String(draft.window)"
        @change="
          (value: unknown) => {
            if (typeof value === 'string') draft.window = Number(value);
          }
        "
      />
    </div>
    <label class="workbench-field"
      ><span>Owner</span
      ><input v-rv-control v-model="draft.owner" class="rv-control"
    /></label>
    <div class="workbench-field">
      <span>Team</span
      ><Dropdown
        class-name="rv-select"
        :source="options(reliabilityTeams)"
        :config="config('Team')"
        :value="draft.team"
        @change="
          (value: unknown) => {
            if (typeof value === 'string') draft.team = value;
          }
        "
      />
    </div>
    <DialogActionFooter
      class-name="workbench-actions"
      :cancel="{ label: 'Cancel', onClick: () => emit('cancel') }"
      :save="{ label: row ? 'Save' : 'Create SLO' }"
    />
  </form>
</template>
