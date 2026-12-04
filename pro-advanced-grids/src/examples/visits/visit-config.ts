import type { DataType } from '@revolist/revogrid';
import {
  ColumnDialogPlugin,
  ColumnHeaderMenuPlugin,
  ColumnStretchPlugin,
  DateRangeColumnsPlugin,
  ExportExcelPlugin,
  GridPopoverPlugin,
  KeyedRowSelectionPlugin,
  PaginationPlugin,
  RowSelectPlugin,
} from '@revolist/revogrid-pro';
export { advancedColumnMenu as visitColumnMenu } from '../../../../pro-category-forecast/src/advanced-column-menu';
export const visitPlugins = [
  ColumnDialogPlugin,
  ExportExcelPlugin,
  ColumnHeaderMenuPlugin,
  ColumnStretchPlugin,
  GridPopoverPlugin,
  DateRangeColumnsPlugin,
  RowSelectPlugin,
  KeyedRowSelectionPlugin,
  PaginationPlugin,
];
export const visitSelectionColumn = {
  prop: 'selected',
  columnChooser: false,
  name: '',
  filter: false,
  size: 49,
  rowSelect: ({ model }: { model: DataType }) => !model.total && !model.footer,
  rowSelectLabel: ({ model }: { model: DataType }) => `Select ${model.label}`,
  rowSelectAllLabel: 'Select all sites',
  pin: 'colPinStart' as const,
};
export const visitKeyedSelection = { key: 'id' };
export const visitColumnDialog = {
  title: 'Visible columns',
  disableDrag: true,
  hideAttribution: true,
};
export const visitTooltip = { showDelayMs: 200, animation: true };
