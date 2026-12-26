import type { AfterSortingApplyEvent, SortingConfig } from '@revolist/revogrid';

/** A workspace preference, owned outside the mounted Grid. */
export function createPlanningGridSorting(): SortingConfig {
  return { columns: [] };
}

/** Capture the final sort, not grid providers or virtual row coordinates. */
export function rememberPlanningGridSorting(
  state: SortingConfig,
  detail: AfterSortingApplyEvent,
): void {
  const sorting = detail.sorting ?? {};
  const order = detail.sortingOrder ?? Object.keys(sorting);
  state.columns = order.flatMap((prop) => {
    const value = sorting[prop];
    return value === 'asc' || value === 'desc' ? [{ prop, order: value }] : [];
  });
}

/**
 * Restore once after the new grid has installed its providers and plugins.
 * This also works with Core releases that ignore an initial `sorting` prop.
 */
export function restorePlanningGridSorting(
  state: SortingConfig,
  event: Event,
): void {
  // A filter list or editor can mount a nested revo-grid whose init bubbles.
  if (event.target !== event.currentTarget) return;
  const grid = event.currentTarget as HTMLRevoGridElement | null;
  if (grid && state.columns?.length) {
    grid.sorting = { columns: state.columns.map((column) => ({ ...column })) };
  }
}
