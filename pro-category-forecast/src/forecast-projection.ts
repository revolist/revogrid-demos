import type { MergeData } from '@revolist/revogrid-pro';
import {
  attainment,
  departments,
  months,
  readLine,
  rollup,
  sum,
  type Department,
  type Line,
  type Reading,
} from './forecast-data';
import type { ForecastRow } from './forecast-columns';
export function forecastRow(
  kind: ForecastRow['kind'],
  label: string,
  reading: Reading,
  options: Partial<ForecastRow> = {},
): ForecastRow {
  const ratio = attainment(reading);
  return {
    kind,
    label,
    reading,
    attainment: ratio,
    delta: ratio === null ? null : ratio - 1,
    actualRatio: reading.plan > 0 ? reading.plannedActual / reading.plan : null,
    ...Object.fromEntries(
      months.map((month, index) => [month, reading.months[index]]),
    ),
    ...options,
  };
}
export function projectForecast({
  lines,
  closeMonth,
  growth,
  savedGrowth,
  collapsed,
  compact,
  query,
  department,
  status,
  totalLabel,
}: {
  lines: readonly Line[];
  closeMonth: number;
  growth: ReadonlyMap<Department, number>;
  savedGrowth: ReadonlyMap<Department, number>;
  collapsed: ReadonlySet<Department>;
  compact: boolean;
  query: string;
  department: string;
  status: string;
  totalLabel: string;
}) {
  const normalized = query.trim().toLocaleLowerCase();
  const matching = lines.filter(
    (line) =>
      (!department || line.department === department) &&
      (!status || line.status === status) &&
      [line.name, line.department, line.planner].some((value) =>
        value.toLocaleLowerCase().includes(normalized),
      ),
  );
  const readings = matching.map((line) => ({
    line,
    reading: readLine(line, closeMonth, growth.get(line.department) ?? 0),
  }));
  const totals = rollup(readings.map(({ reading }) => reading));
  const baseline = matching.map((line) =>
    readLine(line, closeMonth, savedGrowth.get(line.department) ?? 0),
  );
  const savedOutlook = sum(baseline.map((reading) => reading.outlook));
  const affected = readings.filter(
    ({ reading }, index) => reading.outlook !== baseline[index].outlook,
  ).length;
  const bands = new Map<Department | 'all', number>([
    ['all', Math.max(1, ...readings.flatMap(({ reading }) => reading.months))],
  ]);
  const merges: MergeData[] = [];
  let firstRow = 0;
  const source = departments.flatMap(({ name, color }) => {
    const group = readings.filter(({ line }) => line.department === name);
    bands.set(
      name,
      Math.max(1, ...group.flatMap(({ reading }) => reading.months)),
    );
    if (!group.length) return [];
    const isCollapsed = collapsed.has(name),
      count = isCollapsed ? 1 : group.length + 1;
    if (!compact && count > 1)
      merges.push({
        row: firstRow,
        rowSpan: count,
        column: 0,
        colType: 'colPinStart',
      });
    firstRow += count;
    const subtotal = rollup(group.map(({ reading }) => reading));
    return [
      forecastRow('department', name, subtotal, {
        department: name,
        color,
        count: group.length,
        growth: growth.get(name),
        collapsed: isCollapsed,
        share: subtotal.months.map((value, month) =>
          totals.months[month] ? value / totals.months[month] : 0,
        ),
      }),
      ...(isCollapsed
        ? []
        : group.map(({ line, reading }) =>
            forecastRow('line', line.name, reading, { department: name, line }),
          )),
    ];
  });
  const visibleDepartments = departments.filter(({ name }) =>
    matching.some((line) => line.department === name),
  );
  return {
    matching,
    readings,
    totals,
    savedOutlook,
    affected,
    bands,
    merges,
    source,
    visibleDepartments,
    allFolded:
      !!visibleDepartments.length &&
      visibleDepartments.every(({ name }) => collapsed.has(name)),
    planned: readings.filter(({ reading }) => reading.plan > 0),
    pinnedBottom: matching.length
      ? [forecastRow('total', totalLabel, totals, { count: matching.length })]
      : [],
  };
}
