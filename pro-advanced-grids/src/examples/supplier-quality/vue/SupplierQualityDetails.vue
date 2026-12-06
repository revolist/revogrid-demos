<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue';
import { DialogActionFooter } from '@revolist/ui/vue';
import { mountSupplierDetailCharts } from '../supplier-quality-detail-charts';
import {
  money,
  rate,
  read,
  score,
  type Supplier,
} from '../data/supplier-quality-data';
import { qualityMonths } from '../supplier-quality-model';
const props = defineProps<{ supplier: Supplier; period: string }>();
const emit = defineEmits<{
  close: [];
  edit: [supplier: Supplier];
  remove: [supplier: Supplier];
}>();
const reading = computed(() =>
  read([props.supplier], qualityMonths(props.period)),
);
const histogramHost = ref<HTMLElement>();
const dispositionHost = ref<HTMLElement>();
let releaseCharts: (() => void) | undefined;
let generation = 0;
async function renderCharts() {
  const request = ++generation;
  releaseCharts?.();
  releaseCharts = undefined;
  await nextTick();
  if (request !== generation || !histogramHost.value || !dispositionHost.value)
    return;
  releaseCharts = mountSupplierDetailCharts(
    histogramHost.value,
    dispositionHost.value,
    reading.value,
  );
}
onMounted(renderCharts);
watch(() => [props.supplier, props.period], renderCharts);
onBeforeUnmount(() => {
  generation++;
  releaseCharts?.();
});
</script>

<template>
  <h2>{{ supplier.name }}</h2>
  <div class="quality-detail">
    <p class="quality-detail__meta">
      {{ supplier.division }} · {{ supplier.tier }} · {{ supplier.status }}
    </p>
    <p class="quality-detail__buyer">Buyer: {{ supplier.buyer }}</p>
    <div class="quality-detail__metrics">
      <div>
        <span>Average score</span><strong>{{ score(reading) }}</strong>
      </div>
      <div>
        <span>Accepted</span><strong>{{ rate(reading) }}</strong>
      </div>
      <div>
        <span>Spend</span><strong>{{ money(reading.spend) }}</strong>
      </div>
    </div>
    <section class="quality-detail__lots">
      <div class="quality-detail__lots-heading">
        <h3>Inspected lots</h3>
        <span
          >{{ reading.lots.length }}
          {{ reading.lots.length === 1 ? 'lot' : 'lots' }}</span
        >
      </div>
      <div v-if="reading.lots.length" class="quality-detail__lot-layout">
        <div
          class="quality-detail__table-scroll"
          tabindex="0"
          role="region"
          aria-label="Inspected lots"
        >
          <table class="quality-detail__table" aria-label="Inspected lots">
            <thead>
              <tr>
                <th scope="col">Lot</th>
                <th scope="col">Score</th>
                <th scope="col">Status</th>
                <th scope="col">Value</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="lot in reading.lots" :key="lot.id">
                <td>{{ lot.product }}</td>
                <td>{{ lot.score.toFixed(1) }}</td>
                <td>
                  <span
                    :class="`quality-detail__status is-${lot.disposition.toLowerCase()}`"
                    >{{ lot.disposition }}</span
                  >
                </td>
                <td>{{ money(lot.value) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <aside class="quality-detail__distribution">
          <h4>Score distribution</h4>
          <p>{{ period }} · {{ reading.lots.length }} inspected</p>
          <div ref="histogramHost"></div>
          <h4>Disposition</h4>
          <div ref="dispositionHost"></div>
        </aside>
      </div>
      <p v-else class="quality-detail__empty">No lots inspected</p>
    </section>
    <div class="quality-detail__actions">
      <button v-rv-control class="rv-btn" @click="emit('edit', supplier)">
        Edit supplier</button
      ><button v-rv-control class="rv-btn rv-btn-danger" @click="emit('remove', supplier)">
        Delete supplier
      </button>
    </div>
  </div>
  <DialogActionFooter
    class-name="workbench-actions"
    :cancel="{ label: 'Close', onClick: () => emit('close') }"
    :save="false"
  />
</template>
