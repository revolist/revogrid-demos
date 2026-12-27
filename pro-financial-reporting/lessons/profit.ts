import { controls, mountStatement, setTitle, status } from './lesson-grid';
import { postings, profitColumns, profitReport } from './profit-data';

setTitle('Build a profit and loss statement');
const { grid, controller } = await mountStatement(
  profitReport,
  profitColumns,
  postings,
);

status.textContent = 'Select a value to inspect the source records.';
const unsubscribe = controller.subscribe(() => {
  status.textContent = 'Select a value to inspect the source records.';
});
window.addEventListener('pagehide', unsubscribe, { once: true });

grid.addEventListener('reportdrill', ({ detail: { line, cell } }) => {
  const records = cell.contributions.map(({ record, weight, role }) => {
    const scenario = record.version === 'AC' ? 'Actual' : 'Plan';
    const operand = role ? ` ${role}` : '';
    return `${scenario} ${record.account} ${record.amount} × ${weight}${operand}`;
  });
  status.textContent = `${line} • ${records.join(' · ') || 'No source records'}`;
});

const actualCost = postings.find(
  ({ account, version }) => account === 'cost' && version === 'AC',
)!;
const input = document.createElement('input');
input.type = 'number';
input.min = '0';
input.step = '1';
input.required = true;
input.value = String(actualCost.amount);
input.addEventListener('change', () => {
  if (input.reportValidity()) {
    grid.source = postings.map((posting) =>
      posting === actualCost
        ? { ...posting, amount: input.valueAsNumber }
        : posting,
    );
  }
});
const field = document.createElement('label');
field.append('Actual costs (USD) ', input);
const reset = document.createElement('button');
reset.textContent = 'Reset';
reset.addEventListener('click', () => {
  input.value = String(actualCost.amount);
  grid.source = postings;
  controller.reset();
});
controls.append(field, reset);
