import { badgeClassName } from '@revolist/ui/native';
import {
  createTimeRangeColumnType,
  entityCellRenderer,
  visualCellRenderer,
  cellActionRenderer,
  renderSortMenuHeader,
} from '@revolist/revogrid-pro';
import { ROW_ACTION_COLUMN_WIDTH } from '../../../../composables/row-action';
import { groupedMetrics } from '../../shared/workbench-columns';
import { money } from '../../shared/workbench-values';
import {
  budgetHealth,
  monthForDay,
  projectedFinish,
  scheduleGeometry,
} from './budget-schedule';
import { plannedPeriods, type Line } from './budget-model';
import type { BudgetSortKey } from './budget-sort';

type BudgetSchedule = Pick<Line, 'start' | 'plannedEnd'> & { finish: number };

function getBudgetSchedule(
  model: Record<string, unknown>,
): BudgetSchedule | undefined {
  const line = model.line as Line | undefined;
  if (line) {
    return {
      start: line.start,
      plannedEnd: line.plannedEnd,
      finish: projectedFinish(line),
    };
  }
  return model.schedule as BudgetSchedule | undefined;
}

function exportBudgetDate(day: number): string {
  return new Date(Date.UTC(2026, 7, 1 + day)).toISOString().slice(0, 10);
}

export function createBudgetScheduleType() {
  return createTimeRangeColumnType({
    start: '2026-08-01',
    end: '2027-03-31',
    unit: 'month',
    headerStep: 2,
    headerYear: 'never',
    headerAlign: 'between',
    locale: 'en-US',
    mode: 'timeline',
    range: { start: 0, end: 100 },
    timeline: (model) => {
      const row = getBudgetSchedule(model);
      if (!row) return;
      const { finish } = row;
      const completed = model.actual > 0 && model.actual >= model.forecast;
      const geometry = scheduleGeometry(row, completed);
      const status = budgetHealth({
        ...row,
        budget: model.budget,
        actual: model.actual,
        forecast: model.forecast,
      });
      return {
        label: `${plannedPeriods[monthForDay(row.start)]}–${plannedPeriods[monthForDay(finish)]} · planned through ${plannedPeriods[monthForDay(row.plannedEnd)]}`,
        events: [
          {
            start: geometry.left,
            end: geometry.left + geometry.plannedWidth,
            className: 'budget-track__plan',
          },
          ...(geometry.elapsedWidth > 0
            ? [
                {
                  start: geometry.left,
                  end: geometry.left + geometry.elapsedWidth,
                  className: `budget-track__elapsed ${status}`,
                },
              ]
            : []),
          ...(geometry.extensionWidth > 0
            ? [
                {
                  start: geometry.extensionLeft,
                  end: geometry.extensionLeft + geometry.extensionWidth,
                  className: 'budget-track__extension',
                },
              ]
            : []),
        ],
        markers: [{ value: geometry.today }],
      };
    },
  });
}

export function createBudgetColumns(options: {
  sorting: { key: BudgetSortKey; direction: 1 | -1 } | null;
  showLine: (line: Line) => void;
  toggleGroup: (label: string, expanded: boolean) => void;
  editForecast: (line: Line) => void;
  edit: (line: Line) => void;
}) {
  const header =
    (key: BudgetSortKey, label: string) =>
    (
      h: Parameters<
        NonNullable<
          import('@revolist/revogrid').ColumnRegular['columnTemplate']
        >
      >[0],
    ) =>
      renderSortMenuHeader(h, {
        label,
        ariaLabel: `${label} column menu`,
        className: 'budget-sort-header',
        direction:
          options.sorting?.key === key
            ? options.sorting!.direction === 1
              ? 'asc'
              : 'desc'
            : undefined,
      });
  return groupedMetrics([
    {
      prop: 'label',
      name: 'Line',
      size: 280,
      pin: 'colPinStart',
      cellTemplate: entityCellRenderer,
      entityCell: {
        format: (value, model) => {
          const label = String(value ?? '');
          if (model.total)
            return { kind: 'identity', label, interactive: false };
          const leading = (
            h: Parameters<
              NonNullable<
                import('@revolist/revogrid').ColumnRegular['cellTemplate']
              >
            >[0],
          ) =>
            h('span', {
              class: 'budget-line__icon',
              'aria-hidden': 'true',
              innerHTML: String(model.mark ?? ''),
            });
          return model.group
            ? {
                kind: 'group',
                variant: 'tree',
                className: 'budget-line is-group',
                label,
                labelClassName: 'budget-line__name',
                actionClassName: 'cell-action',
                trailing: (h) =>
                  h(
                    'span',
                    {
                      class:
                        badgeClassName({
                          variant: 'neutral',
                          shape: 'rounded',
                        }) + ' demo-inline-badge',
                    },
                    String(model.count),
                  ),
                expanded: !!model.expanded,
                actionLabel: `${model.expanded ? 'Collapse' : 'Expand'} ${label}`,
                leading,
              }
            : {
                kind: 'identity',
                className: 'budget-line',
                label,
                actionLabel: `Open ${label}`,
                prefix: (h) => h('span', { class: 'budget-line__indent' }),
                leading,
              };
        },
        onActivate: (model) => {
          if (model.line) options.showLine(model.line);
          else options.toggleGroup(model.label, !!model.expanded);
        },
      },
    },
    {
      prop: 'basis',
      name: 'Basis',
      size: 168,
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (value) => ({
          kind: 'text',
          className: 'budget-basis',
          text: String(value ?? ''),
        }),
      },
    },
    {
      prop: 'schedule',
      name: 'Schedule',
      size: 216,
      columnType: 'budgetSchedule',
      excelExport: {
        cellProperties: ({ model }) => {
          const schedule = getBudgetSchedule(model);
          if (!schedule) return null;
          const start = exportBudgetDate(schedule.start);
          const finish = exportBudgetDate(schedule.finish);
          const planned = exportBudgetDate(schedule.plannedEnd);
          return `${start} to ${finish} (planned through ${planned})`;
        },
      },
    },
    ...(['budget', 'actual'] as const).map((key) => ({
      prop: key,
      name: key === 'budget' ? 'Budget' : 'Actual',
      size: 96,
      columnType: 'currency',
      columnTemplate: header(key, key === 'budget' ? 'Budget' : 'Actual'),
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (value: unknown) => ({
          kind: 'text' as const,
          className: 'metric-number',
          text: typeof value === 'number' ? money(value) : '–',
        }),
      },
    })),
    {
      prop: 'spent',
      name: 'Spent',
      size: 88,
      columnType: 'number',
      columnTemplate: header('spent', 'Spent'),
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (value) => ({
          kind: 'text',
          className: 'metric-number',
          text: value === null ? 'n/a' : `${Math.round(Number(value))}%`,
        }),
      },
    },
    {
      prop: 'forecast',
      name: 'Forecast',
      size: 104,
      columnType: 'currency',
      columnTemplate: header('forecast', 'Forecast'),
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (value, model) => {
          const line = model.line as Line | undefined,
            text = money(Number(value));
          if (!line) return { kind: 'text', className: 'metric-number', text };
          if (line.actual > 0 && line.remaining === 0)
            return {
              kind: 'value-action',
              className: 'budget-forecast-done',
              text,
              suffix: { text: '✓', label: 'Complete' },
            };
          return {
            kind: 'value-action',
            className: 'budget-forecast-cell',
            parts: { action: 'cell-action' },
            text,
            actionLabel: `Update forecast for ${line.label}, now ${text}`,
          };
        },
        onActivate: (model) => options.editForecast(model.line),
      },
    },
    {
      prop: 'delta',
      name: 'Over/Under',
      size: 128,
      columnType: 'currency',
      sortable: true,
      columnTemplate: header('delta', 'Over/Under'),
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (value, model) => {
          const line = model.line as Line | undefined,
            delta = Number(value);
          const quantityDelta =
            line && line.unit !== 'Fixed fee' && line.rate > 0
              ? Math.round(
                  ((model.forecast - line.baseFee) / line.rate - line.units) *
                    10,
                ) / 10
              : 0;
          return {
            kind: 'value-delta',
            className: `sales-tile ${delta < 0 ? 'bad' : delta > 0 ? 'good' : ''}`,
            tone: delta < 0 ? 'negative' : delta > 0 ? 'positive' : 'neutral',
            parts: { detail: 'budget-driver' },
            ...(quantityDelta
              ? {
                  detail: `${quantityDelta > 0 ? '+' : '−'}${Math.abs(quantityDelta)} ${line?.unit === 'Hours' ? 'h' : 'mo'}`,
                }
              : {}),
            text: `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${money(Math.abs(delta))}`,
          };
        },
      },
    },
    {
      prop: 'actions',
      columnChooser: false,
      name: '',
      size: ROW_ACTION_COLUMN_WIDTH,
      cellTemplate: cellActionRenderer,
      cellAction: {
        label: (row) => `Actions for ${row.label}`,
        visible: (row) => !!row.line,
        onActivate: (row) => options.edit(row.line),
      },
    },
  ]);
}
