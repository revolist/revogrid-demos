/// <reference types="vite/client" />

import { createApp, h, ref, shallowRef } from 'vue';
import { Dropdown } from '@revolist/ui/vue';
import VGrid, { defineCustomElements } from '@revolist/vue3-datagrid';
import '@revolist/revogrid-pro/styles.css';
import {
  ReportingPlugin,
  type ReportController,
  type ReportDrill,
  type ReportWindow,
} from '@revolist/reporting';
import { columns, report, transactions } from '../august';
import './style.css';

const plugins = [ReportingPlugin];
const units = [...new Set(transactions.map((record) => String(record.unit)))];
const windows = report.periods?.windows ?? [];
const detailColumns = [
  ...columns,
  { prop: 'weight', name: 'Weight' },
  { prop: 'role', name: 'Operand' },
];

function selectControl<T extends string>(
  label: string,
  current: T,
  options: readonly T[],
  change: (value: T) => void,
  disabled: boolean,
) {
  return h('div', { class: 'scope-control' }, [
    h('span', label),
    h(Dropdown, {
      modelValue: current,
      source: options.map((value) => ({ label: value || 'All units', value })),
      config: { ariaLabel: label },
      disabled,
      'onUpdate:modelValue': change,
    }),
  ]);
}

function renderScope(
  unit: string,
  period: ReportWindow,
  changeUnit: (value: string) => void,
  changePeriod: (value: ReportWindow) => void,
  disabled: boolean,
) {
  return h('fieldset', { disabled }, [
    h('legend', 'Report scope'),
    selectControl('Business unit', unit, ['', ...units], changeUnit, disabled),
    selectControl('Period', period, windows, changePeriod, disabled),
  ]);
}

function renderDetail(detail: ReportDrill | undefined) {
  if (!detail) {
    return;
  }
  const source = detail.cell.contributions.map(({ record, weight, role }) => ({
    ...record,
    weight,
    role,
  }));
  return h('section', { 'aria-labelledby': 'drill-heading' }, [
    h('h2', { id: 'drill-heading' }, detail.line + ' · Supporting postings'),
    h(VGrid, {
      columns: detailColumns,
      source,
      readonly: true,
      hideAttribution: true,
    }),
  ]);
}

await defineCustomElements();
createApp({
  setup() {
    const controller = shallowRef<ReportController>();
    const drill = shallowRef<ReportDrill>();
    const unit = ref('');
    const period = ref<ReportWindow>(report.periods?.active ?? 'YTD');

    async function gridReady(event: Event) {
      const grid = event.currentTarget as HTMLRevoGridElement;
      const plugin = await grid.getPlugin(ReportingPlugin);
      controller.value = plugin?.controller;
    }

    function changeUnit(value: string) {
      const owner = controller.value;
      if (!owner) {
        return;
      }
      owner.restore({
        ...owner.getSnapshot().view,
        filterSelections: value ? { unit: [value] } : {},
      });
      unit.value = value;
      drill.value = undefined;
    }

    function changePeriod(value: ReportWindow) {
      if (!controller.value) {
        return;
      }
      controller.value.setPeriod(value);
      period.value = value;
      drill.value = undefined;
    }

    return () =>
      h('main', [
        h('h1', 'Income statement · August 2026'),
        h('p', 'USD · Select a value to inspect the supporting postings.'),
        renderScope(
          unit.value,
          period.value,
          changeUnit,
          changePeriod,
          !controller.value,
        ),
        h(VGrid, {
          hideAttribution: true,
          columns,
          source: transactions,
          plugins,
          '.reporting': report,
          onAftergridinit: gridReady,
          onReportdrill: (event: CustomEvent<ReportDrill>) => {
            drill.value = event.detail;
          },
        }),
        renderDetail(drill.value),
      ]);
  },
}).mount('#app');
