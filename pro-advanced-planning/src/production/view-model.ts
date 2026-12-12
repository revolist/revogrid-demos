import type { GanttPluginConfig, DependencyEntity } from '@revolist/gantt';
import type { ColumnRegular } from '@revolist/revogrid';
import {
  formatIsoDateInTimeZone,
  formatIsoDateTime,
  formatTimeOfDay,
  parseTimelineInstantValue,
  type ViewFieldMap,
} from '@revolist/revogrid-pro';
import type {
  EventSchedulerConfig,
  EventSchedulerEventEntity,
} from '@revolist/scheduler';
import { orderOutcomes } from './model/metrics.ts';
import {
  indexData,
  placementsById,
  slotMs,
  slotsPerDay,
  type Plan,
  type ProductionData,
} from './model/types.ts';

export type Translate = (
  message: string,
  values?: Record<string, string | number>,
) => string;

export function translator(messages?: Record<string, string>): Translate {
  return (message, values) =>
    (messages?.[message] ?? message).replace(
      /\{(\w+)\}/g,
      (token, key: string) => String(values?.[key] ?? token),
    );
}

export function asIso(data: ProductionData, slot: number) {
  return formatIsoDateTime(new Date(data.epoch + slot * slotMs));
}

export function toSlot(data: ProductionData, value: string) {
  return (
    ((parseTimelineInstantValue(value)?.getTime() ?? NaN) - data.epoch) / slotMs
  );
}

function dateAt(data: ProductionData, slot: number) {
  return formatIsoDateInTimeZone(new Date(data.epoch + slot * slotMs), 'UTC');
}

export const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;

export function viewFormatters(locale: string, data: ProductionData) {
  const dollars = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  });
  const calendar = new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const dateTime = new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });
  return {
    money: (value: number) => dollars.format(value),
    date: (value: number) => calendar.format(data.epoch + value * slotMs),
    time: (value: number) => dateTime.format(data.epoch + value * slotMs),
  };
}

const ganttFields = {
  id: 'id',
  title: 'name',
  start: 'startDate',
  end: 'endDate',
  color: 'color',
} satisfies ViewFieldMap;
const schedulerFields = {
  id: 'id',
  title: 'title',
  start: 'startDateTime',
  end: 'endDateTime',
  color: 'color',
  resourceId: 'resourceId',
} satisfies ViewFieldMap;

function plantHours(data: ProductionData, includeOvertime: boolean) {
  const starts = data.shifts.map(({ start }) => start);
  const ends = data.shifts.map(({ end, overtimeEnd }) =>
    includeOvertime ? overtimeEnd : end,
  );
  const start = starts.length ? Math.min(...starts) : 0;
  const end = ends.length ? Math.max(...ends) : slotsPerDay;
  return {
    hours: (end - start) / 2,
    range: {
      start: formatTimeOfDay(start * 30),
      end: end === slotsPerDay ? '24:00' : formatTimeOfDay(end * 30),
    },
  };
}

export function ganttConfig(
  data: ProductionData,
  week: number,
  t: Translate,
): GanttPluginConfig {
  const start = week * 7 * slotsPerDay;
  const date = dateAt(data, start);
  const endDate = dateAt(data, start + 7 * slotsPerDay - 1);
  const regular = plantHours(data, false);
  const workingDays = [
    ...new Set(
      data.shifts.flatMap(({ weekdays }) =>
        weekdays.map((day) => (day + 1) % 7),
      ),
    ),
  ];
  return {
    id: 'production',
    name: t('Production timeline'),
    version: '1',
    currency: 'USD',
    timeZone: 'UTC',
    primaryCalendarId: 'plant',
    statusDate: date,
    updatedAt: asIso(data, 0),
    fields: ganttFields,
    readOnly: true,
    initialTimelineWidth: '61%',
    timelinePrecision: 'hour',
    zoomPreset: 'six-hour-day',
    scheduling: { taskModeDefault: 'manual' },
    weekStartsOn: 1,
    timelineRange: { startDate: date, endDate },
    taskWindow: { startDate: date, endDate },
    contextMenu: false,
    allowTaskCreate: false,
    visuals: { showTaskLabels: false },
    calendars: [
      {
        id: 'plant',
        name: t('Plant calendar'),
        timeZone: 'UTC',
        workingDays,
        workingHours: regular.range,
        hoursPerDay: regular.hours,
        holidays: [],
      },
    ],
  };
}

export function schedulerConfig(
  data: ProductionData,
  week: number,
  editable: boolean,
  locale: string,
): EventSchedulerConfig {
  const start = week * 7 * slotsPerDay;
  return {
    fields: schedulerFields,
    view: 'resourceTimeline',
    weekStartDate: dateAt(data, start),
    dateRange: {
      start: dateAt(data, start),
      end: dateAt(data, start + 7 * slotsPerDay - 1),
    },
    locale,
    timeZone: 'UTC',
    weekStartsOn: 1,
    slotMinutes: 120,
    snapMinutes: 30,
    timeRange: plantHours(data, data.allowOvertime).range,
    rowSize: 41,
    resourceTimelineRowSizing: false,
    resourceColumnSize: 146,
    timelineColumnSize: 64,
    editable,
    allowCreate: false,
    allowMove: editable,
    allowResize: false,
    allowDelete: false,
    allowMultiResourceAssignment: false,
    keyboardShortcuts: false,
    contextMenu: false,
    currentTimeMarker: false,
    conflicts: { enabled: false },
  };
}

const productionColors = ['#148575', '#4168b0', '#7861a8'];

export function projectOperations(
  data: ProductionData,
  plan: Plan,
  orderIds: ReadonlySet<string>,
  impact:
    | { direct: readonly string[]; downstream: readonly string[] }
    | undefined,
  t: Translate,
) {
  const byId = placementsById(plan);
  const index = indexData(data);
  const departments = [
    ...new Set(data.machines.map((machine) => machine.department)),
  ];
  const direct = new Set(impact?.direct);
  const downstream = new Set(impact?.downstream);
  const rows = [];
  const dependencies: DependencyEntity[] = [];
  const events: EventSchedulerEventEntity[] = [];
  const visible = new Set<string>();
  for (const operation of data.operations) {
    if (!orderIds.has(operation.orderId)) continue;
    const placement = byId.get(operation.id);
    if (!placement) continue;
    const machine = index.machines.get(placement.machineId)!;
    const title = `${operation.orderId} · ${t(operation.name)}`;
    const status = direct.has(operation.id)
      ? t('Direct impact')
      : downstream.has(operation.id)
        ? t('Downstream')
        : t('Scheduled');
    const color = direct.has(operation.id)
      ? '#c35131'
      : downstream.has(operation.id)
        ? '#c08525'
        : productionColors[
            departments.indexOf(machine.department) % productionColors.length
          ];
    const startDate = asIso(data, placement.start);
    const endDate = asIso(data, placement.end);
    rows.push({
      id: operation.id,
      type: 'task',
      name: title,
      startDate,
      endDate,
      machine: machine.id,
      color,
      impactLabel: status,
      manuallyScheduled: true,
    });
    visible.add(operation.id);
    events.push({
      id: operation.id,
      title: operation.orderId,
      resourceId: machine.id,
      startDateTime: startDate,
      endDateTime: endDate,
      color,
      notes: [
        t(operation.name),
        index.employees.get(placement.employeeId)?.name,
        status,
      ].join(' · '),
    });
  }
  for (const operation of data.operations) {
    if (!visible.has(operation.id)) continue;
    for (const predecessor of operation.predecessors) {
      if (!visible.has(predecessor)) continue;
      dependencies.push({
        id: `${predecessor}:${operation.id}`,
        predecessorTaskId: predecessor,
        successorTaskId: operation.id,
        type: 'finish-to-start',
        lagDays: 0,
      });
    }
  }
  for (const [i, downtime] of [
    ...data.maintenance,
    ...plan.outages,
  ].entries()) {
    events.push({
      id: `maintenance-${i}`,
      title: t(downtime.reason),
      resourceId: downtime.machineId,
      startDateTime: asIso(data, downtime.start),
      endDateTime: asIso(data, downtime.end),
      color: plan.outages.includes(downtime) ? '#c35131' : '#72909c',
      readonly: true,
    });
  }
  return { rows, events, dependencies };
}

export function orderRows(
  data: ProductionData,
  plan: Plan,
  t: Translate,
  locale: string,
) {
  const money = viewFormatters(locale, data).money;
  const materials = new Map<string, number>();
  for (const { orderId, materialReady } of data.operations) {
    materials.set(
      orderId,
      Math.max(materials.get(orderId) ?? 0, materialReady),
    );
  }
  return orderOutcomes(data, plan).map(({ order, finish, delay }) => ({
    ...order,
    priority: String(order.priority),
    due: asIso(data, order.due).slice(0, 16),
    forecast:
      finish === null
        ? '—'
        : asIso(data, finish).slice(0, 16).replace('T', ' '),
    material: asIso(data, materials.get(order.id) ?? order.release)
      .slice(0, 16)
      .replace('T', ' '),
    delivery:
      delay === null
        ? t('Unscheduled')
        : delay > 0
          ? t('Late by {hours} h', { hours: delay / 2 })
          : t('On time'),
    value: money(order.value),
  }));
}

export function orderColumns(t: Translate): ColumnRegular[] {
  return [
    {
      prop: 'id',
      name: t('Work order'),
      size: 125,
      pin: 'colPinStart',
      readonly: true,
      sortable: true,
    },
    {
      prop: 'product',
      name: t('Product'),
      size: 160,
      readonly: true,
      sortable: true,
    },
    {
      prop: 'customer',
      name: t('Customer'),
      size: 166,
      readonly: true,
      sortable: true,
    },
    { prop: 'priority', name: t('Priority (1–3)'), size: 116, sortable: true },
    { prop: 'due', name: t('Due (UTC)'), size: 164, sortable: true },
    {
      prop: 'forecast',
      name: t('Forecast (UTC)'),
      size: 162,
      readonly: true,
      sortable: true,
    },
    { prop: 'delivery', name: t('Delivery'), size: 122, readonly: true },
    {
      prop: 'material',
      name: t('Material ready (UTC)'),
      size: 165,
      readonly: true,
    },
    { prop: 'value', name: t('Order value'), size: 111, readonly: true },
  ];
}
