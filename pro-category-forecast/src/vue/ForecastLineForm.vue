<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { dropdownConfig as config } from '../../../composables/demo-dropdown';
import { ref } from 'vue';
import { DialogActionFooter, Dropdown } from '@revolist/ui/vue';
import { renderPersonOption } from '../../../pro-advanced-grids/src/shared/person-option';
import {
  departments,
  months,
  type Department,
  type Line,
  type Status,
} from '../forecast-data';
import { createForecastDraft, type ForecastDraft } from '../forecast-editor';
import { forecastText, type ForecastText } from '../forecast-columns';
const props = withDefaults(
  defineProps<{
    line?: Line;
    group?: Department;
    fromProfile?: boolean;
    text?: ForecastText;
  }>(),
  { text: () => forecastText },
);
const emit = defineEmits<{
  save: [draft: ForecastDraft];
  cancel: [];
  remove: [];
  back: [];
}>();
type ForecastFormDraft = Omit<ForecastDraft, 'plan'> & { plan: number | '' };
const draft = ref<ForecastFormDraft>(
  createForecastDraft(props.line, props.group),
);
const departmentOptions = departments.map((item) => ({
  value: item.name,
  label: item.name,
}));
const plannerOptions = [
  ...departments.map((item) => item.planner),
  'Keira Voss',
].map((value) => ({ value, label: value }));
const statusOptions = [
  { value: 'Active', label: props.text.active },
  { value: 'New', label: props.text.new },
  { value: 'Exit', label: props.text.exit },
];
const monthOptions = months.map((month, index) => ({
  value: String(index),
  label: `${month} ${index < 2 ? 2025 : 2026}`,
}));
</script>
<template>
  <form
    :class="['rv-dialog__surface', { 'forecast-profile-editor': fromProfile }]"
    @submit.prevent="
      emit('save', {
        ...draft,
        name: draft.name.trim(),
        plan: Number(draft.plan),
      })
    "
  >
    <h2 id="forecast-dialog-title">{{ line ? text.edit : text.add }}</h2>
    <label class="forecast-field"
      ><span>{{ text.name }}</span
      ><input
        v-rv-control
        v-model="draft.name"
        class="rv-control"
        :aria-label="text.name"
        required
        maxlength="60"
    /></label>
    <div class="forecast-field">
      <span>{{ text.department }}</span
      ><Dropdown
        class-name="rv-select"
        :source="departmentOptions"
        :value="draft.department"
        :config="config(text.department)"
        @change="
          (v: unknown) => {
            if (typeof v === 'string') draft.department = v as Department;
          }
        "
      />
    </div>
    <div class="forecast-field">
      <span>{{ text.planner }}</span
      ><Dropdown
        class-name="rv-select"
        :source="plannerOptions"
        :value="draft.planner"
        :config="config(text.planner)"
        :render-option="renderPersonOption"
        :render-value="renderPersonOption"
        @change="
          (v: unknown) => {
            if (typeof v === 'string') draft.planner = v;
          }
        "
      />
    </div>
    <div class="forecast-field">
      <span>{{ text.status }}</span
      ><Dropdown
        class-name="rv-select"
        :source="statusOptions"
        :value="draft.status"
        :config="config(text.status)"
        @change="
          (v: unknown) => {
            if (typeof v === 'string') draft.status = v as Status;
          }
        "
      />
    </div>
    <div v-if="draft.status === 'Exit'" class="forecast-field">
      <span>{{ text.lastMonth }}</span
      ><Dropdown
        class-name="rv-select"
        :source="monthOptions"
        :value="String(draft.lastMonth)"
        :config="config(text.lastMonth)"
        @change="(v: unknown) => (draft.lastMonth = Number(v))"
      />
    </div>
    <label class="forecast-field"
      ><span>{{ text.plan }}</span
      ><input
        v-rv-control
        v-model.number="draft.plan"
        class="rv-control"
        :aria-label="text.plan"
        type="number"
        min="0"
        max="1000000000"
    /></label>
    <div class="forecast-dialog-actions">
      <button
        v-rv-control
        v-if="line && !fromProfile"
        type="button"
        class="rv-btn rv-btn-danger"
        data-icon="trash"
        @click="emit('remove')"
      >
        {{ text.remove }}</button
      ><button
        v-rv-control
        v-if="fromProfile"
        type="button"
        class="rv-btn"
        @click="emit('back')"
      >
        Back</button
      ><DialogActionFooter
        :cancel="{ label: text.cancel, onClick: () => emit('cancel') }"
        :save="{ label: fromProfile ? 'Save Changes' : text.save }"
      />
    </div>
  </form>
</template>
