import type { Campaign } from './data/campaign-fixtures';
import { toGridRow } from './campaign-model';

/** Filter controls read the live campaign collection, including newly added rows. */
export function createCampaignFilter(
  rows: Campaign[],
): NonNullable<HTMLRevoGridElement['filter']> {
  return {
    columnFilterButton: false,
    predefinedFilters: true,
    groupedFilter: {},
    slider: {
      showRangeInputs: true,
      getBounds: ({ columnProp }) => {
        const values = rows
          .map(
            (row) =>
              (toGridRow(row) as Record<string, unknown>)[String(columnProp)],
          )
          .filter(
            (value): value is number =>
              typeof value === 'number' && Number.isFinite(value),
          );
        return values.length
          ? { min: Math.min(...values), max: Math.max(...values) }
          : undefined;
      },
    },
    selection: {
      getItems: {
        label: () =>
          [...new Set(rows.map((row) => row.label))].map((value) => ({
            value,
            label: value,
          })),
        status: () =>
          [...new Set(rows.map((row) => row.status))].map((value) => ({
            value,
            label: value,
          })),
      },
    },
  };
}

export { advancedColumnMenu as campaignColumnMenu } from '../../../../pro-category-forecast/src/advanced-column-menu';
import type { DataType } from '@revolist/revogrid';
import {
  ColumnNumber,
  ColumnCurrency,
  ColumnPercentage,
  AdvanceFilterPlugin,
  ColumnDialogPlugin,
  ColumnHeaderMenuPlugin,
  ColumnStretchPlugin,
  ExportExcelPlugin,
  GridConfiguratorPlugin,
  KeyedRowSelectionPlugin,
  PaginationPlugin,
  RowSelectPlugin,
} from '@revolist/revogrid-pro';
export const campaignPlugins = [
  ColumnDialogPlugin,
  ExportExcelPlugin,
  ColumnHeaderMenuPlugin,
  ColumnStretchPlugin,
  AdvanceFilterPlugin,
  GridConfiguratorPlugin,
  RowSelectPlugin,
  KeyedRowSelectionPlugin,
  PaginationPlugin,
];
export const campaignColumnTypes = {
  number: ColumnNumber,
  currency: ColumnCurrency,
  percentage: ColumnPercentage,
};
export const campaignColumnDialog = {
  title: 'Visible columns',
  disableDrag: true,
  hideAttribution: true,
};
export const campaignSelection = { key: 'id' };
export const campaignSelectionColumn = {
  prop: 'selected',
  columnChooser: false,
  name: '',
  filter: false,
  size: 49,
  rowSelect: ({ model }: { model: DataType }) => !model.total && !model.footer,
  pin: 'colPinStart' as const,
};
