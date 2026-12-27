/// <reference types="vite/client" />
import { defineCustomElements } from '@revolist/revogrid/loader';
import {
  ContextMenuPlugin,
  type GridNotesConfig,
  GridNotesPlugin,
  IndexedDbGridNoteAdapter,
  ExportExcelPlugin,
} from '@revolist/revogrid-pro';
import '@revolist/revogrid-pro/styles.css';
import { createDropdownControl } from '@revolist/ui/dropdown/control';
import { createChart } from '@revolist/charts';
import {
  ReportingPlugin,
  createReportBookmarkStore,
  statementWaterfall,
  type ReportSnapshot,
  type ReportDrill,
  type ReportWindow,
} from '@revolist/reporting';
import { connectCharts } from './charts';
import { report, transactions, columns } from './august';

await defineCustomElements();
const grid = document.createElement('revo-grid');
grid.hideAttribution = true;
grid.plugins = [
  ReportingPlugin,
  ExportExcelPlugin,
  ContextMenuPlugin,
  GridNotesPlugin,
];
const notes = new IndexedDbGridNoteAdapter({
  scope: 'reporting-demo:analyst:august-close',
});
const gridNotes: GridNotesConfig = {
  adapter: notes,
  getCurrentUser: () => ({ id: 'demo', name: 'Analyst' }),
  getRowId: (row) => row.__reportKey ?? row.id,
  getRowLabel: (row) => row.__statement ?? row.account,
};
Object.assign(grid, { gridNotes });
grid.columns = columns;
grid.source = transactions;
grid.reporting = report;
document.querySelector('main')!.append(grid);
const plugin = await grid.getPlugin(ReportingPlugin);
const controller = plugin!.controller!;
const periods = report.periods!;
const units = [...new Set(transactions.map((row) => row.unit))];
const unit = createDropdownControl(document, {
  source: [
    { label: 'All units', value: '' },
    ...units.map((value) => ({ label: value, value })),
  ],
  value: '',
  config: { ariaLabelledBy: 'unit-label' },
});
const period = createDropdownControl<ReportWindow>(document, {
  source: periods.windows.map((value) => ({ label: value, value })),
  value: periods.active,
  config: { ariaLabelledBy: 'period-label' },
});
document.querySelector('#unit')!.append(unit.element);
document.querySelector('#period')!.append(period.element);
const panel = document.querySelector('section')!;
const details = document.createElement('revo-grid');
details.hideAttribution = true;
details.id = 'details';
details.readonly = true;
details.columns = [
  ...columns,
  { prop: 'weight', name: 'Weight' },
  { prop: 'role', name: 'Operand' },
  { prop: 'side', name: 'Comparison side' },
];
grid.addEventListener('reportdrill', (event) => {
  const { line, cell, prop } = (event as CustomEvent<ReportDrill>).detail;
  document.querySelector('#line')!.textContent =
    line +
    ' · ' +
    prop +
    ' · ' +
    cell.contributions.length +
    (cell.contributions.length === 1 ? ' posting' : ' postings');
  const comparison = cell.comparison;
  document.querySelector('#operands')!.textContent = comparison
    ? [
        comparison.from,
        comparison.fromValue ?? 'missing',
        'vs',
        comparison.against,
        comparison.againstValue ?? 'missing',
      ].join(' ')
    : '';
  details.source = cell.contributions.map(({ record, weight, role, side }) => ({
    ...record,
    weight,
    role,
    side,
  }));
  panel.hidden = false;
  if (!details.isConnected) {
    panel.append(details);
  }
});

function bridge(snapshot: ReportSnapshot) {
  return statementWaterfall(snapshot, 'actual', [
    { id: 'revenue', operation: 'add' },
    { id: 'cogs', operation: 'subtract' },
    { id: 'grossProfit', operation: 'total' },
    { id: 'opex', operation: 'subtract' },
    { id: 'operatingIncome', operation: 'total' },
    { id: 'tax', operation: 'subtract' },
    { id: 'netIncome', operation: 'total' },
  ]);
}
const chart = await createChart({
  container: document.querySelector<HTMLElement>('#chart')!,
  chartType: 'waterfall',
  dataset: bridge(controller.getSnapshot()),
});
const stopCharts = await connectCharts(controller);
const unsubscribe = controller.subscribe((snapshot) => {
  panel.hidden = true;
  const selected = snapshot.view.selection?.value;
  unit.value = typeof selected === 'string' ? selected : '';
  period.value = snapshot.view.active ?? periods.active;
  details.source = [];
  void chart.update({ dataset: bridge(snapshot) });
});
unit.onChange = (value) => {
  controller.select(value ? { prop: 'unit', value } : undefined);
};
period.onChange = (value) => controller.setPeriod(value);
document.querySelector<HTMLButtonElement>('#export')!.onclick = async () => {
  const exporter = await grid.getPlugin(ExportExcelPlugin);
  await exporter!.export();
};
const bookmarks = createReportBookmarkStore({
  scope: 'reporting-demo:analyst',
  reportId: report.id!,
});
const status = document.querySelector('#bookmark-status')!;
document.querySelector<HTMLButtonElement>('#save-view')!.onclick = () => {
  bookmarks.save('August view', controller.getSnapshot().view);
  status.textContent = 'View saved';
};
document.querySelector<HTMLButtonElement>('#restore-view')!.onclick = () => {
  try {
    const saved = bookmarks.load('August view');
    if (saved) {
      controller.restore(saved);
    }
    status.textContent = saved ? 'View restored' : 'No saved view';
  } catch {
    status.textContent = 'Saved view is invalid or unavailable';
  }
};
window.addEventListener(
  'pagehide',
  () => {
    unsubscribe();
    stopCharts();
    unit.destroy();
    period.destroy();
    void notes.destroy();
    chart.destroy();
  },
  { once: true },
);
