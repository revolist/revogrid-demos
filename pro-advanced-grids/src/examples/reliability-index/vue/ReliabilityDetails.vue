<script setup lang="ts">
import { vRvControl } from '@revolist/ui/vue-control';
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { DialogActionFooter, SegmentedSwitch } from '@revolist/ui/vue';
import { createChartHost } from '@revolist/charts/core';
import { createReliabilityDetailChart } from '../reliability-chart';
import { signed, type ViewRow } from '../reliability-model';
const props = defineProps<{ row: ViewRow }>();
const emit = defineEmits<{
  close: [];
  edit: [row: ViewRow];
  remove: [row: ViewRow];
}>();
const tab = ref('Overview');
const chartHost = ref<HTMLElement>();
const options = ['Overview', 'Burn Rate', 'Events', 'Settings'].map(
  (value) => ({ value, label: value }),
);
let chart: HTMLElement | undefined;
let generation = 0;
async function renderChart() {
  const request = ++generation;
  chart?.remove();
  chart = undefined;
  await nextTick();
  if (
    request !== generation ||
    !chartHost.value ||
    !['Overview', 'Burn Rate'].includes(tab.value)
  )
    return;
  const kind = tab.value === 'Overview' ? 'budget' : 'burn';
  chart = createChartHost(document, {
    mount: (container, signal) =>
      createReliabilityDetailChart(container, signal, props.row, kind),
    onError: (_error, container) => {
      container.textContent = 'Chart unavailable';
    },
  });
  chart.className = 'reliability-detail__chart';
  chart.setAttribute('role', 'group');
  chart.setAttribute(
    'aria-label',
    `${props.row.name} ${kind === 'budget' ? 'budget left' : 'burn rate'} over 30 days`,
  );
  chartHost.value.append(chart);
}
watch(() => [tab.value, props.row], renderChart, {
  immediate: true,
  flush: 'post',
});
onBeforeUnmount(() => {
  generation++;
  chart?.remove();
});
</script>
<template>
  <h2>{{ row.name }}</h2>
  <div class="reliability-detail">
    <p class="reliability-detail__subtitle">
      {{ row.status }} · {{ row.service }}
    </p>
    <SegmentedSwitch
      :value="tab"
      :options="options"
      role="group"
      class-name="reliability-detail__switch"
      v-bind="{ ariaLabel: 'Reliability details' }"
      @change="
        (value: string | number) => {
          if (typeof value === 'string') tab = value;
        }
      "
    />
    <div class="reliability-detail__panel">
      <template v-if="tab === 'Overview'"
        ><h3>Burn-Down</h3>
        <p>
          {{ Math.abs(row.measured).toFixed(1) }}%
          {{ row.measured < 0 ? 'over budget' : 'budget left' }}
        </p>
        <p>
          {{ row.kind }} · {{ row.objective }}% over {{ row.window }} days ·
          {{ row.service }}
        </p>
        <div ref="chartHost"></div>
        <h3>Budget</h3>
        <p>Attainment {{ row.objective }}% · Owner {{ row.owner }}</p></template
      >
      <template v-else-if="tab === 'Burn Rate'"
        ><h3>Burn Rate</h3>
        <p>
          Budget left {{ signed(row.measured) }} ·
          {{ row.days ? `${row.days} days remaining` : 'Spent' }}
        </p>
        <div ref="chartHost"></div
      ></template>
      <template v-else-if="tab === 'Events'"
        ><h3>Events</h3>
        <p>
          {{
            row.alert === 'Paging'
              ? 'Paging alert active'
              : 'No active incidents'
          }}
        </p></template
      >
      <template v-else
        ><h3>Settings</h3>
        <p>
          Objective {{ row.objective }}% · Window {{ row.window }} days ·
          {{ row.team }}
        </p>
        <div class="reliability-detail__actions">
          <button v-rv-control class="rv-btn" @click="emit('edit', row)">Edit SLO</button
          ><button v-rv-control class="rv-btn rv-btn-danger" @click="emit('remove', row)">
            Delete SLO
          </button>
        </div></template
      >
    </div>
  </div>
  <DialogActionFooter
    class-name="workbench-actions"
    :cancel="{ label: 'Close', onClick: () => emit('close') }"
    :save="false"
  />
</template>
