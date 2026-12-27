import type { ReportingConfig } from '@revolist/reporting';

export const postings = [
  { account: 'sales', version: 'AC', amount: 1000 },
  { account: 'cost', version: 'AC', amount: 400 },
  { account: 'sales', version: 'PL', amount: 900 },
  { account: 'cost', version: 'PL', amount: 450 },
];

export const profitReport: ReportingConfig = {
  pivot: {
    rows: ['account'],
    columns: ['version'],
    values: [
      {
        prop: 'amount',
        aggregator: 'sum',
        format: {
          preset: 'currency',
          currency: 'USD',
          locale: 'en-US',
          options: { maximumFractionDigits: 0 },
        },
      },
    ],
  },
  statement: {
    accountProp: 'account',
    rows: [
      {
        id: 'profit',
        name: 'Gross profit',
        comparison: 'difference',
        children: [
          {
            id: 'sales',
            name: 'Sales',
            accounts: ['sales'],
            comparison: 'difference',
          },
          {
            id: 'cost',
            name: 'Costs',
            accounts: ['cost'],
            comparison: 'difference',
            favorable: 'decrease',
          },
        ],
        subtotal: 'bottom',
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
};

export const profitColumns = [
  { prop: 'account', name: 'Account' },
  { prop: 'version', name: 'Scenario' },
  { prop: 'amount', name: 'Amount' },
];
