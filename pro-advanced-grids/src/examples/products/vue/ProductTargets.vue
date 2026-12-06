<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { computed, ref } from 'vue';
import { Dropdown, Legend } from '@revolist/ui/vue';
import infoIcon from '@fortawesome/fontawesome-free/svgs/solid/circle-info.svg?raw';
import {
  defaultProductTargets,
  productTargetEntries,
  previewProductTargets,
} from '../product-targets';
import type { ProductGuardrails } from '../product-guardrails';
import type { Product } from '../product-model';
const props = defineProps<{
  rows: Product[];
  weeks: number;
  targets: ProductGuardrails;
  portalTarget: HTMLElement;
}>();
const emit = defineEmits<{ apply: [targets: ProductGuardrails]; cancel: [] }>();
const draft = ref({ ...props.targets });
const preview = computed(() =>
  previewProductTargets(props.rows, props.weeks, draft.value),
);
const options = (entry: (typeof productTargetEntries)[number]) =>
  Array.from({ length: (entry.end - entry.start) / entry.step + 1 }, (_, i) => {
    const value = entry.start + i * entry.step;
    return { value, label: entry.format(value) };
  });
function setTarget(key: keyof ProductGuardrails, value: unknown) {
  if (typeof value === 'number') draft.value[key] = value;
}
</script>
<template>
  <div class="product-targets">
    <div class="product-targets__header">
      <strong>Performance targets</strong>
      <p>{{ weeks }}-week reporting window · All {{ rows.length }} products</p>
    </div>
    <div class="product-targets__metrics">
      <section
        v-for="(entry, index) in productTargetEntries"
        :key="entry.key"
        class="product-targets__metric"
      >
        <div class="product-targets__metric-heading">
          <span
            :class="`product-targets__icon product-targets__icon--${index}`"
            aria-hidden="true"
            v-html="entry.icon"
          ></span>
          <div class="product-targets__copy">
            <strong>{{ entry.label }}</strong
            ><small>{{ entry.description }}</small>
          </div>
          <Dropdown
            class-name="rv-select"
            :source="options(entry)"
            :value="draft[entry.key]"
            :config="{
              ariaLabel: entry.label,
              topLayer: true,
              portalTarget,
              nativeTabNavigation: true,
              maxHeight: 240,
            }"
            @change="(value: unknown) => setTarget(entry.key, value)"
          />
        </div>
        <p class="product-targets__metric-summary">
          {{ preview.met[index] }} of {{ rows.length }} products meet this
          target
        </p>
      </section>
    </div>
    <Legend
      label="Product status preview"
      class-name="product-targets__legend"
      :items="preview.legend"
    />
    <p class="product-targets__note">
      <span aria-hidden="true" v-html="infoIcon"></span>Targets recalculate
      product status when applied.
    </p>
    <div class="product-targets__footer">
      <button v-rv-control class="rv-btn" @click="draft = { ...defaultProductTargets }">
        Restore defaults</button
      ><button v-rv-control class="rv-btn" @click="emit('cancel')">Cancel</button
      ><button v-rv-control
        class="rv-btn rv-btn-primary primary"
        @click="emit('apply', { ...draft })"
      >
        Apply targets
      </button>
    </div>
  </div>
</template>
