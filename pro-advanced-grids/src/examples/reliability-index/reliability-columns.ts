import type { ColumnData, ColumnRegular } from '@revolist/revogrid';
import {
  renderCellAction,
  entityCellRenderer,
  avatarRenderer,
  comparisonSparklineRenderer,
  visualCellRenderer,
} from '@revolist/revogrid-pro';
import { demoColors } from '../../../../composables/demo-colors';
import {
  signed,
  type ViewRow,
  type ReliabilitySort,
} from './reliability-model';

export interface ReliabilityColumnContext {
  sortBy: (key: ReliabilitySort) => void;
  showDetails: (row: ViewRow) => void;
  getMeasurement: () => { scope: string; windowValue: string };
}
/** Shared public grid renderers and sort actions for Service Health. */
export function createReliabilityColumns(
  context: ReliabilityColumnContext,
): ColumnData {
  const sortableHeader =
    (
      key: ReliabilitySort,
      label: string,
    ): NonNullable<ColumnRegular['columnTemplate']> =>
    (h) =>
      renderCellAction(h, {
        className:
          key === 'name'
            ? 'reliability-sort reliability-sort--name'
            : 'reliability-sort',
        label: `Sort ${label}`,
        text: `${label} ↕`,
        onActivate: (event) => {
          event.stopPropagation();
          context.sortBy(key);
        },
      });
  return [
    {
      prop: 'name',
      name: 'SLO',
      size: 200,
      columnTemplate: sortableHeader('name', 'SLO'),
      cellTemplate: entityCellRenderer,
      entityCell: {
        format: (_value, model) => ({
          kind: 'identity',
          className: 'reliability-name',
          label: String(model.name),
          detail: `${model.service}  •  ${model.objective}%  •  ${model.window}d`,
          actionLabel: `Open ${model.name}`,
        }),
        onActivate: (model) => context.showDetails(model as ViewRow),
      },
    },
    {
      prop: 'owner',
      name: 'Owner',
      size: 65,
      cellTemplate: avatarRenderer,
      avatarProp: 'ownerAvatar',
      avatarLabelProp: 'owner',
      avatarSize: 24,
    },
    {
      prop: 'trend',
      name: '90 Days',
      size: 110,
      cellTemplate: comparisonSparklineRenderer,
      comparisonSparkline: {
        label: (model) => `${model.name}, budget left per 3 days over 90 days`,
        series: [
          {
            color: demoColors.teal,
            fill: 'solid',
            fillOpacity: 0.12,
            belowThreshold: { value: 0, color: demoColors.pink },
          },
        ],
        minValue: -45,
        maxValue: 100,
      },
    },
    {
      prop: 'measured',
      columnType: 'number',
      name: 'Budget Left',
      size: 112,
      excelExport: {
        columnProperties: ({ value }) => {
          const { scope, windowValue } = context.getMeasurement();
          const window =
            windowValue === 'Own'
              ? 'Own window'
              : `${parseInt(windowValue, 10)}-day window`;
          const objective =
            scope === 'Own objective' ? scope : `${scope} objective`;
          return `${value} · ${objective} · ${window}`;
        },
      },
      columnTemplate: sortableHeader('budget', 'Budget Left'),
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (_value, model) => ({
          kind: 'text',
          element: 'strong',
          className: `metric-number reliability-value is-${String(model.status).toLowerCase().replace(' ', '-')}`,
          text: signed(Number(model.measured)),
        }),
      },
    },
    {
      prop: 'days',
      columnType: 'number',
      name: 'Runs Out',
      size: 90,
      columnTemplate: sortableHeader('days', 'Runs Out'),
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (_value, model) => ({
          kind: 'text',
          className:
            model.status === 'Exhausted'
              ? 'metric-number reliability-value is-exhausted'
              : 'metric-number',
          text: model.status === 'Exhausted' ? 'Spent' : `${model.days} days`,
        }),
      },
    },
    {
      prop: 'alert',
      name: 'Alert',
      size: 80,
      columnTemplate: sortableHeader('alert', 'Alert'),
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (_value, model) => ({
          kind: 'text',
          className: `reliability-alert is-${String(model.alert).toLowerCase()}`,
          text: String(model.alert),
        }),
      },
    },
  ];
}
