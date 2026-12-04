import { buyers, hueColors } from './brand-details';
import type { Brand } from './brand-model';
export interface BrandDraft {
  label: string;
  tier: string;
  buyer: string;
  status: string;
  decision: string;
  hue: string;
  firstDrop: string | null;
}
export function createBrandDraft(brand?: Brand): BrandDraft {
  return {
    label: brand?.label ?? '',
    tier: brand?.tier ?? 'Partner',
    buyer: buyers[brand?.buyerId ?? 'lucas'],
    status: brand?.status ?? 'Onboarding',
    decision: brand?.decision ?? 'Hold',
    hue: brand?.hue ?? 'teal',
    firstDrop: brand?.firstDrop ?? null,
  };
}
export function brandNameError(
  name: string,
  brands: readonly Brand[],
  current?: Brand,
) {
  const key = (value: string) =>
    value
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  if (!name.trim()) return 'Enter a brand name.';
  if (
    brands.some(
      (item) => item.id !== current?.id && key(item.label) === key(name),
    )
  )
    return 'Another brand has this name.';
  return undefined;
}
export function brandDraftValues(draft: BrandDraft) {
  const hue = draft.hue.toLowerCase();
  return {
    label: draft.label.trim(),
    tier: draft.tier,
    buyerId:
      Object.keys(buyers).find((id) => buyers[id] === draft.buyer) ?? 'lucas',
    status: draft.status,
    decision: draft.decision,
    hue,
    color: hueColors[hue],
    firstDrop: draft.firstDrop || null,
  };
}
export function createBrand(
  draft: BrandDraft,
  brands: readonly Brand[],
): Brand {
  let nextId = 8;
  while (brands.some((brand) => brand.id === `brand${nextId}`)) nextId++;
  return {
    ...brandDraftValues(draft),
    id: `brand${nextId}`,
    referenceId: `brd-new-${nextId}`,
    since: 2026,
    styles: 0,
    months: [],
    monthData: [],
    styleRecords: [],
    orders: 0,
    margin: 0,
    markdown: 0,
    returns: 0,
    repeat: 0,
    change: 0,
    newCustomers: 0,
    rating: 0,
    sellThrough: 0,
    units: 0,
    stockUnits: 0,
    stockCost: 0,
    agedStock: 0,
    isNew: true,
  };
}
