<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { computed, ref } from 'vue';
import { DialogActionFooter, Dropdown } from '@revolist/ui/vue';
import { renderPersonOption } from '../../../shared/person-option';
import { countryOptions, managers } from '../sales-details';
import {
  createStoreDraft,
  storeNameError,
  type StoreDraft,
} from '../sales-editor';
import type { Store } from '../sales-model';
const props = defineProps<{
  store?: Store;
  rows: Store[];
  fromView?: boolean;
}>();
const emit = defineEmits<{ save: [draft: StoreDraft]; cancel: []; back: [] }>();
type StoreFormDraft = Omit<StoreDraft, 'members' | 'target'> & {
  members: number | '';
  target: number | '';
};
const draft = ref<StoreFormDraft>(createStoreDraft(props.store));
const error = ref('');
const countries = options(countryOptions.map((item) => item.country));
const formats = options(['Standard', 'Flagship', 'Outlet']);
const statuses = options(['Pre-opening', 'Trading', 'Refit']);
const people = options(Object.values(managers));
const region = computed(
  () =>
    countryOptions.find((item) => item.country === draft.value.country)
      ?.region ?? '',
);
function submit() {
  const message = storeNameError(draft.value.label, props.rows, props.store);
  if (message) {
    error.value = message;
    return;
  }
  emit('save', {
    ...draft.value,
    members: Number(draft.value.members),
    target: Number(draft.value.target),
  });
}
</script>
<template>
  <form @submit.prevent="submit">
    <h2>{{ store ? 'Edit Store' : 'New Store' }}</h2>
    <div class="scale-edit sales-edit">
      <p class="scale-edit__subtitle">
        {{ store?.id ?? 'No sales until its first closed month.' }}
      </p>
      <label class="workbench-field"
        ><span>Name</span
        ><input
          v-rv-control
          v-model="draft.label"
          class="rv-control"
          aria-label="Store name"
          placeholder="Lisbon Chiado"
          required
      /></label>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Country</span
          ><Dropdown
            class-name="rv-select"
            :source="countries"
            :value="draft.country"
            :config="config('Country')"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') draft.country = v;
              }
            "
          /><small>Sits under {{ region }}.</small>
        </div>
        <div class="workbench-field">
          <span>Format</span
          ><Dropdown
            class-name="rv-select"
            :source="formats"
            :value="draft.format"
            :config="config('Format')"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') draft.format = v;
              }
            "
          />
        </div>
      </div>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Status</span
          ><Dropdown
            class-name="rv-select"
            :source="statuses"
            :value="draft.status"
            :config="config('Status')"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') draft.status = v;
              }
            "
          />
        </div>
        <div class="workbench-field">
          <span>Manager</span
          ><Dropdown
            class-name="rv-select"
            :source="people"
            :value="draft.manager"
            :config="config('Manager')"
            :render-option="renderPersonOption"
            :render-value="renderPersonOption"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') draft.manager = v;
              }
            "
          />
        </div>
      </div>
      <label class="workbench-field"
        ><span>Active memberships</span
        ><input
          v-rv-control
          v-model.number="draft.members"
          aria-label="Active memberships"
          class="rv-control"
          type="number"
          min="0"
          step="1"
          required
        /><small
          >Totals add memberships across stores; people may belong to more than
          one store.</small
        ></label
      >
      <label class="workbench-field"
        ><span>FY26 Sales Target</span>
        <div class="scale-edit__money">
          <span>$</span
          ><input
            v-rv-control
            v-model.number="draft.target"
            aria-label="FY26 Sales Target"
            class="rv-control"
            type="number"
            min="0"
            step="1"
            placeholder="3200000"
          />
        </div>
        <small
          >Net sales for Nov to Oct, phased by the season curve over the months
          the store trades.</small
        ></label
      >
      <p v-if="error" class="scale-profile__error" role="alert">{{ error }}</p>
    </div>
    <button
      v-rv-control
      v-if="store && fromView"
      class="rv-btn"
      type="button"
      @click="emit('back')"
    >
      Back</button
    ><DialogActionFooter
      class-name="workbench-actions"
      :cancel="{ label: 'Cancel', onClick: () => emit('cancel') }"
      :save="{ label: store ? 'Save Changes' : 'Create Store' }"
    />
  </form>
</template>
