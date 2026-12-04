import { countryOptions, managers } from './sales-details';
import { months, season, type Store } from './sales-model';

export interface StoreDraft {
  label: string;
  country: string;
  format: string;
  status: string;
  manager: string;
  target: number;
  members: number;
}
export function createStoreDraft(store?: Store): StoreDraft {
  return {
    label: store?.label ?? '',
    country: store?.country ?? 'United States',
    format: store?.format ?? 'Standard',
    status: store?.status ?? 'Pre-opening',
    manager: managers[store?.managerId ?? 'mgr_ms'],
    target: store?.target ?? 0,
    members: store?.members ?? 0,
  };
}
export function storeNameError(
  name: string,
  rows: readonly Store[],
  current?: Store,
) {
  const key = (value: string) =>
    value
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  if (!name.trim()) return 'Enter a store name.';
  if (
    rows.some((row) => row.id !== current?.id && key(row.label) === key(name))
  )
    return 'Another store has this name.';
  return undefined;
}
export function storeDraftValues(draft: StoreDraft, store?: Store) {
  const location = countryOptions.find(
    (item) => item.country === draft.country,
  );
  if (!location) throw new Error(`Unknown country: ${draft.country}`);
  const target = Number(draft.target) || 0;
  const monthlyTargets =
    store?.monthlyTargets && store.target
      ? store.monthlyTargets.map((value) => (value * target) / store.target)
      : season.map((value) => value * target);
  return {
    label: draft.label.trim(),
    country: location.country,
    flag: location.flag,
    region: location.region,
    format: draft.format,
    status: draft.status,
    managerId:
      Object.keys(managers).find((id) => managers[id] === draft.manager) ??
      'mgr_ms',
    members: Number(draft.members),
    target,
    monthlyTargets,
    note: draft.status === 'Trading' ? undefined : draft.status,
  };
}
export function createStore(draft: StoreDraft, rows: readonly Store[]): Store {
  let sequence = 1;
  while (rows.some((row) => row.id === `store-new-${sequence}`)) sequence++;
  return {
    ...storeDraftValues(draft),
    id: `store-new-${sequence}`,
    sales: months.map(() => 0),
    missingSales: months.map(() => true),
    priorTarget: null,
    opened: '',
  };
}
