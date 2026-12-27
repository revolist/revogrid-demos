import type { ReportDrill, ReportingConfig } from '@revolist/reporting';
import { columns, transactions } from './august';
import { augustReport, dollars, signedDollars } from './august-review';
import { addSelect, mountStatement, setTitle, status } from './lesson-grid';
import { postings, profitColumns, profitReport } from './profit-data';

const examples = {
  margin: 900,
  zero: 0,
  missing: null,
  negative: -900,
};
type Example = keyof typeof examples | 'delta';
type Display = 'native' | 'relative';

function varianceReport(example: Example, display: Display): ReportingConfig {
  const report = example === 'delta' ? augustReport() : profitReport;
  return {
    ...report,
    pivot: {
      ...report.pivot,
      filterSelections: example === 'delta' ? { unit: ['Delta'] } : {},
    },
    statement: {
      ...report.statement,
      rows: report.statement.rows.map((line) =>
        setLineComparison(line, display),
      ),
    },
    varianceScale: { difference: 15_000, percentagePoints: 10, relative: 1 },
  };
}

function setLineComparison(
  line: ReportingConfig['statement']['rows'][number],
  display: Display,
): ReportingConfig['statement']['rows'][number] {
  const native = line.ratio ? 'percentagePoints' : 'difference';
  return {
    ...line,
    comparison: display === 'relative' ? 'relative' : native,
    children: line.children?.map((child) => setLineComparison(child, display)),
  };
}

function source(example: Example) {
  if (example === 'delta') {
    return transactions;
  }
  return postings.map((record) => {
    if (record.version === 'PL' && record.account === 'sales') {
      return { ...record, amount: examples[example] };
    }
    return record;
  });
}

setTitle('Read a budget variance');
const { grid } = await mountStatement(
  varianceReport('margin', 'native'),
  profitColumns,
  postings,
);
const instructions =
  'Select a comparison cell to check the operands and favorability.';
status.textContent = instructions;

function render() {
  const example = scenario.value as Example;
  const display = comparison.value as Display;
  grid.reporting = undefined;
  grid.columns = example === 'delta' ? columns : profitColumns;
  grid.source = source(example);
  grid.reporting = varianceReport(example, display);
  status.textContent = instructions;
}

const scenario = addSelect<Example>(
  'Example',
  [
    ['margin', 'Margin from 50% to 60%'],
    ['delta', 'Delta August expenses'],
    ['zero', 'Zero plan revenue'],
    ['missing', 'Missing plan revenue'],
    ['negative', 'Negative plan revenue'],
  ],
  'margin',
  render,
);

const comparison = addSelect<Display>(
  'Comparison',
  [
    ['native', 'Dollars and percentage points'],
    ['relative', 'Relative change'],
  ],
  'native',
  render,
);

function describe({ line, cell }: ReportDrill) {
  const comparison = cell.comparison;
  if (!comparison) {
    return `${line} • ${cell.contributions.length} contributions`;
  }
  const { fromValue, againstValue, mode } = comparison;
  if (cell.value === null || fromValue === null || againstValue === null) {
    return `${line} • comparison unavailable`;
  }
  if (mode === 'difference') {
    return `${line} • ${dollars.format(fromValue)} actual vs ${dollars.format(againstValue)} plan • ${signedDollars.format(cell.value)} ${cell.status}`;
  }
  return `${line} • ${cell.status} • ${mode === 'relative' ? 'relative change' : 'percentage points'}`;
}

grid.addEventListener('reportdrill', ({ detail }) => {
  status.textContent = describe(detail);
});
