import type { DataType } from '@revolist/revogrid';
import type { ReportingConfig } from '@revolist/reporting';
import { commissionLine } from './commission';

const variance: ReportingConfig = {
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
};

const variancePostings = [
  { account: 'sales', version: 'AC', amount: 1000 },
  { account: 'cost', version: 'AC', amount: 400 },
  { account: 'sales', version: 'PL', amount: 900 },
  { account: 'cost', version: 'PL', amount: 450 },
];

function monthPostings(month: string, postings: typeof variancePostings) {
  return postings.map((posting) => ({
    ...posting,
    id: `${month}/${posting.version}/${posting.account}`,
  }));
}

export const reportingMonths = {
  January: monthPostings('January', variancePostings),
  February: monthPostings('February', [
    { account: 'sales', version: 'AC', amount: 1100 },
    { account: 'cost', version: 'AC', amount: 550 },
    { account: 'sales', version: 'PL', amount: 1050 },
    { account: 'cost', version: 'PL', amount: 450 },
  ]),
};

const monthly: ReportingConfig = {
  ...variance,
  statement: {
    ...variance.statement,
    rows: variance.statement.rows.map((row) =>
      row.ratio ? row : { ...row, comparison: 'difference' },
    ),
  },
};

const subtotal: ReportingConfig = {
  pivot: variance.pivot,
  statement: {
    accountProp: 'account',
    rows: [
      {
        id: 'revenue',
        name: 'Revenue',
        subtotal: 'top',
        children: [
          { id: 'product', name: 'Product sales', accounts: ['product'] },
          { id: 'services', name: 'Services', accounts: ['services'] },
        ],
      },
      { id: 'expense', name: 'Operating expenses', accounts: ['expense'] },
      {
        id: 'income',
        name: 'Operating income',
        terms: [
          ['revenue', 1],
          ['expense', -1],
        ],
      },
    ],
  },
  scenarios: { prop: 'version', actual: { value: 'AC' } },
};

const subtotalPostings = [
  { account: 'product', version: 'AC', amount: 750 },
  { account: 'services', version: 'AC', amount: 250 },
  { account: 'expense', version: 'AC', amount: 600 },
];

const outlook: ReportingConfig = {
  pivot: variance.pivot,
  statement: {
    accountProp: 'account',
    rows: [{ id: 'revenue', name: 'Revenue', accounts: ['sales'] }],
  },
  scenarios: {
    prop: 'version',
    actual: { value: 'AC' },
    forecast: { value: 'FC' },
    outlook: { combine: { closed: 'actual', remaining: 'forecast' } },
  },
  periods: {
    prop: 'postingDate',
    asOf: '2026-03-31',
    closedThrough: '2026-03-31',
    windows: ['FY'],
  },
};

const outlookPostings = [
  { account: 'sales', version: 'AC', postingDate: '2026-03-31', amount: 1000 },
  { account: 'sales', version: 'FC', postingDate: '2026-03-31', amount: 800 },
  { account: 'sales', version: 'AC', postingDate: '2026-04-30', amount: 300 },
  { account: 'sales', version: 'FC', postingDate: '2026-04-30', amount: 1200 },
];

export function commissionPostings(sales: number) {
  return [
    { account: 'sales', version: 'AC', amount: 5_000 },
    { account: 'sales', version: 'AC', amount: sales - 5_000 },
  ];
}

const commission: ReportingConfig = {
  pivot: variance.pivot,
  statement: {
    accountProp: 'account',
    rows: [{ id: 'sales', name: 'Sales', accounts: ['sales'] }, commissionLine],
  },
  scenarios: { prop: 'version', actual: { value: 'AC' } },
};

export type ReportingExample =
  | 'variance'
  | 'monthly'
  | 'subtotal'
  | 'outlook'
  | 'commission';

export const examples: Record<
  ReportingExample,
  {
    report: ReportingConfig;
    postings: DataType[];
  }
> = {
  variance: { report: variance, postings: variancePostings },
  monthly: { report: monthly, postings: reportingMonths.January },
  subtotal: { report: subtotal, postings: subtotalPostings },
  outlook: { report: outlook, postings: outlookPostings },
  commission: { report: commission, postings: commissionPostings(15_000) },
};
