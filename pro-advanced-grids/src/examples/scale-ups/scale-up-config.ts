import {
  CellMergePlugin,
  ColumnDialogPlugin,
  ColumnHeaderMenuPlugin,
  ColumnStretchPlugin,
  ExportExcelPlugin,
  GridStatePlugin,
  TooltipPlugin,
  ColumnNumber,
  ColumnCurrency,
  ColumnPercentage,
  createMetricTileHistoryTooltip,
  METRIC_TILE_HISTORY_TOOLTIP,
} from '@revolist/revogrid-pro';
import { advancedColumnMenu } from '../../../../pro-category-forecast/src/advanced-column-menu';
export const scaleUpPlugins = [
  ColumnDialogPlugin,
  ExportExcelPlugin,
  ColumnHeaderMenuPlugin,
  TooltipPlugin,
  ColumnStretchPlugin,
  CellMergePlugin,
  GridStatePlugin,
];
export const scaleUpColumnTypes = {
  number: ColumnNumber,
  currency: ColumnCurrency,
  percentage: ColumnPercentage,
};
export const scaleUpColumnDialog = {
  title: 'Visible columns',
  disableDrag: true,
  hideAttribution: true,
};
export const scaleUpColumnMenu = advancedColumnMenu;
export const scaleUpTooltip = {
  showDelayMs: 200,
  animation: true,
  anchorToTarget: true,
  anchorAlignment: 'center',
  renderContent: ({ content, type, document }) =>
    type === METRIC_TILE_HISTORY_TOOLTIP
      ? createMetricTileHistoryTooltip(document, content)
      : undefined,
} satisfies NonNullable<HTMLRevoGridElement['tooltip']>;
