<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { Legend, SegmentedSwitch } from '@revolist/ui/vue';
import { createChartHost } from '@revolist/charts/core';
import type { createLollipopChart } from '@revolist/charts/lollipop';
import { demoColors } from '../../../../../composables/demo-colors';
import {
  createReliabilityComparison,
  createReliabilityHistory,
  type ReliabilityChartCallbacks,
} from '../reliability-chart';
import { signed, type ViewRow } from '../reliability-model';
type Chart = Awaited<ReturnType<typeof createLollipopChart>>;
const props = defineProps<{
  rows: ViewRow[];
  selectedId: string;
  onChartReady: (chart?: Chart) => void;
  onChartHover: NonNullable<ReliabilityChartCallbacks['onHoverChange']>;
}>();
const emit = defineEmits<{ select: [id: string]; details: [row: ViewRow] }>();
const view = ref<'History' | 'Compare'>('Compare');
const chartHost = ref<HTMLElement>();
const selected = computed(() =>
  props.rows.find((row) => row.id === props.selectedId),
);
const options = [
  { value: 'History', label: 'History' },
  { value: 'Compare', label: 'Compare' },
];
const legend = computed(() =>
  (
    [
      ['Healthy', demoColors.teal],
      ['At Risk', demoColors.orange],
      ['Exhausted', demoColors.pink],
    ] as const
  ).map(([name, color]) => ({
    id: name,
    label: `${name} ${props.rows.filter((row) => row.status === name).length}`,
    color,
  })),
);
let element: HTMLElement | undefined;
let generation = 0;
async function renderChart() {
  const request = ++generation;
  props.onChartReady(undefined);
  element?.remove();
  element = undefined;
  await nextTick();
  if (request !== generation || !chartHost.value || !props.rows.length) return;
  const chosen = selected.value;
  if (view.value === 'History' && chosen) {
    element = createChartHost(document, {
      mount: (container, signal) =>
        createReliabilityHistory(container, signal, chosen),
      onError: (_error, container) => {
        container.textContent = 'Chart unavailable';
      },
    });
    element.className =
      'reliability-chart__plot reliability-chart__plot--history';
    element.setAttribute('role', 'group');
    element.setAttribute(
      'aria-label',
      `${chosen.name} sample budget history over 30 days`,
    );
  } else {
    const visibleRows = props.rows;
    element = createChartHost(document, {
      mount: async (container, signal) => {
        const chart = await createReliabilityComparison(
          container,
          signal,
          visibleRows,
          {
            onHoverChange: (hover) => {
              if (request === generation) props.onChartHover(hover);
            },
            onNodeClick: (detail) => {
              const id = detail.category?.path[0];
              if (typeof id === 'string') emit('select', id);
            },
          },
        );
        if (signal.aborted || request !== generation) {
          chart.destroy();
          return { destroy() {} };
        }
        props.onChartReady(chart);
        return {
          destroy() {
            props.onChartReady(undefined);
            chart.destroy();
          },
        };
      },
      onError: (_error, container) => {
        container.textContent = 'Chart unavailable';
      },
    });
    element.className = 'reliability-chart__plot';
    element.setAttribute('role', 'group');
    element.setAttribute(
      'aria-label',
      `Budget left for ${visibleRows.length} SLOs`,
    );
  }
  chartHost.value.append(element);
}
watch(() => [props.rows, props.selectedId, view.value], renderChart, {
  immediate: true,
  flush: 'post',
});
onBeforeUnmount(() => {
  generation++;
  props.onChartReady(undefined);
  element?.remove();
});
</script>
<template>
  <section class="reliability-chart" aria-label="Budget index">
    <div class="reliability-chart__head">
      <div>
        <strong>Selected service</strong
        ><small>{{
          selected
            ? `${selected.name} • ${selected.status} • ${selected.alert} • ${signed(selected.measured)} remaining`
            : 'No SLOs match'
        }}</small>
      </div>
      <button v-rv-control
        class="rv-btn"
        :disabled="!selected"
        @click="selected && emit('details', selected)"
      >
        Details
      </button>
    </div>
    <template v-if="rows.length"
      ><div class="reliability-chart__switch">
        <SegmentedSwitch
          :value="view"
          role="group"
          v-bind="{ ariaLabel: 'Chart view' }"
          :options="options"
          @change="
            (value: string | number) => {
              if (value === 'History' || value === 'Compare') view = value;
            }
          "
        />
      </div>
      <p v-if="view === 'History'" class="reliability-chart__caption">
        Illustrative 30-day history · own objective
      </p>
      <div ref="chartHost"></div>
      <div v-if="view === 'History'" class="reliability-chart__dates">
        <span>30 days ago</span><span>Today</span>
      </div>
      <Legend
        v-else
        class-name="reliability-chart__legend"
        label="Reliability status"
        :items="legend"
    /></template>
    <p v-else class="reliability-chart__empty">No matching SLOs</p>
  </section>
</template>
