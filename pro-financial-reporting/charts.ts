import { createChart, createChartDataset } from '@revolist/charts';
import {
  evaluateStatement,
  type ReportController,
  type ReportView,
} from '@revolist/reporting';
import { report, transactions } from './august';

const units = [...new Set(transactions.map(({ unit }) => String(unit)))];
const mapping = {
  category: { field: 'unit' },
  series: [{ field: 'revenue', label: 'Revenue' }],
};

function unitDataset(view: ReportView) {
  const records = units.map((unit) => {
    const rows = evaluateStatement(transactions, {
      ...report,
      pivot: {
        ...report.pivot,
        filterSelections: { ...view.filterSelections, unit: [unit] },
      },
      periods: { ...report.periods!, active: view.active },
    });
    return {
      unit,
      revenue:
        rows.find((row) => row.line.id === 'revenue')?.cells.actual.value ??
        null,
    };
  });
  return createChartDataset(records, mapping);
}

function trendDataset(view: ReportView) {
  const active = view.selection?.mode === 'filter' ? view.selection : undefined;
  const filterSelections = active
    ? { ...view.filterSelections, [active.prop]: [active.value] }
    : view.filterSelections;
  const records = Array.from({ length: 8 }, (_, index) => {
    const month = '2026-' + String(index + 1).padStart(2, '0');
    const rows = evaluateStatement(transactions, {
      ...report,
      pivot: { ...report.pivot, filterSelections },
      periods: { ...report.periods!, asOf: month + '-01', active: 'MTD' },
    });
    const revenue = rows.find((row) => row.line.id === 'revenue')?.cells;
    return { month, actual: revenue?.actual.value, plan: revenue?.plan.value };
  });
  return createChartDataset(records, {
    category: { field: 'month' },
    series: [
      { field: 'actual', label: 'Actual' },
      { field: 'plan', label: 'Plan' },
    ],
  });
}

export async function connectCharts(controller: ReportController) {
  const initial = controller.getSnapshot().view;
  const [unit, trend] = await Promise.all([
    createChart({
      container: document.querySelector<HTMLElement>('#unit-chart')!,
      chartType: 'groupedColumn',
      dataset: unitDataset(initial),
      onNodeClick({ category }) {
        const value = category.path[0];
        if (typeof value === 'string') {
          controller.select({ prop: 'unit', value });
        }
      },
    }),
    createChart({
      container: document.querySelector<HTMLElement>('#trend')!,
      chartType: 'line',
      dataset: trendDataset(initial),
    }),
  ]);
  let period = initial.active;
  const unsubscribe = controller.subscribe(({ view }) => {
    if (view.active !== period) {
      period = view.active;
      void unit.update({ dataset: unitDataset(view) });
    }
    const selected = view.selection?.value;
    const selection =
      typeof selected === 'string'
        ? [{ row: [{ field: 'unit', value: selected }], column: [] }]
        : [];
    void unit.setSelection(selection);
    void trend.update({ dataset: trendDataset(view) });
  });
  return () => {
    unsubscribe();
    unit.destroy();
    trend.destroy();
  };
}
