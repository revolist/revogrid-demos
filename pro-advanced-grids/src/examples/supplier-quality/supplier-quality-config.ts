import {
  CellMergePlugin,
  ColumnDialogPlugin,
  ColumnHeaderMenuPlugin,
  ColumnStretchPlugin,
  ColumnNumber,
  ColumnCurrency,
  ColumnPercentage,
  ExportExcelPlugin,
  TooltipPlugin,
  createMetricTileHistoryTooltip,
  METRIC_TILE_HISTORY_TOOLTIP,
} from '@revolist/revogrid-pro';
import { advancedColumnMenu } from '../../../../pro-category-forecast/src/advanced-column-menu';
import { divisions } from './data/supplier-quality-data';

export const supplierQualityPlugins = [
  ColumnDialogPlugin,
  ExportExcelPlugin,
  ColumnHeaderMenuPlugin,
  TooltipPlugin,
  ColumnStretchPlugin,
  CellMergePlugin,
];
export const supplierQualityColumnTypes = {
  number: ColumnNumber,
  currency: ColumnCurrency,
  percentage: ColumnPercentage,
};
export const supplierQualityColumnDialog = {
  title: 'Visible columns',
  disableDrag: true,
  hideAttribution: true,
};
export const supplierQualityColumnMenu = advancedColumnMenu;
export const supplierQualityGroups = ['Suppliers', 'Tiers', 'Divisions'];
export const supplierQualityPeriods = [
  'Last 12 months',
  'Last 6 months',
  'Last 3 months',
];
export const supplierQualityDivisions = ['All Divisions', ...divisions];
export const supplierQualityQueues = [
  'All suppliers',
  'Rejected or rework',
  'Rejected lots',
  'Rework lots',
];
export const supplierQualityTooltip = {
  anchorToTarget: true,
  showDelayMs: 200,
  renderContent: ({ content, type, document }) =>
    type === METRIC_TILE_HISTORY_TOOLTIP
      ? createMetricTileHistoryTooltip(document, content)
      : undefined,
} satisfies NonNullable<HTMLRevoGridElement['tooltip']>;
