import { columnLetter, makeSheet, type CellValue, type RowKind } from './model';

const months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const flat = (value: number) => months.map(() => value);
const grow = (start: number, rate: number) =>
  months.map((_, index) => Math.round((start * (1 + rate) ** index) / 10) * 10);
const repeat = (values: number[], count: number) =>
  values.flatMap((value) => Array<number>(count).fill(value));

interface MonthlyLine {
  kind: RowKind;
  label: string;
  values?: number[];
  formula?: string;
  first?: string;
  year?: string;
}

interface ForecastLine {
  kind: RowKind;
  label?: string;
  B?: CellValue;
  G?: CellValue;
  H?: CellValue;
  quarters?: string | number[];
  projection?: string;
}

const budget: MonthlyLine[] = [
  { kind: 'header', label: 'Line item' },
  { kind: 'section', label: 'Revenue' },
  { kind: 'formula', label: 'Subscriptions', formula: '=Revenue!{c}8' },
  { kind: 'formula', label: 'Services', formula: '=Revenue!{c}13' },
  { kind: 'input', label: 'Partner referrals', values: grow(1200, 0.05) },
  { kind: 'total', label: 'Total revenue', formula: '=SUM({c}3:{c}5)' },
  { kind: 'section', label: 'Direct costs' },
  {
    kind: 'input',
    label: 'Hosting & infrastructure',
    values: grow(6400, 0.025),
  },
  { kind: 'formula', label: 'Payment processing', formula: '={c}6*0.029' },
  { kind: 'input', label: 'Support tooling', values: flat(2100) },
  { kind: 'total', label: 'Total direct costs', formula: '=SUM({c}8:{c}10)' },
  { kind: 'key', label: 'Gross profit', formula: '={c}6-{c}11' },
  { kind: 'percent', label: 'Gross margin', formula: '={c}12/{c}6' },
  { kind: 'section', label: 'Operating expenses' },
  {
    kind: 'input',
    label: 'Payroll · Engineering',
    values: [...repeat([31500], 3), ...repeat([36750], 9)],
  },
  {
    kind: 'input',
    label: 'Payroll · Sales & success',
    values: repeat([18200, 22400], 6),
  },
  { kind: 'input', label: 'Payroll · G&A', values: flat(9800) },
  {
    kind: 'input',
    label: 'Marketing campaigns',
    values: [
      6500, 7000, 8000, 9500, 9500, 8500, 7000, 6500, 9000, 10500, 11000, 9000,
    ],
  },
  {
    kind: 'input',
    label: 'Travel & events',
    values: [
      1200, 1500, 2800, 1400, 1600, 3900, 600, 400, 2200, 4800, 1800, 900,
    ],
  },
  {
    kind: 'input',
    label: 'Professional services',
    values: [
      2400, 2400, 6500, 2400, 2400, 2400, 2400, 2400, 2400, 2400, 2400, 3000,
    ],
  },
  {
    kind: 'input',
    label: 'Recruiting',
    values: [0, 2500, 4000, 0, 0, 3500, 3500, 0, 0, 0, 0, 0],
  },
  {
    kind: 'formula',
    label: 'Vendor costs',
    formula: '=Expenses!$D$15',
    year: '=SUM(B{r}:M{r})',
  },
  {
    kind: 'total',
    label: 'Total operating expenses',
    formula: '=SUM({c}15:{c}22)',
  },
  { kind: 'key', label: 'Operating profit', formula: '={c}12-{c}23' },
  { kind: 'percent', label: 'Operating margin', formula: '={c}24/{c}6' },
  {
    kind: 'formula',
    label: 'Cumulative profit',
    first: '={c}24',
    formula: '={p}26+{c}24',
    year: '=M26',
  },
];

const revenue: MonthlyLine[] = [
  { kind: 'header', label: 'Segment' },
  { kind: 'section', label: 'Subscriptions' },
  { kind: 'input', label: 'Starter plan', values: grow(9200, 0.03) },
  { kind: 'input', label: 'Growth plan', values: grow(21400, 0.035) },
  { kind: 'input', label: 'Scale plan', values: grow(16800, 0.04) },
  {
    kind: 'input',
    label: 'Enterprise contracts',
    values: repeat([30000, 36000, 42000, 48000], 3),
  },
  { kind: 'input', label: 'Usage add-ons', values: grow(3100, 0.05) },
  { kind: 'total', label: 'Total subscriptions', formula: '=SUM({c}3:{c}7)' },
  { kind: 'section', label: 'Services' },
  {
    kind: 'input',
    label: 'Onboarding',
    values: [
      4500, 3000, 6000, 4500, 6000, 7500, 3000, 1500, 6000, 7500, 9000, 4500,
    ],
  },
  {
    kind: 'input',
    label: 'Training',
    values: [
      1800, 2400, 2400, 1800, 3000, 2400, 1200, 600, 2400, 3000, 3600, 1800,
    ],
  },
  { kind: 'input', label: 'Custom reports', values: grow(1500, 0.06) },
  { kind: 'total', label: 'Total services', formula: '=SUM({c}10:{c}12)' },
  { kind: 'key', label: 'Total revenue', formula: '={c}8+{c}13' },
  {
    kind: 'percent',
    label: 'Month-over-month growth',
    first: '',
    formula: '={c}14/{p}14-1',
    year: '',
  },
  { kind: 'percent', label: 'Subscription share', formula: '={c}8/{c}14' },
];

export const categories = [
  'Payroll',
  'Infrastructure',
  'Marketing',
  'Software',
  'Facilities',
  'Travel',
  'Professional services',
];
export const billing = ['Monthly', 'Annual'];
export const statuses = ['Active', 'Renewing', 'Review'];
const expenseHeaders = [
  'Vendor',
  'Category',
  'Billing',
  'Monthly cost',
  'Annual cost',
  'Owner',
  'Status',
  'Renews',
];
const vendors = [
  [
    'Office lease · Lisbon',
    'Facilities',
    'Monthly',
    4200,
    'Inês M.',
    'Active',
    'Dec 2028',
  ],
  [
    'GitHub Enterprise',
    'Software',
    'Annual',
    1260,
    'Tomás R.',
    'Renewing',
    'Mar 2027',
  ],
  [
    'Google Workspace',
    'Software',
    'Monthly',
    1140,
    'Ana F.',
    'Active',
    'Monthly',
  ],
  [
    'Figma Organization',
    'Software',
    'Annual',
    540,
    'Priya S.',
    'Active',
    'Sep 2027',
  ],
  [
    'HubSpot Marketing Hub',
    'Marketing',
    'Annual',
    2400,
    'Daniel K.',
    'Review',
    'Jun 2027',
  ],
  [
    'Datadog',
    'Infrastructure',
    'Monthly',
    1850,
    'Tomás R.',
    'Active',
    'Monthly',
  ],
  [
    'Payroll platform',
    'Payroll',
    'Monthly',
    690,
    'Ana F.',
    'Active',
    'Monthly',
  ],
  [
    'Accounting retainer',
    'Professional services',
    'Monthly',
    1500,
    'Ana F.',
    'Active',
    'Jan 2028',
  ],
  [
    'Business insurance',
    'Facilities',
    'Annual',
    620,
    'Inês M.',
    'Renewing',
    'Apr 2027',
  ],
  [
    'Slack Business+',
    'Software',
    'Monthly',
    910,
    'Priya S.',
    'Active',
    'Monthly',
  ],
  ['Intercom', 'Software', 'Monthly', 980, 'Daniel K.', 'Review', 'Monthly'],
  [
    '1Password Teams',
    'Software',
    'Annual',
    260,
    'Tomás R.',
    'Active',
    'Nov 2027',
  ],
];

const forecastHeaders = [
  'Metric',
  'FY2027 plan',
  'Q1 2028',
  'Q2 2028',
  'Q3 2028',
  'Q4 2028',
  'FY2028',
  'Change',
];
const forecast: ForecastLine[] = [
  { kind: 'header' },
  { kind: 'section', label: 'Assumptions' },
  { kind: 'assumption', label: 'Revenue growth', B: 0.18 },
  { kind: 'assumption', label: 'Cost inflation', B: 0.04 },
  { kind: 'assumption', label: 'Payroll growth', B: 0.09 },
  {
    kind: 'assumption',
    label: 'Quarter weighting',
    quarters: [0.22, 0.24, 0.25, 0.29],
    G: '=SUM(C6:F6)',
  },
  { kind: 'section', label: 'Projection' },
  {
    kind: 'formula',
    label: 'Revenue',
    B: '=Budget!N6',
    quarters: '=$B8*(1+$B$3)*{c}$6',
    G: '=SUM(C8:F8)',
    H: '=G8/B8-1',
  },
  {
    kind: 'formula',
    label: 'Direct costs',
    B: '=Budget!N11',
    quarters: '=$B9*(1+$B$3)*{c}$6',
    G: '=SUM(C9:F9)',
    H: '=G9/B9-1',
  },
  {
    kind: 'key',
    label: 'Gross profit',
    projection: '={c}8-{c}9',
    H: '=G10/B10-1',
  },
  {
    kind: 'formula',
    label: 'Payroll',
    B: '=SUM(Budget!N15:N17)',
    quarters: '=$B11*(1+$B$5)/4',
    G: '=SUM(C11:F11)',
    H: '=G11/B11-1',
  },
  {
    kind: 'formula',
    label: 'Other operating costs',
    B: '=Budget!N23-B11',
    quarters: '=$B12*(1+$B$4)*{c}$6',
    G: '=SUM(C12:F12)',
    H: '=G12/B12-1',
  },
  {
    kind: 'key',
    label: 'Operating profit',
    projection: '={c}10-{c}11-{c}12',
    H: '=G13-B13',
  },
  {
    kind: 'percent',
    label: 'Operating margin',
    projection: '={c}13/{c}8',
    H: '=G14-B14',
  },
];

function monthlyCells(lines: MonthlyLine[]): CellValue[][] {
  return lines.map(
    ({ kind, label, values, formula = '', first, year }, index) => {
      const row = index + 1;
      if (kind === 'header') return [label, ...months, 'FY2027'];
      if (kind === 'section') return [label];
      return [
        label,
        ...months.map(
          (_, month) =>
            values?.[month] ??
            expandFormula(
              month === 0 ? (first ?? formula) : formula,
              month + 1,
              row,
            ),
        ),
        expandFormula(year ?? (values ? '=SUM(B{r}:M{r})' : formula), 13, row),
      ];
    },
  );
}

function expandFormula(template: string, column: number, row: number) {
  return template
    .replaceAll('{c}', columnLetter(column))
    .replaceAll('{p}', columnLetter(column - 1))
    .replaceAll('{r}', String(row));
}

function forecastCells(): CellValue[][] {
  return forecast.map(
    ({ kind, label, B, G, H, quarters, projection }, index) => {
      if (kind === 'header') return forecastHeaders;
      const project = (column: number) =>
        expandFormula(projection ?? '', column, index + 1);
      return [
        label ?? '',
        B ?? project(1),
        ...[2, 3, 4, 5].map((column) =>
          Array.isArray(quarters)
            ? quarters[column - 2]
            : expandFormula(quarters ?? projection ?? '', column, index + 1),
        ),
        G ?? project(6),
        H ?? '',
      ];
    },
  );
}

export function createNorthstarWorkbook() {
  const expenses: CellValue[][] = [
    expenseHeaders,
    ...vendors.map(
      ([vendor, category, cycle, cost, owner, status, renewal], i) => [
        vendor,
        category,
        cycle,
        cost,
        `=D${i + 2}*12`,
        owner,
        status,
        renewal,
      ],
    ),
    [],
    ['Total recurring', '', '', '=SUM(D2:D13)', '=SUM(E2:E13)'],
  ];
  return [
    makeSheet(
      'Budget',
      monthlyCells(budget),
      budget.map(({ kind }) => kind),
    ),
    makeSheet(
      'Revenue',
      monthlyCells(revenue),
      revenue.map(({ kind }) => kind),
    ),
    makeSheet(
      'Expenses',
      expenses,
      expenses.map((_, index) =>
        index === 0 ? 'header' : index === 14 ? 'key' : '',
      ),
    ),
    makeSheet(
      'Forecast',
      forecastCells(),
      forecast.map(({ kind }) => kind),
    ),
  ];
}
