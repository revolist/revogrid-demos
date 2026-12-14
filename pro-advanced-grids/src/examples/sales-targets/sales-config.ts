import {
  CellMergePlugin,
  ColumnDialogPlugin,
  ColumnHeaderMenuPlugin,
  ExportExcelPlugin,
  ColumnNumber,
  ColumnCurrency,
  ColumnPercentage,
  renderColumnHeader,
} from '@revolist/revogrid-pro';
import { advancedColumnMenu } from '../../../../pro-category-forecast/src/advanced-column-menu';
import { months } from './sales-model';
export const salesPlugins = [
  ColumnDialogPlugin,
  ExportExcelPlugin,
  ColumnHeaderMenuPlugin,
  CellMergePlugin,
];
export const salesColumnTypes = {
  number: ColumnNumber,
  currency: ColumnCurrency,
  percentage: ColumnPercentage,
};
export const salesColumnDialog = {
  title: 'Visible columns',
  disableDrag: true,
  hideAttribution: true,
};
export const salesColumnMenu = advancedColumnMenu;
export function salesPeriodLabel(name: string, month: number): string {
  const start = Math.max(0, month - 2);
  const endLabel = `${months[month]} ${month < 2 ? 2025 : 2026}`;
  switch (name) {
    case 'Stores':
      return 'By region and country';
    case 'Month':
      return endLabel;
    case 'Last 3 Months':
      return `${months[start]} to ${endLabel}`;
    case 'Year to Date':
      return `Nov 2025 to ${endLabel}`;
    default:
      return '';
  }
}

export function salesHeaderTemplate(name: string, getMonth: () => number) {
  return (h: any) => {
    const subtitle = salesPeriodLabel(name, getMonth());
    return renderColumnHeader(h, {
      className: 'sales-group-heading',
      label: name,
      subtitle,
    });
  };
}
export function installSalesHeader(
  grid: HTMLRevoGridElement,
  getMonth: () => number,
) {
  const handler = ({ detail }: CustomEvent<any>) => {
    const name = String(detail.group.name);
    if (['Stores', 'Month', 'Last 3 Months', 'Year to Date'].includes(name))
      detail.group.columnTemplate = salesHeaderTemplate(name, getMonth);
  };
  grid.addEventListener('beforegroupheaderrender', handler);
  return () => grid.removeEventListener('beforegroupheaderrender', handler);
}
