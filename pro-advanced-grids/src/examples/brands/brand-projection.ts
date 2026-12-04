import type { MergeData } from '@revolist/revogrid-pro';
import { total } from '../../shared/workbench-values';
import { brandRangeScale } from './brand-range';
import { profitAxisMaximum, styleProfit } from './brand-style-model';
import { monthlyMetric } from './brand-month-model';
import { scoreSection } from './brand-score';
import {
  monthLabels,
  metrics,
  readBrand,
  aggregateBrands,
  type Brand,
  type Metric,
} from './brand-model';

export function projectBrandGrid(
  visible: Brand[],
  active: Brand[],
  selected: Metric,
  reverse: boolean,
  collapsed: ReadonlySet<string>,
  compact: boolean,
) {
  const allStyles = active.flatMap((brand) => brand.styleRecords);
  const profitMaximum = profitAxisMaximum(allStyles);
  const monthlyPoints = (brand: Brand) =>
    brand.monthData.length
      ? brand.monthData.flatMap((month, index) => {
          const value = monthlyMetric([month], selected.key, brand.styles);
          return value === null ? [] : [{ value, index }];
        })
      : brand.months.map((value, index) => ({
          value:
            selected.key === 'sales'
              ? value
              : (readBrand(brand, selected.key) * value) /
                (readBrand(brand, 'sales') / 12),
          index,
        }));
  const rangeScale = brandRangeScale(
    active.flatMap((brand) => monthlyPoints(brand).map((point) => point.value)),
    selected.key === 'markdown' ? 45 : undefined,
  );
  const bestProfit = Math.max(0, ...allStyles.map(styleProfit));
  const maxOrders = Math.max(1, ...allStyles.map((style) => style.orders));
  const monthlyPortfolio = monthLabels.flatMap((month, index) => {
    const data = active.flatMap((brand) =>
      brand.monthData[index] ? [brand.monthData[index]] : [],
    );
    const value = monthlyMetric(
      data,
      selected.key,
      total(active, (brand) => brand.styles),
    );
    return value === null ? [] : [{ month, value }];
  });
  const orderedMonths = monthlyPortfolio
    .slice()
    .sort((a, b) => a.value - b.value);
  const mid = Math.floor(orderedMonths.length / 2);
  const monthlyMedian =
    orderedMonths.length % 2
      ? orderedMonths[mid]?.value
      : orderedMonths.length
        ? (orderedMonths[mid - 1].value + orderedMonths[mid].value) / 2
        : null;
  const ranges: MergeData[] = [];
  const sections = [...new Set(metrics.map(({ group }) => group))];
  const steps: Partial<Record<Metric['key'], number>> = {
    change: 5,
    average: 8,
    margin: 3,
    markdown: 3,
    returns: 2,
    profitPerStyle: 40000,
    repeat: 4,
    rating: 0.15,
    sellThrough: 5,
    agedStock: 4,
  };
  const sectionRanks = new Map(
    sections.map((group) => {
      const comparable = metrics.filter(
        (metric) => metric.group === group && steps[metric.key],
      );
      const ranked = active
        .map((brand) => ({
          brand,
          score: scoreSection(
            comparable.map((metric) => ({
              value:
                metric.key === 'change' && brand.isNew
                  ? null
                  : readBrand(brand, metric.key),
              portfolio: aggregateBrands(active, metric),
              step: steps[metric.key]!,
              lower: 'lower' in metric && metric.lower,
            })),
          ),
        }))
        .filter((entry) => entry.score !== null)
        .sort((a, b) => b.score! - a.score!);
      return [group, ranked] as const;
    }),
  );
  const overallRanks = active
    .map((brand) => ({
      brand,
      score: scoreSection(
        metrics
          .filter((metric) => steps[metric.key])
          .map((metric) => ({
            value:
              metric.key === 'change' && brand.isNew
                ? null
                : readBrand(brand, metric.key),
            portfolio: aggregateBrands(active, metric),
            step: steps[metric.key]!,
            lower: 'lower' in metric && metric.lower,
          })),
      ),
    }))
    .filter((entry) => entry.score !== null)
    .sort((a, b) => b.score! - a.score!);
  if (!reverse) {
    const rankOf = (brand: Brand) => {
      const index = overallRanks.findIndex((entry) => entry.brand === brand);
      return index < 0 ? Number.POSITIVE_INFINITY : index;
    };
    visible.sort((a, b) => rankOf(a) - rankOf(b));
  }
  let start = 0;
  const rows = sections.flatMap((group) => {
    const metricsInGroup = metrics.filter((metric) => metric.group === group);
    const open = !collapsed.has(group);
    if (open && !compact)
      ranges.push({
        row: start,
        rowSpan: metricsInGroup.length + 1,
        column: 0,
        colType: 'colPinStart',
      });
    start += open ? metricsInGroup.length + 1 : 1;
    return [
      { label: `${group} rank`, group, expanded: open, ranking: true },
      ...(open
        ? metricsInGroup.map((metric) => ({
            label: metric.label,
            metric,
            portfolio: aggregateBrands(visible, metric),
            ...Object.fromEntries(
              visible.map((brand) => [brand.id, readBrand(brand, metric.key)]),
            ),
          }))
        : []),
    ];
  });
  if (!compact)
    ranges.push({
      row: 0,
      column: 0,
      colSpan: 2,
      rowType: 'rowPinStart',
      colType: 'colPinStart',
    });
  return {
    allStyles,
    profitMaximum,
    monthlyPoints,
    rangeScale,
    bestProfit,
    maxOrders,
    orderedMonths,
    monthlyMedian,
    steps,
    sectionRanks,
    overallRanks,
    rows,
    ranges,
  };
}
