import {
  compactMoney,
  money,
  number,
  total,
} from '../../shared/workbench-values';
import type { Product } from './product-model';
import {
  productPeriodHealth,
  type ProductGuardrails,
  type ProductWeek,
} from './product-guardrails';
import { productOwners } from './product-editor';
import { productMoney } from './product-renderers';
import { replenishmentEstimate } from './product-replenishment';
import { promotionReport } from './product-promotion-model';
export const productDecisionLabels: Record<string, string> = {
  noChange: 'No Change',
  stopPromos: 'Stop Promos',
  raisePrice: 'Raise Price',
  clearance: 'Clearance',
  cap: 'Cap Discount',
  replenish: 'Review Replenishment',
};
export const productDecisionOptions = [
  'noChange',
  'stopPromos',
  'raisePrice',
  'clearance',
  'replenish',
].map((value) => [value, productDecisionLabels[value]] as const);
export const formatProductDecision = (row: Product) =>
  row.decision === 'cap' && row.cap != null
    ? `Cap at ${Math.round(row.cap * 100)}%`
    : row.decision
      ? (productDecisionLabels[row.decision] ?? row.decision)
      : 'No decision';
export const productWeekLabel = (index: number) =>
  new Date(Date.UTC(2026, 9, 11 - (51 - index) * 7)).toLocaleDateString(
    'en-US',
    { month: 'short', day: 'numeric', timeZone: 'UTC' },
  );
export const signedProductMoney = (value: number) =>
  `${value < 0 ? '−' : '+'}${Math.abs(value) < 1000 ? money(Math.abs(value)) : productMoney(Math.abs(value))}`;
export function productDetail(
  row: Product,
  period: number,
  targets: ProductGuardrails,
) {
  const health = productPeriodHealth(
    row.weeks.slice(-period),
    row.markdown,
    targets,
    { margin: row.margin, discount: row.discount },
  );
  const status = row.disposition === 'Returned' ? 'Returned' : health.status,
    weeks = row.weeks.slice(-period),
    promo = weeks.filter((week) => week[5]),
    promoNet = total(promo, (week) => week[0]),
    revenueTarget = targets.weeklySalesTarget * period;
  const stats: [string, string, string][] = [
    [
      'Revenue',
      health.revenue ? productMoney(health.revenue) : 'No sales',
      revenueTarget
        ? `${Math.round((health.revenue / revenueTarget) * 100)}% of the ${compactMoney(revenueTarget)} target`
        : 'No target',
    ],
    [
      'Profit',
      health.revenue ? productMoney(health.profit) : '–',
      health.revenue
        ? `${(health.margin * 100).toFixed(1)}% margin`
        : 'No sales',
    ],
    [
      'Discount Rate',
      health.revenue ? `${(health.discount * 100).toFixed(1)}%` : '–',
      health.revenue
        ? `${health.discount * 100 >= targets.discountCeiling ? 'Over' : 'Under'} the ${targets.discountCeiling}% ceiling`
        : 'No sales',
    ],
    [
      'Sold on Promo',
      health.revenue
        ? `${((promoNet / health.revenue) * 100).toFixed(1)}%`
        : '–',
      `${promo.length} of ${period} weeks`,
    ],
  ];
  const estimate = replenishmentEstimate(row.onHand, row.listPrice, row.weeks),
    demand =
      estimate == null
        ? 'No recent demand estimate'
        : `${number(Math.round(estimate.averageUnits))} units / week${estimate.demandChange == null ? ' · no prior comparison' : ` · ${estimate.demandChange >= 0 ? '+' : ''}${(estimate.demandChange * 100).toFixed(1)}% vs prior 4 weeks`}`;
  const details: [string, string][] = [
    [
      'Owner',
      `${productOwners[row.ownerId]?.name ?? 'Unassigned'}  ${productOwners[row.ownerId]?.role ?? ''}`,
    ],
    ['Estimated demand', demand],
    [
      'Estimated weeks of cover',
      estimate == null
        ? '–'
        : `${estimate.cover.toFixed(1)} weeks  ${number(row.onHand)} on hand`,
    ],
    [
      'Units to 8 weeks',
      estimate == null
        ? 'No recent demand estimate'
        : `${number(estimate.suggestedUnits)} suggested`,
    ],
    ['Decision', formatProductDecision(row)],
    ['Note', row.note || '–'],
  ];
  const events = promotionReport(
    row.weeks,
    period,
    row.markdown,
    row.landed,
    row.serve,
    row.promotionRules,
  );
  function promotionSummary(
    label: string,
    subset: ProductWeek[],
    payback: number | null,
  ) {
    const sales = total(subset, (w) => w[0]),
      gross = total(subset, (w) => w[1]),
      discount = total(subset, (w) => w[2]),
      profit = total(subset, (w) => w[3]);
    return {
      label,
      description: `${subset.length} weeks${subset.length ? `, ${productMoney(sales / subset.length)} a week` : ''}`,
      breakdown:
        label === 'Promo Weeks' && events.length
          ? `Lift margin ${signedProductMoney(total(events, (event) => event.lift))}, subsidy ${signedProductMoney(total(events, (event) => event.subsidy))}`
          : '',
      depth: gross ? `${((discount / gross) * 100).toFixed(1)}%` : '–',
      net: productMoney(sales),
      profit: signedProductMoney(profit),
      payback: payback === null ? '' : signedProductMoney(payback),
      negative: payback !== null && payback < 0,
    };
  }
  return {
    health,
    status,
    stats,
    details,
    events,
    promo,
    revenuetarget: revenueTarget,
    summaries: [
      promotionSummary(
        'Promo Weeks',
        promo,
        total(events, (event) => event.payback),
      ),
      promotionSummary(
        'Other Weeks',
        weeks.filter((week) => !week[5]),
        null,
      ),
    ],
  };
}
