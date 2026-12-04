import type { Product } from './product-model';

export function createProductFilter(
  rows: Product[],
  getFilterRows: () => Record<string, unknown>[],
): NonNullable<HTMLRevoGridElement['filter']> {
  return {
    columnFilterButton: false,
    predefinedFilters: true,
    groupedFilter: {},
    slider: {
      showRangeInputs: true,
      getBounds: ({ columnProp }) => {
        const values = getFilterRows()
          .map((row) => row[String(columnProp)])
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
          [...new Set(getFilterRows().map((row) => String(row.status)))].map(
            (value) => ({ value, label: value }),
          ),
      },
    },
  };
}

import { demoColors } from '../../../../composables/demo-colors';
import type { DataType } from '@revolist/revogrid';
import {
  ColumnNumber,
  ColumnCurrency,
  ColumnPercentage,
  ColumnDialogPlugin,
  ExportExcelPlugin,
  ColumnHeaderMenuPlugin,
  TooltipPlugin,
  ColumnStretchPlugin,
  GridPopoverPlugin,
  AdvanceFilterPlugin,
  RowSelectPlugin,
  KeyedRowSelectionPlugin,
  GridStatusLinePlugin,
  PaginationPlugin,
} from '@revolist/revogrid-pro';
export { advancedColumnMenu as productColumnMenu } from '../../../../pro-category-forecast/src/advanced-column-menu';
export const productPlugins = [
  ColumnDialogPlugin,
  ExportExcelPlugin,
  ColumnHeaderMenuPlugin,
  TooltipPlugin,
  ColumnStretchPlugin,
  GridPopoverPlugin,
  AdvanceFilterPlugin,
  RowSelectPlugin,
  KeyedRowSelectionPlugin,
  GridStatusLinePlugin,
  PaginationPlugin,
];
export const productColumnTypes = {
  number: ColumnNumber,
  currency: ColumnCurrency,
  percentage: ColumnPercentage,
};
export const productSelection = { key: 'id' };
export const productColumnDialog = {
  title: 'Visible columns',
  disableDrag: true,
  hideAttribution: true,
};
export const productSelectionColumn = {
  prop: 'selected',
  columnChooser: false,
  name: '',
  filter: false,
  size: 49,
  rowSelect: ({ model }: { model: DataType }) => !model.total && !model.footer,
  rowSelectLabel: ({ model }: { model: DataType }) => `Select ${model.label}`,
  rowSelectAllLabel: 'Select all products',
  pin: 'colPinStart' as const,
};
const names: Record<string, string> = {
  label: 'Product',
  revenue: 'Revenue',
  profit: 'Profit',
  status: 'KPI Status',
};
export const productStatusLine: HTMLRevoGridElement['gridStatusLine'] = {
  sortLabel: (sort) => {
    const entry = Object.entries(sort)[0];
    return entry
      ? `Sorted by ${names[entry[0]] ?? entry[0]}${entry[1] === 'desc' ? ', descending' : ''}`
      : '';
  },
  legends: [
    {
      label: 'Promo Calendar legend',
      items: [
        { id: 'promo', label: 'Promo week', color: demoColors.purpleLight },
        { id: 'loss', label: 'Promo at a loss', color: demoColors.pink },
        {
          id: 'met',
          label: 'At target, full price',
          color: demoColors.teal,
        },
      ],
    },
    {
      label: 'Revenue Trend legend',
      items: [
        {
          id: 'current',
          label: 'This period',
          color: demoColors.purple,
          marker: 'line',
        },
        {
          id: 'prior',
          label: 'Period before',
          color: demoColors.purpleLight,
          marker: 'line',
        },
      ],
    },
  ],
};
