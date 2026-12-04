import targetIcon from '@fortawesome/fontawesome-free/svgs/solid/bullseye.svg?raw';
import marginIcon from '@fortawesome/fontawesome-free/svgs/solid/chart-line.svg?raw';
import discountIcon from '@fortawesome/fontawesome-free/svgs/solid/tags.svg?raw';
import {
  productPeriodHealth,
  type ProductGuardrails,
} from './product-guardrails';
import type { Product } from './product-model';
export const defaultProductTargets: ProductGuardrails = {
  weeklySalesTarget: 20000,
  marginFloor: 25,
  discountCeiling: 20,
};
export const productTargetEntries = [
  {
    key: 'weeklySalesTarget' as const,
    label: 'Weekly sales target',
    description: 'Revenue target before promotions',
    icon: targetIcon,
    start: 5000,
    end: 40000,
    step: 1000,
    format: (value: number) => `$${value / 1000}K / wk`,
  },
  {
    key: 'marginFloor' as const,
    label: 'Minimum profit margin',
    description: 'Minimum contribution as a share of sales',
    icon: marginIcon,
    start: 0,
    end: 40,
    step: 1,
    format: (value: number) => `${value}%`,
  },
  {
    key: 'discountCeiling' as const,
    label: 'Maximum discount',
    description: 'Keep average discounts below this level',
    icon: discountIcon,
    start: 5,
    end: 40,
    step: 1,
    format: (value: number) => `${value}%`,
  },
];
export function previewProductTargets(
  rows: readonly Product[],
  weeks: number,
  targets: ProductGuardrails,
) {
  const results = rows.map((row) => ({
    row,
    health: productPeriodHealth(
      row.weeks.slice(-weeks),
      row.markdown,
      targets,
      { margin: row.margin, discount: row.discount },
    ),
  }));
  const met = [0, 1, 2].map(
    (index) =>
      results.filter(({ health }) => health.revenue > 0 && health.passes[index])
        .length,
  );
  const statuses = [
    ['On Track', 'on-track'],
    ['At Risk', 'at-risk'],
    ['Off Track', 'off-track'],
    ['No Sales', 'no-sales'],
    ['Returned', 'returned'],
  ] as const;
  const legend = statuses.flatMap(([label, tone]) => {
    const count = results.filter(
      ({ row, health }) => (row.disposition ?? health.status) === label,
    ).length;
    if (!count && (label === 'Returned' || label === 'No Sales')) return [];
    return [
      {
        id: tone,
        label: `${label} ${count}`,
        className: `product-targets__legend-item is-${tone}`,
      },
    ];
  });
  return { met, legend };
}
