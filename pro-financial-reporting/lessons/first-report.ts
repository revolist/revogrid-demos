import { defineCustomElements } from '@revolist/revogrid/loader';
import { ReportingPlugin, type ReportingConfig } from '@revolist/reporting';
import '@revolist/revogrid-pro/styles.css';

await defineCustomElements();
const grid = document.createElement('revo-grid');
grid.hideAttribution = true;
grid.style.height = '240px';
grid.plugins = [ReportingPlugin];
grid.columns = [
  { prop: 'account', name: 'Account' },
  { prop: 'version', name: 'Scenario' },
  { prop: 'amount', name: 'Amount' },
];
const source = [
  { account: 'sales', version: 'AC', amount: 1000 },
  { account: 'cost', version: 'AC', amount: 400 },
  { account: 'sales', version: 'PL', amount: 900 },
  { account: 'cost', version: 'PL', amount: 450 },
];
const report = {
  // Sum ledger amounts for each account and version.
  pivot: {
    rows: ['account'],
    columns: ['version'],
    values: [
      {
        prop: 'amount',
        aggregator: 'sum',
        format: { preset: 'currency', currency: 'USD' },
      },
    ],
  },
  // Use those totals to build the report rows.
  statement: {
    accountProp: 'account',
    rows: [
      { id: 'sales', name: 'Sales', accounts: ['sales'] },
      {
        id: 'cost',
        name: 'Costs',
        accounts: ['cost'],
        favorable: 'decrease',
      },
      {
        id: 'profit',
        name: 'Gross profit',
        terms: [
          ['sales', 1],
          ['cost', -1],
        ],
      },
      {
        id: 'margin',
        name: 'Gross margin',
        ratio: ['profit', 'sales'],
        format: { preset: 'percent' },
        comparison: 'percentagePoints',
      },
    ],
  },
  scenarios: {
    prop: 'version',
    actual: { value: 'AC' },
    plan: { value: 'PL' },
  },
  comparisons: [{ from: 'actual', against: 'plan' }],
} satisfies ReportingConfig;

grid.source = source;
grid.reporting = report;
const detail = document.createElement('p');
detail.setAttribute('role', 'status');
detail.textContent = 'Select an amount to see its inputs.';
grid.addEventListener('reportdrill', ({ detail: { line, prop, cell } }) => {
  const inputs = cell.contributions.map(({ record, weight, role }) => {
    const operand = role ? ' ' + role : '';
    return `${record.version} ${record.account}${operand} ${record.amount} × ${weight}`;
  });
  detail.textContent = `${line} (${prop}) — ${inputs.join(', ')}`;
});
document.body.append(grid, detail);

const plugin = await grid.getPlugin(ReportingPlugin);
const controller = plugin!.controller!;
const profit = controller
  .getSnapshot()
  .rows.find((row) => row.line.id === 'profit');
console.log(profit?.cells.actual.value); // 600
