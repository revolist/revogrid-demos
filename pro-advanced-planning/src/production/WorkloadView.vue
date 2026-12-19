<script setup lang="ts">
import { onBeforeUnmount, useTemplateRef, watch } from 'vue';
import RevoGrid from '@revolist/vue3-datagrid';
import { PivotPlugin, type PivotConfig } from '@revolist/pivot';
import '@revolist/pivot/styles.css';
import type { createGroupedColumnChart } from '@revolist/charts/grouped-column';
import type { machineWorkload } from './model/metrics.ts';
import type { Translate } from './view-model.ts';

const props = defineProps<{
  rows: ReturnType<typeof machineWorkload>;
  t: Translate;
}>();
const chartHost = useTemplateRef('chartHost');
const pivotPlugins = [PivotPlugin];
const pivot = {
  rows: ['department', 'name'],
  columns: [],
  values: [
    { prop: 'scheduled', aggregator: 'sum', name: props.t('Booked hours') },
    { prop: 'available', aggregator: 'sum', name: props.t('Available hours') },
  ],
  dimensions: [
    { prop: 'department', name: props.t('Department') },
    { prop: 'name', name: props.t('Machine') },
    { prop: 'scheduled', name: props.t('Booked hours') },
    { prop: 'available', name: props.t('Available hours') },
  ],
} satisfies Partial<PivotConfig>;

let chart: Awaited<ReturnType<typeof createGroupedColumnChart>> | undefined;
const stop = watch(
  [chartHost, () => props.rows],
  async ([container, rows], _, onCleanup) => {
    if (!container) return;
    let active = true;
    onCleanup(() => {
      active = false;
      chart?.destroy();
      chart = undefined;
    });
    const { createGroupedColumnChart } =
      await import('@revolist/charts/grouped-column');
    if (!active) return;
    const departments = new Map<
      string,
      { department: string; booked: number; available: number }
    >();
    for (const row of rows) {
      const group = departments.get(row.department) ?? {
        department: row.department,
        booked: 0,
        available: 0,
      };
      group.booked += row.scheduled;
      group.available += row.available;
      departments.set(row.department, group);
    }
    const result = await createGroupedColumnChart({
      container,
      data: [...departments.values()],
      mapping: {
        category: { field: 'department' },
        series: [
          { field: 'booked', label: props.t('Booked hours') },
          { field: 'available', label: props.t('Available hours') },
        ],
      },
    });
    if (active) chart = result;
    else result.destroy();
  },
  { flush: 'post', immediate: true },
);
onBeforeUnmount(stop);
</script>

<template>
  <div class="pp-workload">
    <section>
      <h3>{{ t('Department capacity') }}</h3>
      <div
        ref="chartHost"
        class="pp-chart"
        role="img"
        :aria-label="t('Booked and available hours by department')"
      ></div>
    </section>
    <section>
      <h3>{{ t('Capacity by department and machine') }}</h3>
      <RevoGrid
        class="pp-pivot"
        theme="compact"
        :plugins="pivotPlugins"
        :pivot.prop="pivot"
        :source="rows"
        :col-size="132"
        readonly
      />
    </section>
  </div>
</template>
