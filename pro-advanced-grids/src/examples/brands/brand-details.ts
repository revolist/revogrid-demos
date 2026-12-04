import { styleProfit } from './brand-style-model';
import {
  colors,
  metrics,
  readBrand,
  aggregateBrands,
  brandCurrency,
  type Brand,
  type Metric,
} from './brand-model';

export const buyers: Record<string, string> = {
  lucas: 'Rafael Costa',
  ingrid: 'Freya Lindholm',
  amara: 'Maya Bennett',
  hana: 'Keira Voss',
  diego: 'Mateo Rivas',
};
export const hueColors: Record<string, string> = {
  blue: colors[0],
  fuchsia: colors[1],
  teal: colors[2],
  lime: colors[3],
  violet: colors[4],
  orange: colors[5],
  slate: colors[6],
  amber: colors[7],
};
export const callNotes: Record<string, string> = {
  Grow: 'Buy deeper next season.',
  Hold: 'Buy as this season.',
  Trim: 'Buy less next season.',
  Exit: 'Sell through with no new buy.',
};
export type BrandTab = 'Overview' | 'Styles' | 'Months' | 'Details';
export const metricSteps: Partial<Record<Metric['key'], number>> = {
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
export const metricValue = (metric: Metric, value: number) =>
  `${metric.key === 'change' && value > 0 ? '+' : ''}${metric.format(value)}`;

export function exportBrandCsv(brand: Brand, visible: Brand[]) {
  const quote = (value: unknown) =>
    `"${String(value ?? '').replace(/"/g, '""')}"`;
  const rows = [
    ['Metric', 'Brand', 'Portfolio'],
    ...metrics.map((metric) => [
      metric.label,
      readBrand(brand, metric.key),
      aggregateBrands(visible, metric),
    ]),
  ];
  const url = URL.createObjectURL(
    new Blob([rows.map((row) => row.map(quote).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `${brand.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-scorecard.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function brandDetail(brand: Brand, visible: Brand[]) {
  const sold = readBrand(brand, 'sales');
  const groups = [...new Set(metrics.map((metric) => metric.group))].map(
    (group) => ({
      group,
      metrics: metrics
        .filter((metric) => metric.group === group)
        .map((metric) => {
          const value = readBrand(brand, metric.key),
            portfolio = aggregateBrands(visible, metric),
            step = metricSteps[metric.key];
          const hasData = sold > 0 && !(metric.key === 'change' && brand.isNew);
          let standing = 'Size line',
            tone = 'muted';
          if (!hasData)
            standing =
              metric.key === 'change' && brand.isNew && sold
                ? 'New'
                : 'No sales';
          else if (step) {
            const difference =
              (value - portfolio) *
              ('lower' in metric && metric.lower ? -1 : 1);
            standing =
              difference >= step
                ? 'Ahead'
                : difference <= -step
                  ? 'Behind'
                  : 'Close';
            tone = standing.toLowerCase();
          }
          return {
            metric,
            value: hasData ? metricValue(metric, value) : '–',
            portfolio: metricValue(metric, portfolio),
            standing,
            tone,
          };
        }),
    }),
  );
  const records = brand.styleRecords;
  const order = [
    'Footwear',
    'Jackets',
    'Base Layers',
    'Packs',
    'Accessories',
    'Camp',
    'Climb',
  ];
  const categories = [...new Set(records.map((style) => style.category))].sort(
    (a, b) => {
      const ai = order.indexOf(a),
        bi = order.indexOf(b);
      return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi) || a.localeCompare(b);
    },
  );
  const minimum = Math.min(0, ...records.map(styleProfit)) * 1.2,
    maximum = Math.max(1, ...records.map(styleProfit)) * 1.1,
    extent = maximum - minimum;
  const zero = (-minimum / extent) * 100,
    maxOrders = Math.max(1, ...records.map((style) => style.orders));
  const signedProfit = (value: number) =>
    `${value < 0 ? '−' : ''}${brandCurrency(Math.abs(value))}`;
  const chart = categories.map((category) => {
    const items = records
      .filter((style) => style.category === category)
      .sort((a, b) => styleProfit(a) - styleProfit(b));
    return {
      category,
      zero,
      minimum: signedProfit(styleProfit(items[0])),
      maximum: signedProfit(styleProfit(items[items.length - 1])),
      points: items.map((style) => {
        const profit = styleProfit(style);
        return {
          name: style.name,
          profit,
          left: Math.max(0, Math.min(100, ((profit - minimum) / extent) * 100)),
          size: 7 + Math.sqrt(style.orders / maxOrders) * 8,
          title: `${style.name}: ${signedProfit(profit)}`,
        };
      }),
    };
  });
  const sortedStyles = records
    .slice()
    .sort((a, b) => styleProfit(b) - styleProfit(a));
  return {
    sold,
    groups,
    chart,
    sortedStyles,
    losses: records.filter((style) => styleProfit(style) < 0).length,
    categories,
  };
}
