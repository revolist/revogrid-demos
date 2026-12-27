import {
  comparisonProp,
  type ReportingConfig,
  type ReportSnapshot,
  type ReportWindow,
} from '@revolist/reporting';
import { addSelect } from './lesson-grid';
import { report, transactions } from './august';

const actualVsPlan = { from: 'actual', against: 'plan' };
const variance = comparisonProp(actualVsPlan);
export const units = [...new Set(transactions.map(({ unit }) => String(unit)))];

export const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
export const signedDollars = new Intl.NumberFormat('en-US', {
  ...dollars.resolvedOptions(),
  signDisplay: 'exceptZero',
});

export const periods: [ReportWindow, string][] = [
  ['MTD', 'August'],
  ['QTD', 'Quarter to date'],
  ['YTD', 'Year to date'],
];

export function augustReport(): ReportingConfig {
  const { prop, actual, plan } = report.scenarios;
  return {
    ...report,
    pivot: {
      ...report.pivot,
      values: [
        {
          ...report.pivot.values[0],
          format: {
            preset: 'currency',
            currency: 'USD',
            locale: 'en-US',
            options: { maximumFractionDigits: 0, signDisplay: 'exceptZero' },
          },
        },
      ],
    },
    scenarios: { prop, actual, plan },
    periods: {
      ...report.periods!,
      windows: ['MTD', 'QTD', 'YTD'],
      active: 'MTD',
    },
    statement: {
      ...report.statement,
      rows: report.statement.rows.map((line) => {
        if (line.id === 'operatingIncome' || line.id === 'opex') {
          return { ...line, comparison: 'difference' };
        }
        return line;
      }),
    },
    comparisons: [actualVsPlan],
  };
}

export function unitSelect(initial: string, onChange: (unit: string) => void) {
  const options: [string, string][] = units.map((unit) => [unit, unit]);
  return addSelect(
    'Business unit',
    [['', 'All units'], ...options],
    initial,
    onChange,
  );
}

export function income(snapshot: ReportSnapshot) {
  const line = snapshot.rows.find(({ line }) => line.id === 'operatingIncome')!;
  return {
    actual: line.cells.actual.value,
    plan: line.cells.plan.value,
    difference: line.cells[variance].value,
  };
}

export function incomeSummary(snapshot: ReportSnapshot) {
  const { actual, plan, difference } = income(snapshot);
  if (actual === null || plan === null || difference === null) {
    return 'Operating income is unavailable for this view.';
  }
  return `Operating income ${dollars.format(actual)} actual, ${dollars.format(plan)} plan, ${signedDollars.format(difference)} difference.`;
}
