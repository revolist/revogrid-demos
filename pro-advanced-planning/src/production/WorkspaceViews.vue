<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue';
import RevoGrid from '@revolist/vue3-datagrid';
import { GanttPlugin } from '@revolist/gantt';
import {
  EventSchedulerPlugin,
  type EventSchedulerBeforeEventChangeDetail,
} from '@revolist/scheduler';
import type { BeforeSaveDataDetails, ColumnRegular } from '@revolist/revogrid';
import type { Plan, ProductionData } from './model/types.ts';
import { machineWorkload } from './model/metrics.ts';
import {
  ganttConfig,
  orderColumns,
  orderRows,
  projectOperations,
  schedulerConfig,
  toSlot,
  type Translate,
} from './view-model.ts';
const WorkloadView = defineAsyncComponent(() => import('./WorkloadView.vue'));

const props = defineProps<{
  view: 'timeline' | 'orders' | 'capacity' | 'workload';
  plan: Plan;
  data: ProductionData;
  week: number;
  query: string;
  readOnly: boolean;
  locale: string;
  impact?: { direct: readonly string[]; downstream: readonly string[] };
  t: Translate;
}>();
const emit = defineEmits<{
  'edit-order': [id: string, field: string, value: unknown];
  move: [id: string, machineId: string, start: number];
}>();

const orders = computed(() =>
  orderRows(props.data, props.plan, props.t, props.locale).filter((order) => {
    const match = props.query.trim().toLocaleLowerCase(props.locale);
    return [order.id, order.customer, order.product].some((value) =>
      value.toLocaleLowerCase(props.locale).includes(match),
    );
  }),
);
const orderIds = computed(() => new Set(orders.value.map(({ id }) => id)));
const projected = computed(() =>
  projectOperations(
    props.data,
    props.plan,
    orderIds.value,
    props.impact,
    props.t,
  ),
);
const gantt = computed(() => ganttConfig(props.data, props.week, props.t));
const scheduler = computed(() =>
  schedulerConfig(props.data, props.week, !props.readOnly, props.locale),
);
const resources = computed(() =>
  props.data.machines.map((machine) => ({
    id: machine.id,
    name: machine.id,
    group: machine.department,
  })),
);
const columns = computed(() => orderColumns(props.t));
const workload = computed(() => machineWorkload(props.data, props.plan));
const ganttPlugins = [GanttPlugin];
const schedulerPlugins = [EventSchedulerPlugin];
const ganttColumns: ColumnRegular[] = [
  { prop: 'name', name: props.t('Order / operation'), size: 245 },
  { prop: 'machine', name: props.t('Machine'), size: 106 },
  { prop: 'impactLabel', name: props.t('Status'), size: 104 },
];
const noColumns: ColumnRegular[] = [];

function editOrder(event: CustomEvent<BeforeSaveDataDetails>) {
  event.preventDefault();
  if (props.readOnly) return;
  const { model, prop, val } = event.detail;
  emit('edit-order', String(model.id), String(prop), val);
}

function editScheduler(
  event: CustomEvent<EventSchedulerBeforeEventChangeDetail>,
) {
  event.preventDefault();
  if (props.readOnly) return;
  const { action, eventId, event: before, changes } = event.detail;
  if (action !== 'move' || !before || eventId == null) return;
  const start = toSlot(
    props.data,
    changes.startDateTime ?? before.startDateTime,
  );
  const machine =
    changes.resourceId ?? changes.resourceIds?.[0] ?? before.resourceId;
  if (machine) emit('move', String(eventId), String(machine), start);
}
</script>

<template>
  <RevoGrid
    v-if="view === 'orders'"
    key="orders"
    class="pp-grid"
    v-bind="{ 'data-testid': 'orders-grid' }"
    theme="compact"
    :source="orders"
    :columns="columns"
    :readonly="readOnly"
    :row-size="37"
    resize
    @beforeedit="editOrder"
  />
  <RevoGrid
    v-else-if="view === 'timeline'"
    key="timeline"
    class="pp-grid"
    v-bind="{ 'data-testid': 'timeline-grid' }"
    theme="compact"
    :source="projected.rows"
    :columns="ganttColumns"
    :plugins="ganttPlugins"
    :gantt.prop="gantt"
    :gantt-dependencies.prop="projected.dependencies"
    :row-size="35"
    readonly
  />
  <RevoGrid
    v-else-if="view === 'capacity'"
    key="capacity"
    class="pp-grid"
    v-bind="{ 'data-testid': 'capacity-grid' }"
    theme="compact"
    :source="projected.events"
    :columns="noColumns"
    :plugins="schedulerPlugins"
    :row-size="41"
    :event-scheduler.prop="scheduler"
    :event-scheduler-resources.prop="resources"
    @event-scheduler-before-event-change="editScheduler"
  />
  <WorkloadView v-else :rows="workload" :t="t" />
</template>
