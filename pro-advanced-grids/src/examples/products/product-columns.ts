import type { ColumnData, ColumnRegular } from '@revolist/revogrid';
import {
  FIlTER_SELECTION,
  FIlTER_SLIDER,
  comparisonSparklineRenderer,
  metricStackRenderer,
  identityCellRenderer,
  statusSegmentsRenderer,
  cellActionRenderer,
} from '@revolist/revogrid-pro';
import { ROW_ACTION_COLUMN_WIDTH } from '../../../../composables/row-action';
import { demoColors } from '../../../../composables/demo-colors';
import { total } from '../../shared/workbench-values';
import { productIcon, productMoney } from './product-renderers';
import type { Product } from './product-model';
import type { ProductWeek } from './product-guardrails';
export function createProductColumns({
  rows,
  getWindow,
  previewWeek,
  showProduct,
  editProduct,
}: {
  rows: Product[];
  getWindow: () => number;
  previewWeek: (row: Record<string, any>) => ProductWeek | undefined;
  showProduct: (row: Product) => void;
  editProduct: (row: Product) => void;
}): ColumnData {
  const columns: ColumnData = [
    {
      prop: 'label',
      name: 'Product',
      filter: [FIlTER_SELECTION],
      size: 210,
      pin: 'colPinStart',
      sortable: true,
      cellTemplate: identityCellRenderer,
      identityCell: {
        format: (value, row) => ({
          label: String(value ?? ''),
          detail: row.subtitle,
          leading: (h: any) =>
            row.photo
              ? h('span', {
                  class: 'rv-identity-cell__image product-photo',
                  style: {
                    backgroundImage: `url(${row.photo})`,
                    backgroundPosition: row.photoPosition,
                  },
                  'aria-hidden': 'true',
                })
              : h('span', {
                  class: 'rv-identity-cell__image product-fallback',
                  innerHTML: productIcon(row.label),
                  'aria-hidden': 'true',
                }),
          actionLabel: `Open ${row.label}`,
        }),
        onActivate: (row) => showProduct(row.product),
      },
    },
    {
      prop: 'revenue',
      name: 'Revenue',
      columnType: 'currency',
      filter: ['number', FIlTER_SLIDER],
      filterAstValueEditor: {
        kind: 'slider',
        min: 0,
        max: Math.max(
          1,
          ...rows.map((row) => total(row.data, (value) => value)),
        ),
        step: 'any',
      },
      size: 140,
      sortable: true,
      columnProperties: () => ({ class: 'product-number-header' }),
      cellTemplate: metricStackRenderer,
      metricStack: {
        format: (value, row) =>
          previewWeek(row)
            ? { value: productMoney(previewWeek(row)![0]), layout: 'inline' }
            : !row.revenue
              ? {
                  value: row.disposition ?? 'No sales',
                  valueTone: 'muted',
                  layout: 'inline',
                }
              : {
                  value: productMoney(Number(value)),
                  layout: 'inline',
                  ...(row.change === null
                    ? {}
                    : {
                        detail: `${Math.abs(row.change).toFixed(1)}%`,
                        detailLabel: `${row.change < 0 ? 'Down' : 'Up'} ${Math.abs(row.change).toFixed(1)}% on the prior ${getWindow()} weeks`,
                        tone: row.change < 0 ? 'negative' : 'positive',
                        trend: row.change < 0 ? 'down' : 'up',
                      }),
                },
      },
    },
    {
      prop: 'trend',
      name: 'Revenue Trend',
      filter: false,
      size: 239,
      cellTemplate: comparisonSparklineRenderer,
      comparisonSparkline: {
        label: 'Revenue trend compared with the prior period',
        minValue: 0,
        tooltip: (_row, index, values) => {
          const date = new Date(
            Date.UTC(2026, 9, 11 - (getWindow() - 1 - index) * 7),
          );
          const dateLabel = new Intl.DateTimeFormat('en-US', {
            month: 'short',
            day: 'numeric',
            timeZone: 'UTC',
          }).format(date);
          const format = (value: number | null) =>
            value === null ? '–' : productMoney(value);
          return `Week ending ${dateLabel}\nThis period  ${format(values[1])}\nPeriod before  ${format(values[0])}`;
        },
        maxValue: (row) => Math.max(1, ...row.trend, ...row.priorTrend),
        emptyText: (row) =>
          [...row.trend, ...row.priorTrend].some((value: number) => value > 0)
            ? undefined
            : (row.disposition ?? 'No sales'),
        series: [
          {
            prop: 'priorTrend',
            color: demoColors.purpleLight,
            fill: 'gradient',
            fillOpacity: 0.1,
            segmentLines: true,
          },
          {
            color: demoColors.purple,
            fill: 'gradient',
            fillOpacity: 0.16,
            segmentLines: true,
          },
        ],
      },
    },
    {
      prop: 'profit',
      name: 'Profit',
      columnType: 'currency',
      filter: ['number', FIlTER_SLIDER],
      size: 124,
      sortable: true,
      columnProperties: () => ({ class: 'product-number-header' }),
      cellTemplate: metricStackRenderer,
      metricStack: {
        format: (value, row) => ({
          value: previewWeek(row)
            ? productMoney(previewWeek(row)![3])
            : row.revenue
              ? productMoney(Number(value))
              : (row.disposition ?? 'No sales'),
          valueTone: previewWeek(row)
            ? previewWeek(row)![3] < 0
              ? 'negative'
              : 'neutral'
            : !row.revenue
              ? 'muted'
              : Number(value) < 0
                ? 'negative'
                : 'neutral',
          layout: 'inline',
        }),
      },
    },
    {
      prop: 'stockCover',
      name: 'Est. cover',
      columnType: 'number',
      filter: ['number', FIlTER_SLIDER],
      size: 150,
      sortable: true,
      columnProperties: () => ({
        class: 'product-number-header',
        title:
          'Estimated using on-hand inventory and average weekly gross sales at list price over the last four weeks.',
      }),
      cellTemplate: metricStackRenderer,
      metricStack: {
        format: (value) => ({
          value: value == null ? '–' : `${Number(value).toFixed(1)} wk`,
          valueTone: value == null ? 'muted' : 'neutral',
          layout: 'inline',
        }),
      },
    },
    {
      prop: 'promo',
      name: 'Promo Calendar',
      filter: false,
      size: 240,
      columnType: 'promotionCalendar',
    },
    {
      prop: 'status',
      name: 'KPI Status',
      filter: [FIlTER_SELECTION],
      size: 152,
      sortable: true,
      cellTemplate: statusSegmentsRenderer,
      statusSegments: {
        format: (value, row) => ({
          label: String(value ?? ''),
          detail: row.revenue ? `${row.score}/3 met` : undefined,
          segments: (row.revenue ? row.marks : [null, null, null]).map(
            (mark: string | null, index: number) => ({
              tone:
                mark === 'met'
                  ? 'positive'
                  : mark === 'near'
                    ? 'warning'
                    : mark === 'miss'
                      ? 'negative'
                      : 'neutral',
              ...(mark
                ? {
                    label: `${['Revenue', 'Margin', 'Discount'][index]}: ${mark === 'met' ? 'met' : mark === 'near' ? 'near target' : 'missed'}`,
                  }
                : {}),
            }),
          ),
        }),
      },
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
        onActivate: (row) => editProduct(row.product),
      },
    },
  ];
  return columns;
}
