import { columns, transactions } from './august';
import { augustReport, periods, unitSelect } from './august-review';
import { bindDrill } from './drill-details';
import { addSelect, mountStatement, setTitle, status } from './lesson-grid';

setTitle('Trace an operating income shortfall');
const { grid, controller } = await mountStatement(
  augustReport(),
  columns,
  transactions,
);
controller.select({ prop: 'unit', value: 'Delta' });
unitSelect('Delta', (unit) => {
  controller.select(unit ? { prop: 'unit', value: unit } : undefined);
});
addSelect('Period', periods, 'MTD', controller.setPeriod);

const clearDrill = bindDrill(grid);
const instructions =
  'Select the operating income difference to trace it to the ledger. Try gross margin to inspect ratio operands.';
status.textContent = instructions;
const unsubscribe = controller.subscribe(() => {
  clearDrill();
  status.textContent = instructions;
});
window.addEventListener('pagehide', unsubscribe, { once: true });
