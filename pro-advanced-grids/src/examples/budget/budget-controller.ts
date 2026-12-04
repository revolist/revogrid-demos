import { createBudgetLines } from './budget-model';
import { projectBudgetRows } from './budget-projection';
import { createBudgetColumns } from './budget-columns';
import { createBudgetDialogs } from './budget-dialogs';
import type { BudgetSortKey } from './budget-sort';
import type { Workbench } from '../../shared/workbench-ui';

/** Own the budget data and actions independently of the hosting framework. */
export function createBudgetController(
  bench: Pick<Workbench, 'form' | 'report'>,
  changed: () => void,
) {
  const rows = createBudgetLines();
  const expanded = new Set(['Design', 'Build', 'Utilities', 'Fit-out']);
  const filteredCollapsed = new Set<string>();
  let query = '',
    filter = 'All lines',
    groupBy = 'Workstream';
  let sorting: { key: BudgetSortKey; direction: 1 | -1 } | null = null;
  const state = { reserve: 36000, nextLine: 1, groupBy: () => groupBy };
  const refresh = () => changed();
  const dialogs = createBudgetDialogs(bench, rows, expanded, state, refresh);
  return {
    rows,
    state,
    dialogs,
    get projection() {
      return projectBudgetRows({
        rows,
        query,
        filter,
        groupBy,
        sorting,
        expanded,
        filteredCollapsed,
      });
    },
    get columns() {
      return createBudgetColumns({
        sorting,
        ...dialogs,
        toggleGroup(label, open) {
          if (filter !== 'All lines' || query) {
            if (open) filteredCollapsed.add(label);
            else filteredCollapsed.delete(label);
          } else if (expanded.has(label)) expanded.delete(label);
          else expanded.add(label);
          refresh();
        },
      });
    },
    get sorting() {
      return sorting;
    },
    setSorting(key: BudgetSortKey, direction: 1 | -1 | null) {
      sorting = direction === null ? null : { key, direction };
      refresh();
    },
    setQuery(value: string) {
      query = value.trim().toLowerCase();
      refresh();
    },
    setFilter(value: string) {
      filter = value;
      filteredCollapsed.clear();
      refresh();
    },
    setGroupBy(value: string) {
      groupBy = value;
      filteredCollapsed.clear();
      refresh();
    },
  };
}
