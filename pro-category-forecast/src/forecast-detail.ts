import {
  attainment,
  departments,
  months,
  quarterlyReadings,
  readLine,
  sum,
  type Line,
} from './forecast-data';
import { signed, type ForecastText } from './forecast-columns';
export const forecastCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
export const forecastCompactCurrency = {
  format(value: number) {
    return value >= 1e6
      ? `$${(Math.floor(value / 10000) / 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}M`
      : `$${Math.round(value / 1000)}k`;
  },
};
export function displayForecastId(id: string) {
  const index = /^line-(\d+)$/.exec(id);
  return index ? `RDF-${String(Number(index[1]) + 1).padStart(4, '0')}` : id;
}
export function orderedForecastLines(
  lines: readonly Line[],
  query: string,
  department: string,
  status: string,
) {
  const needle = query.trim().toLocaleLowerCase();
  return departments.flatMap(({ name }) =>
    lines.filter(
      (line) =>
        line.department === name &&
        (!department || line.department === department) &&
        (!status || line.status === status) &&
        [line.name, line.department, line.planner].some((value) =>
          value.toLocaleLowerCase().includes(needle),
        ),
    ),
  );
}
export function forecastDetail(
  line: Line,
  closeMonth: number,
  growth: number,
  text: ForecastText,
) {
  const reading = readLine(line, closeMonth, growth),
    ratio = attainment(reading),
    difference = reading.outlook - reading.plan,
    hasPrior = line.prior.some(Boolean);
  const outlook = [
    ['FY26 plan', forecastCurrency.format(reading.plan)],
    ['Actual', forecastCurrency.format(reading.actual)],
    ['Forecast', forecastCurrency.format(reading.forecast)],
    ['Outlook', forecastCurrency.format(reading.outlook)],
    ['FY25', hasPrior ? forecastCurrency.format(sum(line.prior)) : 'None'],
    [
      difference >= 0 ? 'Ahead by' : 'Short by',
      forecastCurrency.format(Math.abs(difference)),
    ],
  ];
  const basis = [
    ['Basis', hasPrior ? 'FY25 same month' : 'Average month to date'],
    [
      'Growth',
      hasPrior
        ? `${signed.format(growth / 100)} on FY25`
        : 'None, no FY25 base',
    ],
    [
      'Open months',
      closeMonth < 11 ? `${months[closeMonth + 1]} to Oct` : 'None',
    ],
  ];
  if (line.status === 'Exit' && line.lastMonth !== undefined)
    basis.push([
      'Last month',
      `${months[line.lastMonth]} ${line.lastMonth < 2 ? 2025 : 2026}`,
    ]);
  return {
    reading,
    ratio,
    outlook,
    basis,
    info: [
      ['Department', line.department],
      ['Planner', line.planner],
      ['Status', line.status === 'Active' ? text.active : line.status],
    ],
    quarters: quarterlyReadings(reading, closeMonth),
  };
}
export function exportForecastLine(
  line: Line,
  reading: ReturnType<typeof readLine>,
) {
  const rows = [
    ['Month', 'FY25', 'FY26'],
    ...months.map((month, i) => [
      `${month} ${i < 2 ? 2025 : 2026}`,
      String(line.prior[i]),
      String(reading.months[i]),
    ]),
  ];
  const url = URL.createObjectURL(
    new Blob([rows.map((row) => row.join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `${line.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
