<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { dropdownConfig as config } from '../../../../../composables/demo-dropdown';
import { computed, ref } from 'vue';
import { DialogActionFooter, Dropdown, NumberStepper } from '@revolist/ui/vue';
import { renderPersonOption } from '../../../shared/person-option';
import type { Product } from '../product-model';
import {
  createProductDraft,
  productDepartments,
  productNameError,
  productOwners,
  type ProductDraft,
} from '../product-editor';
const props = defineProps<{
  product?: Product;
  rows: Product[];
  fromView?: boolean;
}>();
const emit = defineEmits<{
  save: [draft: ProductDraft];
  cancel: [];
  back: [];
}>();
type ProductFormDraft = Omit<ProductDraft, 'listPrice' | 'onHand'> & {
  listPrice: number | '';
  onHand: number | '';
};
const draft = ref<ProductFormDraft>(createProductDraft(props.product));
const error = ref('');
const landed = ref(Math.round(draft.value.landed * 100)),
  serve = ref(Math.round(draft.value.serve * 100));
const departments = productDepartments.map((value) => ({
  value,
  label: value,
}));
const owners = Object.entries(productOwners).map(([value, owner]) => ({
  value,
  label: owner.name,
}));
const breakEven = computed(() =>
  Math.round(
    Math.max(
      0,
      1 - landed.value / 100 / Math.max(0.001, 1 - serve.value / 100),
    ) * 100,
  ),
);
function submit() {
  const message = productNameError(
    draft.value.label,
    props.rows,
    props.product,
  );
  if (message) {
    error.value = message;
    return;
  }
  emit('save', {
    ...draft.value,
    label: draft.value.label.trim(),
    note: draft.value.note.trim(),
    listPrice: Number(draft.value.listPrice),
    onHand: Number(draft.value.onHand),
    landed: landed.value / 100,
    serve: serve.value / 100,
  });
}
</script>
<template>
  <form @submit.prevent="submit">
    <h2>{{ product ? 'Edit Product' : 'New Product' }}</h2>
    <div class="scale-edit product-edit">
      <p class="product-edit__subtitle">
        {{ product?.label ?? 'A new product starts with no sales.' }}
      </p>
      <label class="workbench-field"
        ><span>Name</span
        ><input
          v-rv-control
          v-model="draft.label"
          class="rv-control"
          aria-label="Product name"
          placeholder="Product name"
          required
      /></label>
      <div class="scale-edit__pair">
        <div class="workbench-field">
          <span>Department</span
          ><Dropdown
            class-name="rv-select"
            :source="departments"
            :config="config('Department')"
            :value="draft.region"
            @change="
              (value: unknown) => {
                if (typeof value === 'string') draft.region = value;
              }
            "
          />
        </div>
        <div class="workbench-field">
          <span>Owner</span
          ><Dropdown
            class-name="rv-select"
            :source="owners"
            :config="config('Owner')"
            :value="draft.ownerId"
            :render-option="renderPersonOption"
            :render-value="renderPersonOption"
            @change="
              (value: unknown) => {
                if (typeof value === 'string') draft.ownerId = value;
              }
            "
          />
        </div>
      </div>
      <div class="product-edit__costs">
        <label class="workbench-field"
          ><span>List Price</span>
          <div class="scale-edit__money">
            <span>$</span
            ><input
              v-rv-control
              v-model.number="draft.listPrice"
              aria-label="List Price"
              class="rv-control"
              type="number"
              min="1"
              max="5000"
              step="1"
              required
            />
          </div>
          <small>Per unit, before discounts.</small></label
        >
        <div class="workbench-field">
          <span>Landed Cost</span>
          <NumberStepper
            :value="landed"
            :min="1"
            :max="95"
            :step="1"
            label="Landed Cost"
            decrease-label="Decrease Landed Cost"
            increase-label="Increase Landed Cost"
            class-name="product-edit__stepper"
            @change="
              (value: number) => {
                landed = value;
              }
            "
          /><small>Percent of list.</small>
        </div>
        <div class="workbench-field">
          <span>Cost to Serve</span>
          <NumberStepper
            :value="serve"
            :min="0"
            :max="60"
            :step="1"
            label="Cost to Serve"
            decrease-label="Decrease Cost to Serve"
            increase-label="Increase Cost to Serve"
            class-name="product-edit__stepper"
            @change="
              (value: number) => {
                serve = value;
              }
            "
          /><small>Percent of net.</small>
        </div>
      </div>
      <small class="product-edit__break-even"
        >Break-even at {{ breakEven }}% off list.</small
      >
      <label class="workbench-field"
        ><span>Units on hand</span
        ><input
          v-rv-control
          v-model.number="draft.onHand"
          class="rv-control"
          type="number"
          min="0"
          step="1"
          required
        /><small>Available inventory, in whole units.</small></label
      >
      <label class="workbench-field"
        ><span>Note</span
        ><textarea
          v-rv-control
          v-model="draft.note"
          class="rv-control"
          maxlength="140"
          placeholder="Anything the team should know"
        ></textarea
        ><small>Optional, up to 140 characters.</small></label
      >
      <p v-if="error" class="scale-profile__error" role="alert">{{ error }}</p>
    </div>
    <button
      v-rv-control
      v-if="product && fromView"
      class="rv-btn"
      type="button"
      @click="emit('back')"
    >
      Back</button
    ><DialogActionFooter
      class-name="workbench-actions"
      :cancel="{ label: 'Cancel', onClick: () => emit('cancel') }"
      :save="{ label: product ? 'Save Changes' : 'Add Product' }"
    />
  </form>
</template>
