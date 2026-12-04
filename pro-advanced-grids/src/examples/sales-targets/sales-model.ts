import type { DataType } from '@revolist/revogrid';
import type { MergeData } from '@revolist/revogrid-pro';
import { total } from '../../shared/workbench-values';
import { attainment, comparablePeriods } from './sales-periods';
import { referenceStores } from './data/sales-reference-fixtures';
import { memberCounts } from './sales-membership';

export const months = [
  'Nov',
  'Dec',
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
];
export const season = [
  0.095, 0.12, 0.065, 0.06, 0.075, 0.08, 0.085, 0.085, 0.09, 0.085, 0.075,
  0.085,
];
export type Region = 'Americas' | 'EMEA' | 'APAC';
type StoreFixture = readonly [Region, string, string, string, string?];
// Fictional store locations and their region and operating context.
export const fixtures: StoreFixture[] = [
  ['Americas', 'Denver Union Station', 'United States', '🇺🇸'],
  ['Americas', 'Minneapolis North Loop', 'United States', '🇺🇸'],
  ['Americas', 'Charlotte South End', 'United States', '🇺🇸'],
  ['Americas', 'Nashville Gulch', 'United States', '🇺🇸', 'Refit'],
  ['Americas', 'Boulder Outlet', 'United States', '🇺🇸'],
  ['Americas', 'Victoria Inner Harbour', 'Canada', '🇨🇦'],
  ['Americas', 'Ottawa ByWard', 'Canada', '🇨🇦'],
  ['Americas', 'Halifax Waterfront', 'Canada', '🇨🇦'],
  ['Americas', 'Guadalajara Americana', 'Mexico', '🇲🇽'],
  ['Americas', 'Puebla Centro', 'Mexico', '🇲🇽'],
  ['Americas', 'Curitiba Batel', 'Brazil', '🇧🇷'],
  ['EMEA', 'Bristol Harbourside', 'United Kingdom', '🇬🇧'],
  ['EMEA', 'Liverpool Baltic Triangle', 'United Kingdom', '🇬🇧'],
  ['EMEA', 'Glasgow Finnieston', 'United Kingdom', '🇬🇧'],
  ['EMEA', 'York Outlet', 'United Kingdom', '🇬🇧'],
  ['EMEA', 'Berlin Kreuzberg', 'Germany', '🇩🇪'],
  ['EMEA', 'Cologne Ehrenfeld', 'Germany', '🇩🇪'],
  ['EMEA', 'Bordeaux Chartrons', 'France', '🇫🇷'],
  ['EMEA', 'Nantes Bouffay', 'France', '🇫🇷', 'Refit'],
  ['EMEA', 'Strasbourg Petite France', 'France', '🇫🇷'],
  ['EMEA', 'Valencia Ruzafa', 'Spain', '🇪🇸'],
  ['EMEA', 'Bilbao Abando', 'Spain', '🇪🇸'],
  ['APAC', 'Kyoto Gion', 'Japan', '🇯🇵'],
  ['APAC', 'Fukuoka Tenjin', 'Japan', '🇯🇵'],
  ['APAC', 'Kobe Outlet', 'Japan', '🇯🇵'],
  ['APAC', 'Brisbane West End', 'Australia', '🇦🇺'],
  ['APAC', 'Adelaide Norwood', 'Australia', '🇦🇺', 'Pre-opening'],
  ['APAC', 'Perth Fremantle', 'Australia', '🇦🇺'],
];
export const regions: Region[] = ['Americas', 'EMEA', 'APAC'];
const compactStoreCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumSignificantDigits: 3,
});
export const storeMoney = (value: number) =>
  compactStoreCurrency.format(value).replace('K', 'k');
export const varianceMoney = (value: number) =>
  value >= 1000 && value < 100000
    ? `$${(value / 1000).toFixed(1)}k`
    : storeMoney(value);
export interface Store {
  label: string;
  region: Region;
  target: number;
  sales: number[];
  country?: string;
  flag?: string;
  monthlyTargets?: number[];
  note?: string;
  id: string;
  format: string;
  status: string;
  managerId: string;
  opened: string;
  priorTarget: number | null;
  missingSales: boolean[];
  members: number;
}
export function createStores(): Store[] {
  return fixtures.map(([region, label, country, flag, note]) => {
    const reference = referenceStores.find((store) => store.name === label);
    if (!reference) throw new Error(`Missing reference store: ${label}`);
    return {
      id: reference.id,
      label,
      region,
      country,
      flag,
      note,
      members: memberCounts[reference.id] ?? 0,
      format: reference.format,
      status: reference.status,
      managerId: reference.managerId,
      opened: reference.opened ?? '',
      priorTarget: reference.priorTarget,
      target: reference.target ?? 0,
      sales: reference.actuals.map((value) => value ?? 0),
      missingSales: reference.actuals.map((value) => value == null),
      monthlyTargets: reference.targets.map((value) => value ?? 0),
    };
  });
}

export function readStores(stores: Store[], month: number) {
  const scores = months.map((_, index) =>
    total(stores, (row) => row.sales[index]),
  );
  const result = comparablePeriods(
    stores.map((store) => ({
      sales: store.sales,
      missingSales: store.missingSales,
      targets: season.map(
        (fraction, index) =>
          store.monthlyTargets?.[index] ?? store.target * fraction,
      ),
    })),
    month,
  );
  return {
    ...result,
    members: total(stores, (store) => store.members),
    history: scores.slice(0, month + 1).map((_, index) => {
      const comparable = stores.filter(
        (row) =>
          !row.missingSales[index] &&
          (row.monthlyTargets?.[index] ?? row.target * season[index]) > 0,
      );
      return comparable.length
        ? total(
            comparable,
            (row) =>
              row.sales[index] -
              (row.monthlyTargets?.[index] ?? row.target * season[index]),
          )
        : null;
    }),
  };
}

export function storeStanding(row: Store, month: number) {
  const ratio = row.missingSales[month]
    ? null
    : attainment(
        row.sales[month],
        row.monthlyTargets?.[month] ?? row.target * season[month],
      );
  return ratio === null
    ? 'No comparison'
    : ratio >= 100
      ? 'On target'
      : Math.round(ratio) >= 95
        ? 'Close'
        : 'Behind';
}

export function projectStoreRows(
  list: Store[],
  month: number,
  sort: string,
  folded: ReadonlySet<Region>,
) {
  const read = (stores: Store[]) => readStores(stores, month);
  const regionCount = new Set(list.map((row) => row.region)).size;
  const grand = {
    label: 'Grand Total',
    total: true,
    subtitle: `${list.length} stores in ${regionCount} regions`,
    ...read(list),
  };
  const ranges: MergeData[] = [];
  let start = 0;
  const data = regions.flatMap((region) => {
    const group = list.filter((row) => row.region === region);
    if (!group.length) return [];
    const expanded = !folded.has(region);
    const subtotal: DataType = {
      label: region + ' Total',
      regionLabel: region,
      group: true,
      expanded,
      subtitle: `${group.length} stores`,
      ...read(group),
    };
    if (!expanded) {
      start++;
      return [subtotal];
    }

    const countryKeys = [
      ...new Set(group.map((row) => row.country ?? row.region)),
    ];
    const stores: DataType[] = countryKeys.flatMap((country) => {
      const byCountry = group.filter(
        (row) => (row.country ?? row.region) === country,
      );
      byCountry.sort((left, right) => {
        if (sort === 'Store name') return left.label.localeCompare(right.label);
        if (sort === 'Monthly sales')
          return right.sales[month] - left.sales[month];
        if (sort === 'Monthly attainment')
          return Number(read([right]).ratio0) - Number(read([left]).ratio0);
        return 0;
      });
      if (byCountry.length > 1) {
        ranges.push({
          row: start,
          rowSpan: byCountry.length,
          column: 0,
          colType: 'colPinStart',
        });
        ranges.push({
          row: start,
          rowSpan: byCountry.length,
          column: 1,
          colType: 'colPinStart',
        });
      }
      const first = country === countryKeys[0];
      start += byCountry.length;
      return byCountry.map((store, index) => ({
        label: store.label,
        country,
        flag: store.flag,
        countryCount: byCountry.length,
        countryHead: index === 0,
        regionHead: first && index === 0,
        regionLabel: region,
        regionSize: group.length,
        store,
        note: store.note,
        ...read([store]),
      }));
    });
    start++;
    return [...stores, subtotal];
  });
  return { data, grand, ranges };
}

export function summarizeStores(list: Store[], month: number) {
  const regionCount = new Set(list.map((row) => row.region)).size;
  const navigation = [
    { value: 'Jump to region', label: 'Jump to region' },
    ...regions.map((region) => {
      const regionStores = list.filter((row) => row.region === region);
      const comparable = regionStores.filter(
        (row) =>
          !row.missingSales[month] &&
          (row.monthlyTargets?.[month] ?? row.target * season[month]) > 0,
      );
      const actual = total(comparable, (row) => row.sales[month]);
      const target = total(
        comparable,
        (row) => row.monthlyTargets?.[month] ?? row.target * season[month],
      );
      const rate = attainment(actual, target);
      return {
        value: region,
        label: `${region} · ${rate === null ? 'No comparison' : `${Math.round(rate)}% of target`}`,
        disabled: regionStores.length === 0,
      };
    }),
  ];
  const largestShortfall = list.reduce<
    { label: string; gap: number } | undefined
  >((largest, row) => {
    if (row.missingSales[month]) return largest;
    const target = row.monthlyTargets?.[month] ?? row.target * season[month];
    const gap = target - row.sales[month];
    return target > 0 && gap > (largest?.gap ?? 0)
      ? { label: row.label, gap }
      : largest;
  }, undefined);

  return { regionCount, navigation, largestShortfall };
}

export function filterStores(
  rows: readonly Store[],
  query: string,
  month: number,
  status: string,
) {
  const key = query.trim().toLowerCase();
  const matching = rows.filter((row) =>
    [row.label, row.region, row.country ?? ''].some((value) =>
      value.toLowerCase().includes(key),
    ),
  );
  return {
    matching,
    list: matching.filter(
      (row) => status === 'All stores' || storeStanding(row, month) === status,
    ),
  };
}
