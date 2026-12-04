import { badgeClassName } from '@revolist/ui/native';
import {
  ColumnDialogPlugin,
  ColumnHeaderMenuPlugin,
  ColumnStretchPlugin,
  ColumnNumber,
  ColumnCurrency,
  ColumnPercentage,
  ExportExcelPlugin,
  RowChartHoverPlugin,
} from '@revolist/revogrid-pro';
import { advancedColumnMenu } from '../../../../pro-category-forecast/src/advanced-column-menu';
export const reliabilityPlugins = [
  ColumnDialogPlugin,
  ExportExcelPlugin,
  ColumnHeaderMenuPlugin,
  RowChartHoverPlugin,
  ColumnStretchPlugin,
];
export const reliabilityColumnTypes = {
  number: ColumnNumber,
  currency: ColumnCurrency,
  percentage: ColumnPercentage,
};
export const reliabilityColumnDialog = {
  title: 'Visible columns',
  disableDrag: true,
  hideAttribution: true,
};
export const reliabilityColumnMenu = advancedColumnMenu;
export const reliabilityScopes = [
  'Own objective',
  '99%',
  '99.5%',
  '99.9%',
  '99.95%',
  '99.99%',
];
export const reliabilityTeams = [
  'Platform',
  'Payments',
  'Messaging',
  'Search',
  'Risk',
];
export const reliabilityWindows = ['Own', '7D', '28D', '30D'];

export const reliabilityTabCountClass =
  badgeClassName({ variant: 'neutral', shape: 'rounded' }) + ' demo-inline-badge';
