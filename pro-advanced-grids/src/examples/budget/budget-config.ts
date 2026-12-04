import type { DataType } from '@revolist/revogrid';
import {
  ColumnNumber,
  ColumnCurrency,
  ColumnPercentage,
  ColumnDialogPlugin,
  ExportExcelPlugin,
  ColumnHeaderMenuPlugin,
  TreeDataPlugin,
  RowSelectPlugin,
  KeyedRowSelectionPlugin,
} from '@revolist/revogrid-pro';
export { advancedColumnMenu as budgetColumnMenu } from '../../../../pro-category-forecast/src/advanced-column-menu';
export const budgetPlugins = [
  ColumnDialogPlugin,
  ExportExcelPlugin,
  ColumnHeaderMenuPlugin,
  TreeDataPlugin,
  RowSelectPlugin,
  KeyedRowSelectionPlugin,
];
export const budgetColumnTypes = {
  number: ColumnNumber,
  currency: ColumnCurrency,
  percentage: ColumnPercentage,
};
export const budgetSelection = { key: 'id' };
export const budgetColumnDialog = {
  title: 'Visible columns',
  disableDrag: true,
  hideAttribution: true,
};
export const budgetSelectionColumn = {
  prop: 'selected',
  columnChooser: false,
  name: '',
  filter: false,
  size: 49,
  rowSelect: ({ model }: { model: DataType }) => !model.total && !model.footer,
  rowSelectLabel: ({ model }: { model: DataType }) => `Select ${model.label}`,
  rowSelectAllLabel: 'Select all lines',
  pin: 'colPinStart' as const,
};
