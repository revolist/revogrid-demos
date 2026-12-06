<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { computed, ref } from 'vue';
import { DialogActionFooter, Dropdown, RadioGroup } from '@revolist/ui/vue';
import { provinces, answers, type Company } from '../data/scale-up-data';
import {
  createCompanyDraft,
  companyDraftError,
  companyScorePreview,
  scaleSectors,
  scaleStages,
  scaleQuestions,
  type CompanyDraft,
} from '../scale-up-editor';
const props = defineProps<{
  company?: Company;
  companies: Company[];
  fromView?: boolean;
}>();
const emit = defineEmits<{
  save: [draft: CompanyDraft];
  cancel: [];
  back: [];
}>();
const draft = ref(createCompanyDraft(props.company)),
  error = ref('');
const provinceOptions = options(provinces),
  sectorOptions = options(scaleSectors),
  stageOptions = options(scaleStages),
  answerOptions = options(answers);
const score = computed(() => companyScorePreview(draft.value));
function submit() {
  const message = companyDraftError(
    draft.value,
    props.companies,
    props.company,
  );
  if (message) {
    error.value = message;
    return;
  }
  emit('save', { ...draft.value, answers: { ...draft.value.answers } });
}
</script>
<template>
  <form @submit.prevent="submit">
    <h2>{{ company ? 'Edit Company' : 'Add Company' }}</h2>
    <div class="scale-edit">
      <p class="scale-edit__subtitle">{{ company?.id ?? 'New company' }}</p>
      <label class="workbench-field"
        ><span>Name</span
        ><input v-rv-control
          v-model="draft.label"
          class="rv-control"
          aria-label="Company name"
          required
      /></label>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Province</span
          ><Dropdown
            class-name="rv-select"
            :source="provinceOptions"
            :value="draft.province"
            :config="config('Province')"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') draft.province = v;
              }
            "
          />
        </div>
        <label class="workbench-field"
          ><span>City</span
          ><input v-rv-control
            v-model="draft.city"
            class="rv-control"
            aria-label="City"
            required
        /></label>
      </div>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Sector</span
          ><Dropdown
            class-name="rv-select"
            :source="sectorOptions"
            :value="draft.sectorName"
            :config="config('Sector')"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') draft.sectorName = v;
              }
            "
          />
        </div>
        <label class="workbench-field"
          ><span>Focus</span
          ><input v-rv-control v-model="draft.focus" class="rv-control" aria-label="Focus"
        /></label>
      </div>
      <div class="scale-edit__pair">
        <label class="workbench-field"
          ><span>Founded</span
          ><input v-rv-control
            v-model="draft.founded"
            class="rv-control"
            aria-label="Founded"
            type="number"
            min="1900"
            max="2026"
            step="1"
            required
        /></label>
        <div class="workbench-field">
          <span>Stage</span
          ><Dropdown
            class-name="rv-select"
            :source="stageOptions"
            :value="draft.stage"
            :config="config('Stage')"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') draft.stage = v;
              }
            "
          />
        </div>
      </div>
      <div class="scale-edit__pair">
        <label class="workbench-field"
          ><span>Revenue FY24</span>
          <div class="scale-edit__money">
            <span>€</span
            ><input v-rv-control
              v-model="draft.revenue24"
              class="rv-control"
              aria-label="Revenue FY24"
              type="number"
              min="0.1"
              step="0.1"
            /><span>M</span>
          </div>
          <small>Leave empty for a first year.</small></label
        ><label class="workbench-field"
          ><span>Revenue FY25</span>
          <div class="scale-edit__money">
            <span>€</span
            ><input v-rv-control
              v-model="draft.revenue25"
              class="rv-control"
              aria-label="Revenue FY25"
              type="number"
              min="0.1"
              step="0.1"
              required
            /><span>M</span>
          </div></label
        >
      </div>
      <div class="scale-edit__pair">
        <label class="workbench-field"
          ><span>EBITDA FY25</span>
          <div class="scale-edit__money">
            <span>€</span
            ><input v-rv-control
              v-model="draft.ebitda25"
              class="rv-control"
              aria-label="EBITDA FY25"
              type="number"
              step="0.1"
              required
            /><span>M</span>
          </div>
          <small>A loss is negative.</small></label
        ><label class="workbench-field"
          ><span>Staff</span
          ><input v-rv-control
            v-model="draft.staff"
            class="rv-control"
            aria-label="Staff"
            type="number"
            min="1"
            step="1"
          /><small>Headcount at the end of Q3 2026.</small></label
        >
      </div>
      <div class="scale-edit__checks">
        <RadioGroup
          v-for="[key, question] in scaleQuestions"
          :key="key"
          :label="question"
          :name="`company-check-${key}`"
          class-name="scale-edit__check"
          :value="draft.answers[key]"
          :options="answerOptions"
          @change="
            (value: string | number) => {
              if (typeof value === 'string') draft.answers[key] = value;
            }
          "
        />
      </div>
      <p class="scale-score-preview">
        {{
          score == null
            ? 'Not scored until FY24 and FY25'
            : `Index score ${score.toFixed(1)}`
        }}
      </p>
      <p v-if="error" class="scale-profile__error" role="alert">{{ error }}</p>
    </div>
    <button v-rv-control
      v-if="company && fromView"
      class="rv-btn"
      type="button"
      @click="emit('back')"
    >
      Back</button
    ><DialogActionFooter
      class-name="workbench-actions"
      :cancel="{ label: 'Cancel', onClick: () => emit('cancel') }"
      :save="{ label: company ? 'Save Changes' : 'Create Company' }"
    />
  </form>
</template>
