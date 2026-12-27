import type { ColumnRegular, DataType } from '@revolist/revogrid';
import type { ReportingConfig } from '@revolist/reporting';

const units = ['Atlas', 'Boreal', 'Cove', 'Delta'];
const close = '2026-08-31';

function monthlyPostings(index: number, month: number, scenario: string) {
  const base = 35_000 + index * 9_500 + month * 1_250;
  const accounts = [
    { account: 'revenue', rate: 1, phase: 0 },
    { account: 'cogs', rate: 0.53 + index * 0.02, phase: 1 },
    { account: 'opex', rate: 0.23, phase: 4 },
    { account: 'tax', rate: 0.042, phase: 6 },
  ];
  const date = '2026-' + String(month).padStart(2, '0') + '-01';
  const unit = units[index];
  return accounts.map(({ account, rate, phase }) => {
    const actual =
      1 + (index - 1) * 0.04 + Math.sin(month + index + phase) * 0.09;
    const factors: Record<string, number> = { AC: actual, PL: 1, FC: 1.04 };
    const partner = base * factors[scenario] * rate;
    // The two channels round independently before the ledger consolidates them.
    const amount = Math.round(partner * 2) + Math.round(partner);
    const id = [unit, date, scenario, account].join('/');
    return { id, unit, date, scenario, account, amount };
  });
}

function createLedger() {
  const records: DataType[] = [];
  for (const index of units.keys()) {
    for (let month = 1; month <= 12; month++) {
      const scenarios = month <= 8 ? ['AC', 'PL', 'FC'] : ['PL', 'FC'];
      for (const scenario of scenarios) {
        records.push(...monthlyPostings(index, month, scenario));
      }
    }
  }
  return records;
}

export const transactions: DataType[] = createLedger();

export const columns: ColumnRegular[] = [
  { prop: 'id', name: 'Posting', pin: 'colPinStart', size: 225 },
  { prop: 'unit', name: 'Unit' },
  { prop: 'date', name: 'Date' },
  { prop: 'scenario', name: 'Scenario' },
  { prop: 'account', name: 'Account' },
  { prop: 'amount', name: 'Amount' },
];

export const report: ReportingConfig = {
  id: 'august-close',
  pivot: {
    rows: ['account'],
    columns: ['scenario'],
    filters: ['unit'],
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
        id: 'grossProfit',
        name: 'Gross profit',
        subtotal: 'bottom',
        children: [
          { id: 'revenue', name: 'Revenue', accounts: ['revenue'] },
          {
            id: 'cogs',
            name: 'COGS',
            accounts: ['cogs'],
            favorable: 'decrease',
          },
        ],
        terms: [
          ['revenue', 1],
          ['cogs', -1],
        ],
      },
      {
        id: 'grossMargin',
        name: 'Gross margin',
        ratio: ['grossProfit', 'revenue'],
        comparison: 'percentagePoints',
        format: {
          preset: 'percent',
          locale: 'en-US',
          options: { minimumFractionDigits: 2 },
        },
      },
      {
        id: 'opex',
        name: 'Operating expenses',
        accounts: ['opex'],
        favorable: 'decrease',
      },
      {
        id: 'operatingIncome',
        name: 'Operating income',
        terms: [
          ['grossProfit', 1],
          ['opex', -1],
        ],
      },
      { id: 'tax', name: 'Taxes', accounts: ['tax'], favorable: 'neutral' },
      {
        id: 'netIncome',
        name: 'Net income',
        terms: [
          ['operatingIncome', 1],
          ['tax', -1],
        ],
      },
    ],
  },
  scenarios: {
    prop: 'scenario',
    actual: { value: 'AC' },
    plan: { value: 'PL' },
    forecast: { value: 'FC' },
    outlook: { combine: { closed: 'actual', remaining: 'forecast' } },
  },
  periods: {
    prop: 'date',
    asOf: close,
    closedThrough: close,
    unitProp: 'unit',
    requireMonthlyOutlook: true,
    windows: ['YTD', 'MTD', 'QTD', 'FY'],
    active: 'YTD',
  },
  comparisons: [{ from: 'actual', against: 'plan' }],
};
