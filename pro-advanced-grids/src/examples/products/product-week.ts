import { money, pct } from '../../shared/workbench-values';
import type { Product } from './product-model';
/** Values displayed when a user opens a week in the promotion calendar. */
export function productWeekDetails(
  product: Product,
  week: number,
  window: number,
): [string, string][] {
  const revenue = product.data[week] ?? 0,
    previous = product.data[week - window],
    promotion = product.promo[week] ?? 0,
    sample = product.weeks[week];
  const profit =
    product.margin === undefined
      ? (sample?.[3] ?? 0)
      : (revenue * product.margin) / 100;
  const discount =
    product.discount === undefined
      ? sample?.[1]
        ? (sample[2] / sample[1]) * 100
        : 0
      : product.discount;
  return [
    ['Revenue', revenue ? money(revenue) : 'No sales'],
    ['Profit', revenue ? money(profit) : '–'],
    ['Margin', revenue ? pct((profit / revenue) * 100) : '–'],
    [
      'Promotion',
      !revenue
        ? 'No sales'
        : promotion < 0
          ? 'Promotion at a loss'
          : promotion
            ? `${pct(discount)} off`
            : 'Full price',
    ],
    [`${window} weeks before`, previous === undefined ? '–' : money(previous)],
    [
      'Change',
      previous ? `${((revenue / previous - 1) * 100).toFixed(1)}%` : '–',
    ],
  ];
}
