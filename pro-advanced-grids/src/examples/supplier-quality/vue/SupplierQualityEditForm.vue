<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import {
  dropdownConfig,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { ref } from 'vue';
import { DialogActionFooter, Dropdown } from '@revolist/ui/vue';
import {
  buyers,
  divisions,
  tiers,
  type Division,
  type Supplier,
  type Tier,
} from '../data/supplier-quality-data';
import {
  createSupplierDraft,
  type SupplierDraft,
} from '../supplier-quality-model';
import { renderPersonOption } from '../../../shared/person-option';

const props = defineProps<{
  supplier?: Supplier;
  initialDivision?: Division;
  initialTier?: Tier;
}>();
const emit = defineEmits<{ save: [draft: SupplierDraft]; cancel: [] }>();
const draft = ref(
  createSupplierDraft(props.supplier, props.initialDivision, props.initialTier),
);
const cancel = { label: 'Cancel', onClick: () => emit('cancel') };
</script>

<template>
  <form @submit.prevent="emit('save', draft)">
    <h2>{{ supplier ? 'Edit Supplier' : 'New Supplier' }}</h2>
    <p>No lots until its first inspection.</p>
    <label class="workbench-field"
      ><span>Name</span><input v-rv-control v-model="draft.name" class="rv-control" required
    /></label>
    <div class="workbench-field">
      <span>Division</span
      ><Dropdown
        class-name="rv-select"
        :source="options(divisions)"
        :config="dropdownConfig('Division')"
        :value="draft.division"
        @change="
          (value: unknown) => {
            if (typeof value === 'string') draft.division = value as Division;
          }
        "
      />
    </div>
    <div class="workbench-field">
      <span>Tier</span
      ><Dropdown
        class-name="rv-select"
        :source="options(tiers)"
        :config="dropdownConfig('Tier')"
        :value="draft.tier"
        @change="
          (value: unknown) => {
            if (typeof value === 'string') draft.tier = value as Tier;
          }
        "
      />
    </div>
    <div class="workbench-field">
      <span>Status</span
      ><Dropdown
        class-name="rv-select"
        :source="options(['Active', 'Onboarding', 'Probation'])"
        :config="dropdownConfig('Status')"
        :value="draft.status"
        @change="
          (value: unknown) => {
            if (typeof value === 'string') draft.status = value;
          }
        "
      />
    </div>
    <div class="workbench-field">
      <span>Buyer</span
      ><Dropdown
        class-name="rv-select"
        :source="options(buyers)"
        :config="dropdownConfig('Buyer')"
        :value="draft.buyer"
        :render-option="renderPersonOption"
        :render-value="renderPersonOption"
        @change="
          (value: unknown) => {
            if (typeof value === 'string') draft.buyer = value;
          }
        "
      />
    </div>
    <DialogActionFooter
      class-name="workbench-actions"
      :cancel="cancel"
      :save="{ label: supplier ? 'Save' : 'Create Supplier' }"
    />
  </form>
</template>
