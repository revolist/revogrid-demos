import { productDetailFixtures } from './data/product-detail-fixtures';
import { productFixtures } from './data/product-fixtures';
import { productPeriodHealth, type ProductWeek } from './product-guardrails';
import { estimatedWeeksOfCover } from './product-replenishment';
import { total } from '../../shared/workbench-values';

const catalogPositions = [
  '0% 0%',
  '0% 0%',
  '100% 0%',
  '50% 0%',
  '0% 0%',
  '50% 0%',
  '0% 50%',
  '50% 50%',
  '100% 50%',
  '0% 100%',
  '100% 50%',
  '50% 50%',
  '50% 100%',
  '50% 100%',
  '50% 100%',
  '50% 100%',
  '100% 100%',
];

export interface Product {
  label: string;
  sku: string;
  region: string;
  data: number[];
  margin?: number;
  discount?: number;
  markdown: number;
  weeks: ProductWeek[];
  promo: number[];
  photo?: string;
  photoPosition?: string;
  disposition?: string;
  id: string;
  ownerId: string;
  listPrice: number;
  landed: number;
  serve: number;
  onHand: number;
  decision: string | null;
  cap: number | null;
  note: string;
  promotionRules: { key: string; depth: number; lift: number }[];
  activity: { text: string; by: string; when: string }[];
}

export function createProducts(): Product[] {
  return productFixtures.map((fixture, index) => ({
    id: productDetailFixtures[fixture.sku as keyof typeof productDetailFixtures]
      .id,
    ownerId:
      productDetailFixtures[fixture.sku as keyof typeof productDetailFixtures]
        .ownerId,
    listPrice:
      productDetailFixtures[fixture.sku as keyof typeof productDetailFixtures]
        .list,
    landed: fixture.landed,
    serve: fixture.serve,
    onHand:
      productDetailFixtures[fixture.sku as keyof typeof productDetailFixtures]
        .onHand,
    decision:
      productDetailFixtures[fixture.sku as keyof typeof productDetailFixtures]
        .decision,
    cap: productDetailFixtures[
      fixture.sku as keyof typeof productDetailFixtures
    ].cap,
    note: productDetailFixtures[
      fixture.sku as keyof typeof productDetailFixtures
    ].note,
    promotionRules: [
      ...productDetailFixtures[
        fixture.sku as keyof typeof productDetailFixtures
      ].promotions,
    ],
    activity: [
      ...productDetailFixtures[
        fixture.sku as keyof typeof productDetailFixtures
      ].activity,
    ],
    label: fixture.label,
    sku: fixture.sku,
    region: fixture.department,
    photo:
      index < catalogPositions.length
        ? new URL(
            '../../../public/product-photos/catalog-generated.png',
            import.meta.url,
          ).href
        : undefined,
    photoPosition: catalogPositions[index],
    disposition: fixture.returned ? 'Returned' : undefined,
    weeks: fixture.weeks.map((week) => [...week]),
    data: fixture.weeks.map((week) => week[0]),
    markdown: fixture.markdown,
    promo: fixture.weeks.map((week) => (week[5] ? (week[3] < 0 ? -1 : 1) : 0)),
  }));
}

/** Compute period metrics for each matching product before grid filters are applied. */
export function projectProductCandidates(options: {
  rows: readonly Product[];
  query: string;
  weeks: number;
  weeklySalesTarget: number;
  minimumMargin: number;
  maxDiscount: number;
}) {
  const query = options.query.trim().toLowerCase();
  return options.rows
    .filter((row) =>
      [row.label, row.sku, row.region].some((value) =>
        value.toLowerCase().includes(query),
      ),
    )
    .map((row) => {
      const trend = row.data.slice(-options.weeks);
      const priorTrend = row.data.slice(-options.weeks * 2, -options.weeks);
      const prior = total(priorTrend, (value) => value);
      const health = productPeriodHealth(
        row.weeks.slice(-options.weeks),
        row.markdown,
        {
          weeklySalesTarget: options.weeklySalesTarget,
          marginFloor: options.minimumMargin,
          discountCeiling: options.maxDiscount,
        },
        { margin: row.margin, discount: row.discount },
      );
      return {
        ...row,
        product: row,
        subtitle: `ID: ${row.sku}`,
        trend,
        priorTrend,
        revenue: health.revenue,
        change: prior ? (health.revenue / prior - 1) * 100 : null,
        profit: health.profit,
        stockCover: estimatedWeeksOfCover(row.onHand, row.listPrice, row.weeks),
        promo: row.promo.slice(-26),
        score: health.passes.filter(Boolean).length,
        healthScore: health.score,
        guardrailsPassed: health.passes,
        marks: health.marks,
        status: row.disposition ?? health.status,
      };
    });
}

/** Apply the grid filter and guardrail selection to the calculated products. */
export function projectProductView(
  candidates: ReturnType<typeof projectProductCandidates>,
  guardrail?: number,
  matchesFilter?: (
    row: ReturnType<typeof projectProductCandidates>[number],
  ) => boolean,
) {
  const visible = matchesFilter ? candidates.filter(matchesFilter) : candidates;
  const measured = visible.filter((row) => row.revenue > 0);
  const guardrailCounts = [0, 1, 2, 3].map((index) => {
    const eligible =
      index === 3 ? visible.filter((row) => row.stockCover != null) : measured;
    return {
      eligible: eligible.length,
      failures: eligible.filter((row) =>
        index === 3 ? row.stockCover! < 4 : !row.guardrailsPassed[index],
      ).length,
    };
  });
  const displayed =
    guardrail === undefined
      ? visible
      : guardrail === 3
        ? visible.filter((row) => row.stockCover != null && row.stockCover < 4)
        : measured.filter((row) => !row.guardrailsPassed[guardrail]);
  return { visible, measured, guardrailCounts, displayed };
}
