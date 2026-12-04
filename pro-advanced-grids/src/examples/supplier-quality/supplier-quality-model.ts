import type { MergeData } from '@revolist/revogrid-pro';
import {
  divisions,
  buyers,
  tiers,
  read,
  plot,
  money,
  score,
  rate,
  signed,
  percentChange,
  scoreChange,
  rateChange,
  type Disposition,
  type Division,
  type QualityRow,
  type Reading,
  type Supplier,
} from './data/supplier-quality-data';

export type QualitySortKey = 'score' | 'rate' | 'spend' | 'lots' | 'rejected';
export interface QualityViewOptions {
  suppliers: Supplier[];
  period: string;
  divisionFilter: string;
  exceptions: string;
  query: string;
  groupMode: string;
  expandedDivisions: ReadonlySet<Division>;
  closedTiers: ReadonlySet<string>;
  highlight?: Disposition;
  sortKey?: QualitySortKey;
  descending: boolean;
}
export function qualityMonths(period: string) {
  return period === 'Last 3 months' ? 3 : period === 'Last 6 months' ? 6 : 12;
}
export function filterSuppliers(options: QualityViewOptions) {
  const months = qualityMonths(options.period);
  return options.suppliers.filter((supplier) => {
    if (
      options.divisionFilter !== 'All Divisions' &&
      supplier.division !== options.divisionFilter
    )
      return false;
    if (
      options.query &&
      ![
        supplier.name,
        supplier.division,
        supplier.tier,
        supplier.buyer,
        supplier.status,
      ].some((value) => value.toLowerCase().includes(options.query))
    )
      return false;
    if (options.exceptions === 'All suppliers') return true;
    const reading = read([supplier], months);
    if (options.exceptions === 'Rejected lots') return reading.rejected > 0;
    if (options.exceptions === 'Rework lots') return reading.rework > 0;
    return reading.rejected + reading.rework > 0;
  });
}
export function compareSuppliers(
  a: Supplier,
  b: Supplier,
  months: number,
  sortKey: QualitySortKey | undefined,
  descending: boolean,
) {
  if (!sortKey) return a.id - b.id;
  const value = (reading: Reading) =>
    sortKey === 'score'
      ? (reading.score ?? -1)
      : sortKey === 'rate'
        ? (reading.rate ?? -1)
        : sortKey === 'spend'
          ? reading.spend
          : sortKey === 'lots'
            ? reading.lots.length
            : reading.rejected;
  return (
    (value(read([a], months)) - value(read([b], months))) *
      (descending ? -1 : 1) || a.name.localeCompare(b.name)
  );
}
/** Build the grouped source and merged division cells for all framework views. */
export function projectSupplierQuality(options: QualityViewOptions) {
  const current = filterSuppliers(options);
  const months = qualityMonths(options.period);
  const all = read(current, months);
  const rows: QualityRow[] = [];
  const merges: MergeData[] = [];
  for (const division of divisions) {
    const inDivision = current.filter(
      (supplier) => supplier.division === division,
    );
    if (!inDivision.length) continue;
    const divisionReading = read(inDivision, months);
    const start = rows.length;
    const open = options.expandedDivisions.has(division);
    if (open && options.groupMode !== 'Divisions') {
      for (const tier of tiers) {
        const inTier = inDivision
          .filter((supplier) => supplier.tier === tier)
          .sort((a, b) =>
            compareSuppliers(a, b, months, options.sortKey, options.descending),
          );
        if (!inTier.length) continue;
        const data = read(inTier, months);
        const expanded = !options.closedTiers.has(`${division}:${tier}`);
        rows.push({
          label: tier,
          division,
          tier,
          group: true,
          qualityRowClass: 'quality-subgroup',
          expanded,
          reading: data,
          accepted: data.rate,
          spend: data.spend,
          lots: data.lots.length,
          previous: read(inTier, months, months),
          trend: data.trend,
          plot: plot(data, options.highlight),
        });
        if (expanded && options.groupMode === 'Suppliers')
          for (const supplier of inTier) {
            const reading = read([supplier], months);
            rows.push({
              label: supplier.name,
              division,
              tier,
              supplier,
              reading,
              accepted: reading.rate,
              spend: reading.spend,
              lots: reading.lots.length,
              previous: read([supplier], months, months),
              trend: reading.trend,
              plot: plot(reading, options.highlight),
            });
          }
      }
    } else {
      const data = divisionReading;
      rows.push({
        label: `${inDivision.length} suppliers`,
        division,
        group: true,
        qualityRowClass: 'quality-subgroup',
        expanded: open,
        reading: data,
        accepted: data.rate,
        spend: data.spend,
        lots: data.lots.length,
        previous: read(inDivision, months, months),
        trend: data.trend,
        plot: plot(data, options.highlight),
      });
    }
    if (rows.length === start) continue;
    rows[start].divisionHead = true;
    rows[start].divisionCompact = rows.length - start === 1;
    rows[start].divisionCount = inDivision.length;
    rows[start].divisionReading = divisionReading;
    if (rows.length - start > 1)
      merges.push({
        row: start,
        rowSpan: rows.length - start,
        column: 0,
        colType: 'colPinStart',
      });
  }
  const totalRow = {
    label: `Total ${current.length} suppliers`,
    total: true,
    reading: all,
    accepted: all.rate,
    spend: all.spend,
    lots: all.lots.length,
    previous: read(current, months, months),
    trend: all.trend,
    plot: plot(all, options.highlight),
  };
  return { current, all, rows, merges, totalRow };
}

/** Summary values and comparisons used by each framework's controls. */
export function supplierQualitySummary(suppliers: Supplier[], months: number) {
  const data = read(suppliers, months);
  const previous = read(suppliers, months, months);
  return [
    {
      key: 'rejected' as const,
      label: 'Rejected',
      value: String(data.rejected),
      detail: signed(data.rejected - previous.rejected, 0),
    },
    {
      key: 'score' as const,
      label: 'Avg Score',
      value: score(data),
      detail: scoreChange(data, previous),
    },
    {
      key: 'rate' as const,
      label: 'Accepted',
      value: rate(data),
      detail: rateChange(data, previous),
    },
    {
      key: 'spend' as const,
      label: 'Spend',
      value: money(data.spend),
      detail: percentChange(data.spend, previous.spend),
    },
    {
      key: 'lots' as const,
      label: 'Lots',
      value: String(data.lots.length),
      detail: percentChange(data.lots.length, previous.lots.length),
    },
  ];
}

export interface SupplierDraft {
  name: string;
  division: Division;
  tier: import('./data/supplier-quality-data').Tier;
  status: string;
  buyer: string;
}

/** Initialize the same supplier form in every framework. */
export function createSupplierDraft(
  supplier?: Supplier,
  division: Division = 'Electronics',
  tier: import('./data/supplier-quality-data').Tier = 'Trial',
): SupplierDraft {
  return {
    name: supplier?.name ?? '',
    division: supplier?.division ?? division,
    tier: supplier?.tier ?? tier,
    status: supplier?.status ?? 'Onboarding',
    buyer: supplier?.buyer ?? buyers[0],
  };
}
