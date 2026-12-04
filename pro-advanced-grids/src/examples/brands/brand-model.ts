import boxIcon from '@fortawesome/fontawesome-free/svgs/solid/box.svg?raw';
import cubeIcon from '@fortawesome/fontawesome-free/svgs/solid/cube.svg?raw';
import chartIcon from '@fortawesome/fontawesome-free/svgs/solid/chart-simple.svg?raw';
import leafIcon from '@fortawesome/fontawesome-free/svgs/solid/leaf.svg?raw';
import mountainIcon from '@fortawesome/fontawesome-free/svgs/solid/mountain-sun.svg?raw';
import sunIcon from '@fortawesome/fontawesome-free/svgs/solid/sun.svg?raw';
import bookIcon from '@fortawesome/fontawesome-free/svgs/solid/book-open.svg?raw';
import starIcon from '@fortawesome/fontawesome-free/svgs/solid/star.svg?raw';
import { demoColors } from '../../../../composables/demo-colors';
import { money, number, total } from '../../shared/workbench-values';
import { initialBrands } from './data/brand-fixtures';
import { brandStyleFixtures } from './data/brand-style-fixtures';
import { brandMonthFixtures } from './data/brand-month-fixtures';
import { monthlyMetric, type BrandMonth } from './brand-month-model';
import type { BrandStyle } from './brand-style-model';
import { comparableGrowth } from './brand-growth';

export const decisions = ['Grow', 'Hold', 'Trim', 'Exit'];
export const ordinal = (value: number) =>
  `${value}${value % 100 >= 11 && value % 100 <= 13 ? 'th' : value % 10 === 1 ? 'st' : value % 10 === 2 ? 'nd' : value % 10 === 3 ? 'rd' : 'th'}`;
export const colors = [
  demoColors.purple,
  demoColors.fuchsia,
  demoColors.blue,
  demoColors.teal,
  demoColors.violet,
  demoColors.orange,
  demoColors.indigo,
  demoColors.pink,
];
// Use the same Font Awesome SVG geometry in headers, section leaders and details.
export const brandMarks = [
  boxIcon,
  cubeIcon,
  chartIcon,
  leafIcon,
  mountainIcon,
  sunIcon,
  bookIcon,
  starIcon,
].map((svg) => {
  const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1];
  const path = svg.match(/<path\b[^>]*\sd="([^"]+)"/)?.[1];
  if (!viewBox || !path) throw new Error('Invalid brand icon');
  return { viewBox, path };
});
export const brandPct = (value: number) => `${value.toFixed(1)}%`;
export const brandCurrency = (value: number) =>
  value >= 1e6
    ? `$${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2, roundingMode: 'halfEven' } as Intl.NumberFormatOptions).format(value / 1e6)}M`
    : value >= 1000
      ? `$${value < 100000 ? (value / 1000).toFixed(1) : Math.round(value / 1000)}k`
      : money(value);
export const brandCount = (value: number) =>
  value >= 10000 ? `${(value / 1000).toFixed(1)}k` : number(Math.round(value));
export const monthLabels = [
  'Oct',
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
];
export const metrics = [
  { group: 'Sales', key: 'sales', label: 'Net Sales', format: brandCurrency },
  { group: 'Sales', key: 'change', label: 'Growth on LY', format: brandPct },
  { group: 'Sales', key: 'orders', label: 'Orders', format: brandCount },
  { group: 'Sales', key: 'average', label: 'Average Order', format: money },
  { group: 'Margin', key: 'margin', label: 'Gross Margin', format: brandPct },
  {
    group: 'Margin',
    key: 'markdown',
    label: 'Markdown',
    format: brandPct,
    lower: true,
  },
  {
    group: 'Margin',
    key: 'returns',
    label: 'Return Rate',
    format: brandPct,
    lower: true,
  },
  {
    group: 'Margin',
    key: 'profitPerStyle',
    label: 'Profit per Style',
    format: brandCurrency,
  },
  {
    group: 'Customers',
    key: 'newCustomers',
    label: 'New Customers',
    format: brandCount,
  },
  {
    group: 'Customers',
    key: 'repeat',
    label: 'Repeat Orders',
    format: brandPct,
  },
  { group: 'Customers', key: 'rating', label: 'Review Rating', format: number },
  {
    group: 'Stock',
    key: 'sellThrough',
    label: 'Sell-through',
    format: brandPct,
  },
  {
    group: 'Stock',
    key: 'agedStock',
    label: 'Aged Stock',
    format: brandPct,
    lower: true,
  },
  {
    group: 'Stock',
    key: 'stockCost',
    label: 'Stock at Cost',
    format: brandCurrency,
  },
] as const;
export type Metric = (typeof metrics)[number];
export type Brand = {
  id: string;
  label: string;
  decision: string;
  color: string;
  months: number[];
  monthData: BrandMonth[];
  styleRecords: BrandStyle[];
  referenceId: string;
  tier: string;
  status: string;
  buyerId: string;
  hue: string;
  since: number;
  firstDrop: string | null;
  orders: number;
  margin: number;
  markdown: number;
  returns: number;
  repeat: number;
  styles: number;
  change: number;
  newCustomers: number;
  rating: number;
  sellThrough: number;
  units: number;
  stockUnits: number;
  stockCost: number;
  agedStock: number;
  isNew: boolean;
};

export function createBrands(): Brand[] {
  return initialBrands.map((fixture, index) => {
    const weights = monthLabels.map(
      (_, month) => 18 + Math.sin(month + index * 0.2) * 7 + (month % 4),
    );
    const sum = total(weights, (value) => value);
    return {
      ...fixture,
      id: `brand${index}`,
      color: colors[index],
      styleRecords: [
        ...brandStyleFixtures[fixture.label as keyof typeof brandStyleFixtures]
          .styles,
      ],
      referenceId:
        brandStyleFixtures[fixture.label as keyof typeof brandStyleFixtures].id,
      tier: brandStyleFixtures[fixture.label as keyof typeof brandStyleFixtures]
        .tier,
      status:
        brandStyleFixtures[fixture.label as keyof typeof brandStyleFixtures]
          .status,
      buyerId:
        brandStyleFixtures[fixture.label as keyof typeof brandStyleFixtures]
          .buyerId,
      hue: brandStyleFixtures[fixture.label as keyof typeof brandStyleFixtures]
        .hue,
      since:
        brandStyleFixtures[fixture.label as keyof typeof brandStyleFixtures]
          .since,
      firstDrop:
        brandStyleFixtures[fixture.label as keyof typeof brandStyleFixtures]
          .firstDrop,
      monthData: [...brandMonthFixtures[fixture.label]],
      rating:
        monthlyMetric(
          brandMonthFixtures[fixture.label],
          'rating',
          fixture.styles,
        ) ?? fixture.rating,
      months: brandMonthFixtures[fixture.label].length
        ? brandMonthFixtures[fixture.label].map((month) => month.net)
        : weights.map((value) => (fixture.sales * value) / sum),
      sellThrough:
        fixture.units + fixture.stockUnits
          ? (fixture.units / (fixture.units + fixture.stockUnits)) * 100
          : 0,
    };
  });
}

export function readBrand(brand: Brand, key: Metric['key']): number {
  if (key === 'sales') return total(brand.months, (value) => value);
  if (key === 'profitPerStyle')
    return brand.styles
      ? ((readBrand(brand, 'sales') * brand.margin) / 100 -
          brand.orders * 9.4 -
          ((brand.units * brand.returns) / 100) * 6.8) /
          brand.styles
      : 0;
  if (key === 'average')
    return brand.orders ? readBrand(brand, 'sales') / brand.orders : 0;
  return brand[key];
}

export function aggregateBrands(items: Brand[], metric: Metric) {
  if (metric.key === 'average') {
    const orders = total(items, (brand) => brand.orders);
    return orders
      ? total(items, (brand) => readBrand(brand, 'sales')) / orders
      : 0;
  }
  const active = items.filter((brand) => readBrand(brand, 'sales') > 0);
  if (metric.key === 'change') {
    return comparableGrowth(
      active.map((brand) => ({
        sales: readBrand(brand, 'sales'),
        change: brand.change,
        isNew: brand.isNew,
      })),
    );
  }
  if (metric.key === 'profitPerStyle') {
    const styles = total(active, (brand) => brand.styles);
    return styles
      ? total(active, (brand) => readBrand(brand, metric.key) * brand.styles) /
          styles
      : 0;
  }
  if (metric.key === 'sellThrough') {
    const units = total(active, (brand) => brand.units);
    const stock = total(active, (brand) => brand.stockUnits);
    return units + stock ? (units / (units + stock)) * 100 : 0;
  }
  if (
    ['margin', 'markdown', 'returns', 'repeat', 'rating', 'agedStock'].includes(
      metric.key,
    )
  ) {
    const weight = (brand: Brand) =>
      metric.key === 'margin'
        ? readBrand(brand, 'sales')
        : metric.key === 'markdown'
          ? readBrand(brand, 'sales') / (1 - brand.markdown / 100)
          : metric.key === 'returns'
            ? brand.units
            : metric.key === 'agedStock'
              ? brand.stockUnits
              : metric.key === 'rating'
                ? total(brand.monthData, (month) => month.reviews)
                : brand.orders;
    const denominator = total(active, weight);
    return denominator
      ? total(active, (brand) => readBrand(brand, metric.key) * weight(brand)) /
          denominator
      : 0;
  }
  return total(active, (brand) => readBrand(brand, metric.key));
}

export function brandMatches(brand: Brand, query: string, decision: string) {
  const key = query.trim().toLowerCase();
  return (
    [brand.label, brand.decision].some((value) =>
      value.toLowerCase().includes(key),
    ) &&
    (decision === 'All decisions' || brand.decision === decision)
  );
}
export function isBrandInReviewQueue(brand: Brand) {
  return brand.decision === 'Trim' || brand.decision === 'Exit';
}
export function projectBrands(
  brands: readonly Brand[],
  query: string,
  decision: string,
  reviewOnly: boolean,
  reverse: boolean,
  metric: Metric,
) {
  const matching = brands.filter((brand) =>
    brandMatches(brand, query, decision),
  );
  const reviewCount = matching.filter(isBrandInReviewQueue).length;
  const visible = matching.filter(
    (brand) => !reviewOnly || isBrandInReviewQueue(brand),
  );
  if (reverse)
    visible.sort((a, b) => readBrand(b, metric.key) - readBrand(a, metric.key));
  return {
    matching,
    visible,
    reviewCount,
    active: visible.filter((brand) => readBrand(brand, 'sales') > 0),
  };
}
