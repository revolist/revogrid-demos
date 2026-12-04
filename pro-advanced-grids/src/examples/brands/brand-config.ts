import {
  CellMergePlugin,
  ColumnDialogPlugin,
  ColumnHeaderMenuPlugin,
  ExportExcelPlugin,
  TooltipPlugin,
  ColumnNumber,
  ColumnCurrency,
  ColumnPercentage,
  createMetricTileHistoryTooltip,
  METRIC_TILE_HISTORY_TOOLTIP,
} from '@revolist/revogrid-pro';
import { advancedColumnMenu } from '../../../../pro-category-forecast/src/advanced-column-menu';
export const brandPlugins = [
  ColumnDialogPlugin,
  ExportExcelPlugin,
  ColumnHeaderMenuPlugin,
  TooltipPlugin,
  CellMergePlugin,
];
export const brandColumnTypes = {
  number: ColumnNumber,
  currency: ColumnCurrency,
  percentage: ColumnPercentage,
};
export const brandColumnDialog = {
  title: 'Visible columns',
  disableDrag: true,
  hideAttribution: true,
};
export const brandColumnMenu = advancedColumnMenu;
export const brandTooltip = {
  showDelayMs: 200,
  animation: true,
  anchorToTarget: true,
  anchorAlignment: 'center',
  renderContent: ({ content, type, document }) =>
    type === METRIC_TILE_HISTORY_TOOLTIP
      ? createMetricTileHistoryTooltip(document, content)
      : undefined,
} satisfies NonNullable<HTMLRevoGridElement['tooltip']>;
export const brandRowDefinitions = [
  { type: 'rowPinStart', index: 0, size: 140 },
] as NonNullable<HTMLRevoGridElement['rowDefinitions']>;
