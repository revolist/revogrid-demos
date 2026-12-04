import compactRowsIcon from '@fortawesome/fontawesome-free/svgs/solid/bars.svg?raw';
import comfortableRowsIcon from '@fortawesome/fontawesome-free/svgs/solid/table-list.svg?raw';
import { badgeClassName } from '@revolist/ui/native';
import { button, select } from '../../../shared/workbench-controls';
import { make } from '../../../shared/workbench-values';
import type { Example } from '../../../shared/workbench-ui';
import type { BudgetSortKey } from '../budget-sort';
import { createBudgetController } from '../budget-controller';
import { mountBudgetBulk } from '../budget-bulk';
import { mountBudgetSummary } from '../budget-summary';
import { createBudgetScheduleType } from '../budget-columns';
import type { Line } from '../budget-model';

export const projectBudget: Example = {
  id: 'project-budget',
  title: 'Project Budget Tracker',
  description: 'Community studio buildout',
  setup(bench) {
    const compactMetrics =
      bench.showSummary &&
      new URLSearchParams(window.location.search).get('compactMetrics') !== '0';
    bench.summary.classList.toggle('budget-compact-metrics', compactMetrics);
    const summaryView = bench.showSummary
      ? mountBudgetSummary(bench.summary, compactMetrics)
      : undefined;
    bench.onDispose(() => summaryView?.destroy());
    const controller = createBudgetController(bench, refresh);
    const rows = controller.rows;
    const filter = select(
      'Budget status',
      ['All lines', 'Over budget', 'Within budget', 'Late', 'Decision open'],
      'All lines',
      () => {
        controller.setFilter(filter.value);
      },
    );
    filter.setOptions([
      { value: 'All lines', label: 'All' },
      { value: 'Over budget', label: 'Over' },
      { value: 'Within budget', label: 'Under' },
      { value: 'Late', label: 'Late' },
      { value: 'Decision open', label: 'Decision open' },
    ]);
    const groupBy = select(
      'Group lines by',
      ['Workstream', 'Vendor'],
      'Workstream',
      () => {
        controller.setGroupBy(groupBy.value);
      },
    );
    const { edit } = controller.dialogs;
    const compactRows = button('Compact rows', () => {
      bench.grid.rowSize = 41;
      compactRows.setAttribute('aria-pressed', 'true');
      comfortableRows.setAttribute('aria-pressed', 'false');
    });
    const comfortableRows = button('Comfortable rows', () => {
      bench.grid.rowSize = 54;
      compactRows.setAttribute('aria-pressed', 'false');
      comfortableRows.setAttribute('aria-pressed', 'true');
    });
    compactRows.setAttribute('aria-pressed', 'true');
    comfortableRows.setAttribute('aria-pressed', 'false');
    compactRows.classList.add('budget-density');
    comfortableRows.classList.add('budget-density');
    compactRows.setAttribute('aria-label', 'Compact rows');
    comfortableRows.setAttribute('aria-label', 'Comfortable rows');
    compactRows.innerHTML = compactRowsIcon;
    comfortableRows.innerHTML = comfortableRowsIcon;
    if (compactMetrics) bench.heading.after(bench.summary);
    bench.heading.append(button('Add Line', () => edit(), true));
    const filters = make('div', '', 'budget-filters');
    const statuses = [
      ['All', 'All lines'],
      ['Over', 'Over budget'],
      ['Under', 'Within budget'],
      ['Late', 'Late'],
    ].map(([label, value]) => {
      const control = button(label, () => {
        filter.value = value;
        controller.setFilter(value);
      });
      control.dataset.budgetStatus = value;
      filters.append(control);
      return { control, value, label };
    });
    filter.classList.add('budget-filter-mobile');
    bench.toolbar.append(
      filters,
      groupBy,
      compactRows,
      comfortableRows,
      filter,
    );
    const bulkHost = make('div', '', 'campaign-bulk-host');
    bulkHost.hidden = true;
    bench.toolbar.insertAdjacentElement('afterend', bulkHost);
    let visibleLines: Line[] = [];
    const bulk = mountBudgetBulk({
      grid: bench.grid,
      toolbar: bench.toolbar,
      bulkHost,
      rows,
      getVisible: () => visibleLines,
      refresh,
      report: bench.report,
    });
    bench.onDispose(() => bulk.destroy());
    bench.onSearch(() => controller.setQuery(bench.currentQuery()));
    bench.onCompactChange(refresh);
    const applySort =
      (direction: 1 | -1 | null) =>
      async (
        context: import('@revolist/revogrid-pro').DataGridContextMenuContext,
      ) => {
        const column = context.column;
        if (!column) return;
        if (
          ['budget', 'actual', 'spent', 'forecast', 'delta'].includes(
            String(column.prop),
          )
        ) {
          controller.setSorting(column.prop as BudgetSortKey, direction);
        } else {
          await bench.grid.updateColumnSorting(
            column,
            direction === 1 ? 'asc' : direction === -1 ? 'desc' : undefined,
            false,
          );
        }
      };
    bench.grid.dataGridContextMenu = {
      ...(bench.grid.dataGridContextMenu || {}),
      commandHandlers: {
        'column.sortAscending': applySort(1),
        'column.sortDescending': applySort(-1),
        'column.clearSort': applySort(null),
      },
    };
    bench.grid.columnTypes = {
      ...bench.grid.columnTypes,
      budgetSchedule: createBudgetScheduleType(),
    };
    refresh();

    function refresh() {
      const { counts, visible, summary, grouped, tree } = controller.projection;
      statuses.forEach(({ control, value, label }) => {
        control.setAttribute('aria-pressed', String(filter.value === value));
        const badge = make(
          'span',
          String(counts[value]),
          badgeClassName({ variant: 'neutral', shape: 'rounded' }) +
            ' demo-inline-badge',
        );
        badge.setAttribute('aria-hidden', 'true');
        control.replaceChildren(document.createTextNode(label), badge);
        control.setAttribute('aria-label', `${label}, ${counts[value]} lines`);
      });

      visibleLines = visible;
      bulk.update();
      bench.grid.tree = tree;
      summaryView?.update(visible, summary, controller.state.reserve);
      const compact = window.matchMedia('(max-width: 650px)').matches;
      const columns = controller.columns;
      const activeColumns = compact
        ? [{ ...columns[0], size: 210 }, ...columns.slice(1)]
        : columns;
      bench.render(
        activeColumns,
        grouped,
        grouped.length ? [{ label: 'Total', total: true, ...summary }] : [],
      );
    }
  },
};
