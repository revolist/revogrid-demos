<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import {
  dropdownConfig as config,
  stringOptions as options,
} from '../../../../../composables/demo-dropdown';
import { ref } from 'vue';
import { DateTimeField, DialogActionFooter, Dropdown } from '@revolist/ui/vue';
import { renderPersonOption } from '../../../shared/person-option';
import { decisions, type Brand } from '../brand-model';
import { buyers, hueColors, callNotes } from '../brand-details';
import {
  createBrandDraft,
  brandNameError,
  type BrandDraft,
} from '../brand-editor';
import '@revolist/ui/styles/calendar.scss';
const props = defineProps<{
  brand?: Brand;
  brands: Brand[];
  fromView?: boolean;
}>();
const emit = defineEmits<{ save: [draft: BrandDraft]; cancel: []; back: [] }>();
const draft = ref(createBrandDraft(props.brand)),
  error = ref('');
const tiers = options(['Own Label', 'Partner', 'Exclusive']),
  people = options(Object.values(buyers)),
  statuses = options(['Onboarding', 'Active', 'Exiting']),
  calls = options(decisions),
  hues = options(
    Object.keys(hueColors).map(
      (value) => value[0].toUpperCase() + value.slice(1),
    ),
  );
const hints: Record<string, string> = {
  Onboarding: 'Active once its first delivery sells.',
  Active: 'Active brands can be bought and sold.',
  Exiting: 'Exiting sells through with no new buy.',
};
function submit() {
  const message = brandNameError(draft.value.label, props.brands, props.brand);
  if (message) {
    error.value = message;
    return;
  }
  emit('save', { ...draft.value });
}
</script>
<template>
  <form @submit.prevent="submit">
    <h2>{{ brand ? 'Edit Brand' : 'New Brand' }}</h2>
    <div class="scale-edit brand-edit">
      <p class="scale-edit__subtitle">
        {{
          brand?.referenceId ??
          'Onboards with no sales until its first delivery sells.'
        }}
      </p>
      <label class="workbench-field"
        ><span>Name</span
        ><input v-rv-control
          v-model="draft.label"
          class="rv-control"
          aria-label="Brand name"
          required
      /></label>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Tier</span
          ><Dropdown
            class-name="rv-select"
            :source="tiers"
            :value="draft.tier"
            :config="config('Tier')"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') draft.tier = v;
              }
            "
          />
        </div>
        <div class="workbench-field">
          <span>Buyer</span
          ><Dropdown
            class-name="rv-select"
            :source="people"
            :value="draft.buyer"
            :config="config('Buyer')"
            :render-option="renderPersonOption"
            :render-value="renderPersonOption"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') draft.buyer = v;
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
          /><small>{{ hints[draft.status] }}</small>
        </div>
        <div class="workbench-field">
          <span>Next Season Call</span
          ><Dropdown
            class-name="rv-select"
            :source="calls"
            :value="draft.decision"
            :config="config('Next Season Call')"
            @change="
              (v: unknown) => {
                if (typeof v === 'string') draft.decision = v;
              }
            "
          /><small>{{ callNotes[draft.decision] }}</small>
        </div>
      </div>
      <div class="workbench-field">
        <span>Mark Color</span
        ><Dropdown
          class-name="rv-select"
          :source="hues"
          :value="draft.hue[0].toUpperCase() + draft.hue.slice(1)"
          :config="config('Mark Color')"
          @change="
            (v: unknown) => {
              if (typeof v === 'string') draft.hue = v.toLowerCase();
            }
          "
        /><small>Colors its mark, bars and dots.</small>
      </div>
      <label
        v-if="!brand || brand.status === 'Onboarding'"
        class="workbench-field"
        ><span>First Delivery</span
        ><DateTimeField
          aria-label="First Delivery"
          :value="draft.firstDrop ?? ''"
          :picker="{ text: { chooseDate: 'Choose First Delivery' } }"
          @value-change="(value: string) => (draft.firstDrop = value || null)"
      /></label>
      <p v-if="error" class="scale-profile__error" role="alert">{{ error }}</p>
    </div>
    <button v-rv-control
      v-if="brand && fromView"
      class="rv-btn"
      type="button"
      @click="emit('back')"
    >
      Back</button
    ><DialogActionFooter
      class-name="workbench-actions"
      :cancel="{ label: 'Cancel', onClick: () => emit('cancel') }"
      :save="{ label: brand ? 'Save Changes' : 'Create Brand' }"
    />
  </form>
</template>
