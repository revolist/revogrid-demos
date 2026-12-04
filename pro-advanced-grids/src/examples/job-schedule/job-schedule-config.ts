export { advancedColumnMenu as jobScheduleColumnMenu } from '../../../../pro-category-forecast/src/advanced-column-menu';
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
  TooltipPlugin,
} from '@revolist/revogrid-pro';

/** Framework-neutral grid configuration shared by the Crew Timesheets views. */
export const jobSchedulePlugins = [
  ColumnDialogPlugin,
  ExportExcelPlugin,
  ColumnHeaderMenuPlugin,
  TooltipPlugin,
  ColumnStretchPlugin,
  GridPopoverPlugin,
  DateRangeColumnsPlugin,
  RowSelectPlugin,
  KeyedRowSelectionPlugin,
  PaginationPlugin,
];
export const jobScheduleKeyedSelection = { key: 'id' };
export const jobScheduleTooltip = { showDelayMs: 200, animation: true };
export const jobScheduleColumnDialog = {
  title: 'Visible columns',
  disableDrag: true,
  hideAttribution: true,
};
export const jobSchedulePageSize = 10;
export const jobTypes = ['Lighting', 'Audio', 'Setup', 'Welcome'] as const;
export const jobStatuses = [
  'On Track',
  'Late',
  'On Hold',
  'Not Started',
  'Complete',
] as const;
export const slideReasons = [
  'Schedule adjustment',
  'Crew availability',
  'Event request',
  'Venue availability',
] as const;
export const jobScheduleSelectionColumn = {
  prop: 'selected',
  columnChooser: false,
  name: '',
  filter: false,
  size: 49,
  rowSelect: ({ model }: { model: DataType }) => !model.total && !model.footer,
  rowSelectLabel: ({ model }: { model: DataType }) => `Select ${model.label}`,
  rowSelectAllLabel: 'Select all jobs',
  pin: 'colPinStart' as const,
};
export function jobSchedulePagination(total: number, page: number) {
  return {
    itemsPerPage: jobSchedulePageSize,
    initialPage: page,
    total,
    buttonCount: 3,
    pageSizes: false,
    info: true,
    totalInfo: true,
    locales: { items: 'jobs' },
  };
}
