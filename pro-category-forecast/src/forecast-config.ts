import {
  ColumnStretchPlugin,
  ColumnNumber,
  ColumnCurrency,
  ColumnPercentage,
  CellMergePlugin,
  DateRangeColumnsPlugin,
  HeatmapPlugin,
  TooltipPlugin,
  ColumnDialogPlugin,
  ColumnHeaderMenuPlugin,
  ExportExcelPlugin,
  createMetricTileHistoryTooltip,
  METRIC_TILE_HISTORY_TOOLTIP,
} from '@revolist/revogrid-pro';
export { advancedColumnMenu as forecastColumnMenu } from './advanced-column-menu';
export const forecastPlugins = [
  ColumnStretchPlugin,
  TooltipPlugin,
  DateRangeColumnsPlugin,
  CellMergePlugin,
  HeatmapPlugin,
  ColumnDialogPlugin,
  ColumnHeaderMenuPlugin,
  ExportExcelPlugin,
];
export const forecastColumnTypes = {
  number: ColumnNumber,
  currency: ColumnCurrency,
  percentage: ColumnPercentage,
};
export const forecastTooltip = {
  showDelayMs: 200,
  animation: true,
  anchorToTarget: true,
  anchorAlignment: 'center' as const,
  renderContent: ({
    content,
    type,
    document,
  }: Parameters<
    NonNullable<NonNullable<HTMLRevoGridElement['tooltip']>['renderContent']>
  >[0]) =>
    type === METRIC_TILE_HISTORY_TOOLTIP
      ? createMetricTileHistoryTooltip(document, content)
      : undefined,
};
export const forecastColumnDialog = (title: string) => ({
  title,
  disableDrag: true,
  hideAttribution: true,
});
