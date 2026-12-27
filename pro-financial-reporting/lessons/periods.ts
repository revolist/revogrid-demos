import type {
  ReportSelection,
  ReportSnapshot,
  ReportView,
} from '@revolist/reporting';
import { columns, transactions } from './august';
import {
  augustReport,
  incomeSummary,
  periods,
  unitSelect,
} from './august-review';
import {
  addSelect,
  controls,
  mountStatement,
  setTitle,
  status,
} from './lesson-grid';

setTitle('Compare business units across periods');
const { grid, controller } = await mountStatement(
  augustReport(),
  columns,
  transactions,
);
controller.select({ prop: 'unit', value: 'Delta' });

function applySelection() {
  const value = unit.value;
  const mode = selectionMode.value as ReportSelection['mode'];
  controller.select(value ? { prop: 'unit', value, mode } : undefined);
}

const unit = unitSelect('Delta', applySelection);
const period = addSelect('Period', periods, 'MTD', controller.setPeriod);
const selectionMode = addSelect(
  'Unit selection',
  [
    ['filter', 'Filter the statement'],
    ['highlight', 'Highlight the unit'],
  ],
  'filter',
  applySelection,
);

let saved: ReportView | undefined;
const save = document.createElement('button');
save.textContent = 'Save view';
const restore = document.createElement('button');
restore.textContent = 'Restore view';
restore.disabled = true;
save.addEventListener('click', () => {
  saved = controller.getSnapshot().view;
  restore.disabled = false;
});
restore.addEventListener('click', () => {
  if (saved) {
    controller.restore(saved);
  }
});
controls.append(save, restore);

function render(snapshot: ReportSnapshot) {
  const selection = snapshot.view.selection;
  unit.value = String(selection?.value ?? '');
  period.value = snapshot.view.active ?? 'MTD';
  selectionMode.value = selection?.mode ?? 'filter';
  const highlight =
    selection?.mode === 'highlight' ? ` ${selection.value} highlighted.` : '';
  status.textContent = incomeSummary(snapshot) + highlight;
}

render(controller.getSnapshot());
const unsubscribe = controller.subscribe(render);
window.addEventListener('pagehide', unsubscribe, { once: true });

grid.addEventListener('reportdrill', ({ detail }) => {
  status.textContent = `${detail.line} • ${detail.cell.contributions.length} contributions in the current view`;
});
