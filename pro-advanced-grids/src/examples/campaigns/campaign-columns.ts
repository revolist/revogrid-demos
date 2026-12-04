import type { ColumnData, ColumnRegular, DataType } from '@revolist/revogrid';
import {
  bulletChartRenderer,
  comparisonSparklineRenderer,
  metricStackRenderer,
  progressLineRenderer,
  identityCellRenderer,
  cellActionRenderer,
  visualCellRenderer,
  FIlTER_SELECTION,
  FIlTER_SLIDER,
} from '@revolist/revogrid-pro';
import { ROW_ACTION_COLUMN_WIDTH } from '../../../../composables/row-action';
import { demoColors } from '../../../../composables/demo-colors';
import { compactMoney, number, pct } from '../../shared/workbench-values';
import { compareCampaignCells } from './campaign-sorting';
import { toGridRow } from './campaign-model';
import type { Campaign } from './data/campaign-fixtures';
const formatFilterNumber = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
}).format;
const signedPct = (value: number) => `${value > 0 ? '+' : ''}${pct(value)}`;
const cpaText = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});
export function createCampaignColumns(
  rows: Campaign[],
  showCampaign: (campaign: Campaign) => void,
): ColumnData {
  const bullet: ColumnRegular = {
    prop: 'roas',
    columnType: 'number',
    name: 'ROAS',
    filter: ['number', FIlTER_SLIDER],
    filterAstValueEditor: {
      kind: 'slider',
      min: 0,
      max: Math.max(1, ...rows.map((row) => Number(toGridRow(row).roas) || 0)),
      step: 'any',
      formatValue: formatFilterNumber,
    },
    size: 128,
    sortable: true,
    columnProperties: () => ({ class: 'campaign-number-header' }),
    cellTemplate: bulletChartRenderer,
    bulletChart: {
      actual: 'roas',
      target: 'target',
      display: (model) =>
        typeof model.roas === 'number' ? `${model.roas.toFixed(1)}x` : '–',
      max: 10,
      label: (value, model) =>
        value === null
          ? 'No spend'
          : `${value.toFixed(1)}x ROAS against ${Number(model.target).toFixed(1)}x target`,
    },
  };
  const columns: ColumnData = [
    {
      prop: 'label',
      name: 'Campaign',
      size: 285,
      pin: 'colPinStart',
      sortable: true,
      filter: [FIlTER_SELECTION],
      cellTemplate: identityCellRenderer,
      identityCell: {
        format: (_value, model) => ({
          label: String(model.label),
          className: 'cell-label cell-label--has-photo',
          actionClassName: 'cell-action',
          actionLabel: `Open ${model.label}`,
          detail: `${model.subtitleFlag || ''} ${model.subtitle || ''}`.trim(),
          leading: (h) =>
            h(
              'span',
              {
                class: 'cell-mark cell-mark--platform',
                'aria-hidden': 'true',
              },
              [h('i', { class: `fa-brands ${model.brandIcon}` })],
            ),
        }),
        onActivate: (model) => {
          if (model.campaign) showCampaign(model.campaign as Campaign);
        },
      },
    },
    {
      prop: 'status',
      name: 'Status',
      filter: [FIlTER_SELECTION],
      size: 112,
      sortable: true,
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (_value, model) => ({
          kind: 'badge',
          text: String(model.status),
          tone:
            model.status === 'Live'
              ? 'positive'
              : model.status === 'Limited'
                ? 'warning'
                : 'neutral',
        }),
      },
    },
    ...(
      [
        [
          'spend',
          'Spend',
          116,
          compactMoney,
          (row: Record<string, any>) =>
            row.budget
              ? `${Math.round((row.spend / row.budget) * 100)}% of ${compactMoney(row.budget)}`
              : '',
        ],
        [
          'conversions',
          'Conversions',
          160,
          number,
          (row: Record<string, any>) =>
            row.change !== undefined ? signedPct(row.change) : 'New',
        ],
        [
          'cpa',
          'CPA',
          112,
          (value: number) => cpaText.format(value),
          (row: Record<string, any>) =>
            row.cpaChange !== undefined ? signedPct(row.cpaChange) : 'New',
        ],
      ] as const
    ).flatMap(([prop, name, size, format, detail]) => {
      const column: ColumnRegular = {
        prop,
        name,
        size,
        sortable: true,
        columnType: prop === 'conversions' ? 'number' : 'currency',
      };
      column.filter = ['number', FIlTER_SLIDER];
      column.filterAstValueEditor = {
        kind: 'slider',
        min: 0,
        max: Math.max(
          1,
          ...rows.map((row) => Number(toGridRow(row)[prop]) || 0),
        ),
        step: 'any',
        formatValue: formatFilterNumber,
      };
      column.columnProperties = () => ({ class: 'campaign-number-header' });
      if (prop === 'spend') column.order = 'desc';
      column.cellTemplate = metricStackRenderer;
      column.metricStack = {
        format: (value, model) => ({
          value: typeof value === 'number' ? format(value) : '–',
          detail: detail(model),
          tone:
            prop === 'spend' ||
            (prop === 'cpa'
              ? model.cpaChange === undefined
              : model.change === undefined)
              ? 'neutral'
              : (prop === 'cpa' ? model.cpaChange < 0 : model.change > 0)
                ? 'positive'
                : 'negative',
        }),
      };
      return prop === 'cpa'
        ? [
            {
              prop: 'trend',
              name: 'Trend',
              filter: false,
              size: 120,
              sortable: true,
              minValue: 0,
              sparklineAriaLabel: 'Daily conversions over 30 days',
              cellTemplate: comparisonSparklineRenderer,
              comparisonSparkline: {
                label: 'Daily conversions over 30 days',
                minValue: 0,
                maxValue: (model: DataType) => Math.max(1, ...model.trend),
                preserveAspectRatio: 'xMidYMid meet' as const,
                series: [
                  {
                    color: demoColors.purple,
                    fill: 'solid' as const,
                    fillOpacity: 0.12,
                    endpoint: true,
                    segmentLines: true,
                  },
                ],
              },
            },
            column,
          ]
        : [column];
    }),
    {
      prop: 'trialStarts',
      name: 'Trials',
      size: 112,
      sortable: true,
      columnType: 'number',
      cellTemplate: metricStackRenderer,
      metricStack: {
        format: (value) => ({
          value: typeof value === 'number' ? number(value) : '–',
        }),
      },
    },
    {
      prop: 'paidRate',
      name: 'Paid %',
      size: 110,
      sortable: true,
      columnType: 'number',
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (value) => ({
          kind: 'text',
          className: 'metric-number',
          text: typeof value === 'number' ? `${value.toFixed(1)}%` : '–',
        }),
      },
    },
    bullet,
    {
      prop: 'buyers',
      columnType: 'number',
      name: 'New members',
      filter: ['number', FIlTER_SLIDER],
      filterAstValueEditor: {
        kind: 'slider',
        min: 0,
        max: 100,
        step: 1,
        formatValue: formatFilterNumber,
      },
      size: 160,
      sortable: true,
      columnProperties: () => ({ class: 'campaign-number-header' }),
      cellTemplate: progressLineRenderer,
      minValue: 0,
      maxValue: 100,
      formatValue: (value) => `${Math.round(value)}%`,
      progressLineAriaLabel: 'Share of new members',
    },
    {
      prop: 'actions',
      columnChooser: false,
      name: '',
      filter: false,
      size: ROW_ACTION_COLUMN_WIDTH,
      cellTemplate: cellActionRenderer,
      cellAction: {
        label: (row) => `Actions for ${row.label}`,
        visible: (row) => !!row.campaign,
        onActivate: (row) => {
          if (row.campaign) showCampaign(row.campaign as Campaign);
        },
      },
    },
  ];
  for (const column of columns) {
    if ('prop' in column && column.sortable)
      column.cellCompare = compareCampaignCells;
  }
  return columns;
}
