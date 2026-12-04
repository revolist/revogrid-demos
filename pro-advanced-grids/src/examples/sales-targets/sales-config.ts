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
export function salesHeaderTemplate(name: string, getMonth: () => number) {
  const periodName = (index: number) =>
    `${months[index]} ${index < 2 ? 2025 : 2026}`;
  return (h: any) => {
    const month = getMonth();
    const subtitle =
      name === 'Stores'
        ? 'By region and country'
        : name === 'Month'
          ? periodName(month)
          : name === 'Last 3 Months'
            ? `${months[Math.max(0, month - 2)]} to ${periodName(month)}`
            : name === 'Year to Date'
              ? `Nov 2025 to ${periodName(month)}`
              : '';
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
