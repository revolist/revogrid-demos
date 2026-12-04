import { number } from '../../shared/workbench-values';
import type { Product } from './product-model';
import { weeklyContribution } from './product-promotion-model';
export const productOwners: Record<string, { name: string; role: string }> = {
  own_ao: { name: 'Maya Bennett', role: 'Senior footwear planner' },
  own_lm: { name: 'Rafael Costa', role: 'Apparel planner' },
  own_is: { name: 'Freya Lindholm', role: 'Camp planner' },
  own_da: { name: 'Mateo Rivas', role: 'Packs and accessories planner' },
  own_hm: { name: 'Keira Voss', role: 'Associate climb planner' },
};
export const productDepartments = [
  'footwear',
  'apparel',
  'packs',
  'camp',
  'climb',
  'accessories',
];
export type ProductDraft = Pick<
  Product,
  | 'label'
  | 'region'
  | 'ownerId'
  | 'listPrice'
  | 'landed'
  | 'serve'
  | 'onHand'
  | 'note'
>;
export function createProductDraft(row?: Product): ProductDraft {
  return {
    label: row?.label ?? '',
    region: row?.region ?? 'footwear',
    ownerId: row?.ownerId ?? 'own_ao',
    listPrice: row?.listPrice ?? 0,
    landed: row?.landed ?? 0.4,
    serve: row?.serve ?? 0.15,
    onHand: row?.onHand ?? 0,
    note: row?.note ?? '',
  };
}
export function productNameError(
  name: string,
  rows: readonly Product[],
  current?: Product,
) {
  const key = (value: string) =>
    value
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  if (!name.trim()) return 'Enter a product name.';
  if (
    rows.some(
      (item) => item.id !== current?.id && key(item.label) === key(name),
    )
  )
    return 'Another product has this name.';
  return undefined;
}
export function updateProduct(row: Product, draft: ProductDraft) {
  const previous = structuredClone(row);
  Object.assign(row, draft);
  row.weeks = row.weeks.map((week) =>
    weeklyContribution(week, row.landed, row.serve),
  );
  row.promo = row.weeks.map((week) => (week[5] ? (week[3] < 0 ? -1 : 1) : 0));
  row.margin = undefined;
  const money = (value: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(value);
  const updates: string[] = [];
  if (row.landed !== previous.landed)
    updates.push(`Landed cost set to ${Math.round(row.landed * 100)}% of list`);
  if (row.serve !== previous.serve)
    updates.push(`Cost to serve set to ${Math.round(row.serve * 100)}% of net`);
  if (row.listPrice !== previous.listPrice)
    updates.push(`List price set to ${money(row.listPrice)}`);
  if (row.onHand !== previous.onHand)
    updates.push(`Inventory set to ${number(row.onHand)} units`);
  if (!updates.length) updates.push('Product updated');
  row.activity.unshift(
    ...updates.map((text) => ({ text, by: 'You', when: 'Today' })),
  );
  return previous;
}
export function createProduct(
  draft: ProductDraft,
  rows: readonly Product[],
): Product {
  let sequence = 1,
    sku = '';
  do {
    sku = `${draft.region.slice(0, 2).toUpperCase()}-NEW${sequence++}`;
  } while (rows.some((item) => item.sku === sku));
  return {
    ...draft,
    id: `product-${sku}`,
    sku,
    decision: null,
    cap: null,
    promotionRules: [],
    activity: [{ text: 'Product added', by: draft.ownerId, when: 'Today' }],
    data: Array(52).fill(0),
    weeks: Array.from({ length: 52 }, () => [0, 0, 0, 0, 0, null]),
    markdown: 0,
    promo: Array(52).fill(0),
  };
}
