import type { AdvanceFilterPlugin, FilterAst } from '@revolist/revogrid-pro';
import { createSearchActionBar } from '@revolist/ui/native';

export interface ConstructionFilterState {
  query: string;
  filterAst?: FilterAst;
}

export function updateConstructionFilterButton(
  trigger: HTMLButtonElement,
  state: ConstructionFilterState,
  open: boolean,
) {
  trigger.setAttribute('aria-expanded', String(open));
  trigger.dataset.selected = String(open || Boolean(state.filterAst));
}

const quickFilterColumns = [
  'name',
  'wbs',
  'departmentLabel',
  'workArea',
  'resourceName',
  'statusLabel',
];

function setQuickFilter(grid: HTMLRevoGridElement, query: string) {
  const element = grid as HTMLRevoGridElement & {
    quickFilter?: { text: string; columns: string[] };
  };
  element.quickFilter = query.trim()
    ? { text: query, columns: quickFilterColumns }
    : undefined;
}

async function getFilterPlugin(grid: HTMLRevoGridElement) {
  return (await grid.getPlugins()).find(
    (plugin): plugin is AdvanceFilterPlugin =>
      'mountFilterAstEditor' in plugin && 'getFilterAst' in plugin,
  );
}

export function createConstructionSearch(
  document: Document,
  trigger: HTMLButtonElement,
  state: ConstructionFilterState,
) {
  const search = createSearchActionBar(document, {
    label: 'Search schedules',
    placeholder: 'Search schedules…',
    className: 'construction-fabrication__search',
  });
  search.input.value = state.query;
  search.setActions([trigger]);

  const connect = (grid: HTMLRevoGridElement) => {
    const updateQuery = () => {
      state.query = search.input.value;
      setQuickFilter(grid, state.query);
    };
    search.input.addEventListener('input', updateQuery);
    updateQuery();
    grid.addEventListener('filterastchange', () => {
      void getFilterPlugin(grid).then((plugin) => {
        if (grid.isConnected && plugin) {
          state.filterAst = plugin.getFilterAst({ includeQuickFilter: false });
          updateConstructionFilterButton(
            trigger,
            state,
            trigger.getAttribute('aria-expanded') === 'true',
          );
        }
      });
    });
  };

  return { ...search, connect };
}

export async function mountConstructionFilterEditor(
  grid: HTMLRevoGridElement,
  host: HTMLElement,
  close: () => void,
) {
  const plugin = await getFilterPlugin(grid);
  if (!host.isConnected || !plugin) return;
  return plugin.mountFilterAstEditor(host, {
    currentProp: 'name',
    onCancel: close,
  });
}
