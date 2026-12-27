import {
  createReportController,
  type ReportSnapshot,
} from '@revolist/reporting';
import { columns, transactions } from './august';
import {
  augustReport,
  income,
  incomeSummary,
  periods,
  signedDollars,
  units,
} from './august-review';
import { bindDrill } from './drill-details';
import {
  addSelect,
  controls,
  mountStatement,
  setTitle,
  status,
} from './lesson-grid';

setTitle('Investigate the August close');
const report = augustReport();
const { grid, controller } = await mountStatement(
  report,
  columns,
  transactions,
);
const clearDrill = bindDrill(grid);
const comparison = createReportController({ report, source: transactions });
const changes = document.createElement('div');
changes.setAttribute('role', 'group');
changes.setAttribute('aria-label', 'Operating income change by business unit');
controls.prepend(changes);

const period = addSelect('Period', periods, 'MTD', controller.setPeriod);
const reset = document.createElement('button');
reset.textContent = 'Reset review';
reset.addEventListener('click', controller.reset);
controls.append(reset);

const buttons = units.map((unit) => {
  const button = document.createElement('button');
  button.addEventListener('click', () =>
    controller.select({ prop: 'unit', value: unit }),
  );
  changes.append(button);
  return [unit, button] as const;
});

function render(snapshot: ReportSnapshot) {
  clearDrill();
  const active = snapshot.view.active ?? 'MTD';
  period.value = active;
  comparison.setPeriod(active);
  for (const [unit, button] of buttons) {
    comparison.select({ prop: 'unit', value: unit });
    const value = income(comparison.getSnapshot()).difference;
    button.textContent = `${unit} ${value === null ? '—' : signedDollars.format(value)}`;
    button.setAttribute(
      'aria-pressed',
      String(snapshot.view.selection?.value === unit),
    );
  }
  status.textContent = incomeSummary(snapshot);
}

render(controller.getSnapshot());
const unsubscribe = controller.subscribe(render);
window.addEventListener(
  'pagehide',
  () => {
    unsubscribe();
    comparison.dispose();
  },
  { once: true },
);
