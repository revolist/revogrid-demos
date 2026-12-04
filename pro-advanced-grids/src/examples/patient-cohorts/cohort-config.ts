import { outcomes } from './cohort-model';
import {
  ColumnDialogPlugin,
  ExportExcelPlugin,
  ColumnHeaderMenuPlugin,
} from '@revolist/revogrid-pro';
import { advancedColumnMenu } from '../../../../pro-category-forecast/src/advanced-column-menu';

export const cohortPlugins = [
  ColumnDialogPlugin,
  ExportExcelPlugin,
  ColumnHeaderMenuPlugin,
];
export const cohortColumnDialog = {
  title: 'Visible columns',
  disableDrag: true,
  hideAttribution: true,
};
export const cohortColumnMenu = advancedColumnMenu;

export const cohortChoices = [
  'Community Rehabilitation',
  'Preventive Care Access',
];
export const cohortRiskChoices = [
  'All hold risk',
  'High hold risk',
  'Watch list',
  'Low hold risk',
];
export const cohortGroupingChoices = [
  'Intake area',
  'Booking strength',
  'Hold risk',
];
export const cohortDropdown = (label: string, values: readonly string[]) => ({
  source: values.map((value) => ({ value, label: value })),
  config: { ariaLabel: label, topLayer: true, nativeTabNavigation: true },
});

/** Shared sorting commands keep group and signal ordering consistent in every view. */
export function createCohortColumnMenu(
  setSort: (
    sort: {
      key: import('./cohort-sort').CohortSortKey;
      direction: 1 | -1;
    } | null,
  ) => void,
  getGrid: () => HTMLRevoGridElement | undefined,
) {
  const applySort =
    (direction: 1 | -1 | null) =>
    async (
      context: import('@revolist/revogrid-pro').DataGridContextMenuContext,
    ) => {
      const column = context.column;
      if (!column) return;
      if (['label', 'answers', ...outcomes].includes(String(column.prop))) {
        setSort(
          direction === null
            ? null
            : {
                key: column.prop as import('./cohort-sort').CohortSortKey,
                direction,
              },
        );
      } else {
        await getGrid()?.updateColumnSorting(
          column,
          direction === 1 ? 'asc' : direction === -1 ? 'desc' : undefined,
          false,
        );
      }
    };
  return {
    ...cohortColumnMenu,
    commandHandlers: {
      'column.sortAscending': applySort(1),
      'column.sortDescending': applySort(-1),
      'column.clearSort': applySort(null),
    },
  };
}
