import {
  renderColumnHeader,
  visualCellRenderer,
  type VisualCellPresentation,
} from '@revolist/revogrid-pro';
import type { ColumnData, ColumnRegular, DataType } from '@revolist/revogrid';
import { cellAction } from '../../shared/workbench-columns';
import { number, total } from '../../shared/workbench-values';
import { brandSpread } from './brand-spread';
import { styleProfit } from './brand-style-model';
import {
  ordinal,
  brandMarks,
  brandPct,
  brandCurrency,
  monthLabels,
  metrics,
  readBrand,
  aggregateBrands,
  type Brand,
  type Metric,
} from './brand-model';
import type { projectBrandGrid } from './brand-projection';

export function createBrandColumns({
  brands,
  visible,
  active,
  selected,
  compact,
  view,
  projection,
  toggle,
  showBrand,
  edit,
}: {
  brands: Brand[];
  visible: Brand[];
  active: Brand[];
  selected: Metric;
  compact: boolean;
  view: string;
  projection: ReturnType<typeof projectBrandGrid>;
  toggle: (section: string) => void;
  showBrand: (brand: Brand) => void;
  edit: (brand: Brand) => void;
}) {
  const {
    allStyles,
    profitMaximum,
    monthlyPoints,
    rangeScale,
    bestProfit,
    maxOrders,
    orderedMonths,
    monthlyMedian,
    steps,
    sectionRanks,
    overallRanks,
  } = projection;
  const read = readBrand;
  const aggregate = aggregateBrands;
  const portfolioSummary = (): VisualCellPresentation => ({
    kind: 'summary',
    className: 'brand-portfolio',
    label: compact ? undefined : 'Portfolio',
    value: brandCurrency(total(active, (brand) => read(brand, 'sales'))),
    parts: {
      label: 'brand-portfolio-name',
      value: 'brand-portfolio-amount',
      axis: 'brand-axis',
    },
    items: [
      {
        label: 'On LY',
        value: `${aggregate(active, metrics[1]) > 0 ? '+' : ''}${brandPct(aggregate(active, metrics[1]))}`,
      },
      { label: 'Margin', value: brandPct(aggregate(active, metrics[4])) },
      { label: 'Returns', value: brandPct(aggregate(active, metrics[6])) },
      {
        label: 'Sell-through',
        value: active.length
          ? brandPct(
              aggregate(
                active,
                metrics.find((metric) => metric.key === 'sellThrough')!,
              ),
            )
          : '–',
      },
    ],
    axis:
      view === 'Styles'
        ? [profitMaximum, (profitMaximum * 2) / 3, profitMaximum / 3, 0].map(
            brandCurrency,
          )
        : rangeScale.ticks.map(selected.format),
  });
  const sectionPresentation = (
    model: DataType,
  ): VisualCellPresentation | undefined => {
    if (model.band) return portfolioSummary();
    if (model.call) return { kind: 'text', text: 'Section' };
    if (model.overall)
      return { kind: 'empty', className: 'brand-overall-rail' };
    if (!model.group) return;
    const ordered = sectionRanks.get(model.group) ?? [];
    const leading = ordered[0]?.brand,
      trailing = ordered[ordered.length - 1]?.brand;
    const ahead = ordered.filter(({ score }) => score! >= 1).length;
    return {
      kind: 'section',
      className: `${model.expanded ? 'brand-section' : 'brand-section-compact'} ${String(model.group).toLowerCase()}`,
      ...(model.expanded ? {} : { layout: 'compact' as const }),
      parts: {
        action: 'cell-action',
        leaders: 'brand-leaders',
        symbol: 'brand-leader-symbol',
      },
      title: model.expanded
        ? String(model.group).toUpperCase()
        : String(model.group),
      label: 'Beat the portfolio',
      value: `${ahead} of ${ordered.length}`,
      expanded: !!model.expanded,
      actionLabel: `${model.expanded ? 'Collapse' : 'Expand'} ${model.group}`,
      ...(leading && trailing
        ? {
            leaders: [
              {
                rank: '1st',
                label: leading.label,
                color: leading.color,
                ...brandMarks[brands.indexOf(leading) % brandMarks.length],
                filled: true,
              },
              {
                rank: ordinal(active.length),
                label: trailing.label,
                color: trailing.color,
                ...brandMarks[brands.indexOf(trailing) % brandMarks.length],
                filled: true,
              },
            ],
          }
        : {}),
    };
  };
  const labelPresentation = (
    model: DataType,
  ): VisualCellPresentation | undefined => {
    if (model.band) return compact ? portfolioSummary() : undefined;
    if (model.call) return { kind: 'text', text: 'Next season call' };
    if (model.overall)
      return {
        kind: 'text',
        className: 'brand-overall-label',
        text: 'Overall rank',
        ...(compact ? {} : { detail: 'All rates' }),
      };
    if (model.group && compact)
      return {
        kind: 'text',
        text: model.label,
        expanded: !!model.expanded,
        actionLabel: `${model.expanded ? 'Collapse' : 'Expand'} ${model.group}`,
        parts: { action: 'cell-action' },
      };
    return {
      kind: 'text',
      text: model.label,
      element: model.ranking ? 'strong' : 'span',
    };
  };
  const brandPresentation = (
    brand: Brand,
    model: DataType,
  ): VisualCellPresentation | undefined => {
    const sold = read(brand, 'sales');
    if (model.band) {
      if (view === 'Styles') {
        if (!brand.styleRecords.length)
          return {
            kind: 'text',
            className: 'brand-no-sales',
            text: 'No sales',
          };
        return {
          kind: 'bubbles',
          className: 'brand-style-chart',
          label: `${brand.label} profit by style`,
          points: brand.styleRecords.map((style, index) => {
            const profit = styleProfit(style);
            return {
              tone: profit < 0 ? 'negative' : 'positive',
              title: `${style.name}: ${profit < 0 ? '−' : ''}${brandCurrency(Math.abs(profit))} profit; ${number(Math.round(style.orders))} orders`,
              tooltip: {
                title: style.name,
                subtitle: brand.label,
                rows: [
                  {
                    label: 'Profit',
                    value: `${profit < 0 ? '−' : ''}${brandCurrency(Math.abs(profit))}`,
                  },
                  {
                    label: 'Orders',
                    value: number(Math.round(style.orders)),
                  },
                ],
              },
              x: [50, 43, 58, 50, 63, 45, 56, 50][index % 8],
              y: Math.max(4, Math.min(95, 20 + (profit / profitMaximum) * 60)),
              size: 7 + Math.sqrt(style.orders / maxOrders) * 7,
            };
          }),
        };
      }
      if (!sold)
        return {
          kind: 'text',
          className: 'brand-no-sales',
          text: 'No sales',
        };
      const points = monthlyPoints(brand);
      if (!points.length)
        return {
          kind: 'text',
          className: 'brand-no-sales',
          text: 'No data',
        };
      const sorted = points.slice().sort((a, b) => a.value - b.value),
        middle = Math.floor(sorted.length / 2);
      const median =
        sorted.length % 2
          ? sorted[middle].value
          : (sorted[middle - 1].value + sorted[middle].value) / 2;
      const low = sorted[0],
        high = sorted[sorted.length - 1];
      const month = (index: number) =>
        `${monthLabels[index]} ${index < 3 ? 2025 : 2026}`;
      const positions = [low.value, median, high.value].map(
        rangeScale.position,
      ) as [number, number, number];
      return {
        kind: 'range',
        className: 'brand-range',
        color: brand.color,
        label: `${brand.label} monthly range for ${selected.label}`,
        values: positions,
        tooltip: {
          title: brand.label,
          subtitle: `${selected.label} by month`,
          rows: [
            {
              label: `Highest, ${month(high.index)}`,
              value: selected.format(high.value),
              color: brand.color,
            },
            {
              label: 'Median month',
              value: selected.format(median),
              color: brand.color,
              filled: true,
            },
            {
              label: `Lowest, ${month(low.index)}`,
              value: selected.format(low.value),
              color: brand.color,
            },
          ],
        },
      };
    }
    if (model.call)
      return {
        kind: 'decision',
        className: 'brand-call',
        parts: { action: 'cell-action' },
        text: brand.decision,
        badgeClassName: `call-${brand.decision.toLowerCase()}`,
        tone:
          brand.decision === 'Grow'
            ? 'positive'
            : brand.decision === 'Trim'
              ? 'warning'
              : brand.decision === 'Exit'
                ? 'negative'
                : 'neutral',
        actionLabel: `${brand.label} actions`,
      };
    if (!sold) return { kind: 'text', className: 'brand-no-sales', text: '–' };
    if (model.overall) {
      const index = overallRanks.findIndex((entry) => entry.brand === brand);
      if (index < 0) return;
      const rank = index + 1,
        suffix =
          rank % 100 >= 11 && rank % 100 <= 13
            ? 'th'
            : rank % 10 === 1
              ? 'st'
              : rank % 10 === 2
                ? 'nd'
                : rank % 10 === 3
                  ? 'rd'
                  : 'th';
      return {
        kind: 'text',
        className: `brand-overall-rank rank-${Math.min(rank, 4)}`,
        text: `${rank}${suffix}`,
      };
    }
    const metric = model.metric as Metric | undefined;
    if (!metric) {
      const rank =
        (
          sectionRanks.get(String(model.group) as Metric['group']) ?? []
        ).findIndex((entry) => entry.brand === brand) + 1;
      const suffix =
        rank === 1 ? 'st' : rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th';
      return {
        kind: 'text',
        className: `metric-number brand-section-rank ${rank === 1 ? 'brand-rank-best' : rank === active.length ? 'brand-rank-worst' : ''}`,
        text: `${rank}${suffix}`,
      };
    }
    const value = model[brand.id] as number;
    if (metric.key === 'change')
      return {
        kind: 'text',
        className: `brand-value ${brand.isNew ? 'brand-new' : value > 0 ? 'brand-change-up' : value < 0 ? 'brand-change-down' : ''}`,
        text: brand.isNew ? 'New' : `${value > 0 ? '+' : ''}${brandPct(value)}`,
      };
    const benchmark = ['sales', 'orders', 'newCustomers'].includes(metric.key)
      ? model.portfolio / Math.max(1, active.length)
      : model.portfolio;
    const difference = steps[metric.key]
      ? ((value - benchmark) / steps[metric.key]!) *
        ('lower' in metric ? -1 : 1)
      : 0;
    const highlighted = [
      'average',
      'margin',
      'markdown',
      'returns',
      'profitPerStyle',
      'repeat',
      'rating',
      'sellThrough',
      'agedStock',
    ].includes(metric.key);
    return {
      kind: 'text',
      className: `brand-value ${highlighted && Math.abs(difference) >= 1 ? (difference > 0 ? 'good' : 'bad') : ''} ${highlighted && Math.abs(difference) >= 2 ? 'strong' : ''}`,
      text: metric.format(value),
    };
  };
  const columns: ColumnData = [
    ...(!compact
      ? [
          {
            prop: 'group',
            name: 'Section',
            size: 148,
            pin: 'colPinStart',
            columnTemplate: () => undefined,
            cellTemplate: visualCellRenderer,
            visualCell: {
              format: (_value: unknown, model: DataType) =>
                sectionPresentation(model),
              onActivate: (model: DataType) => toggle(model.group),
            },
          } as ColumnRegular,
        ]
      : []),
    {
      prop: 'label',
      name: 'Next season call',
      size: compact ? 107 : 234,
      pin: 'colPinStart',
      columnTemplate: (h) =>
        h('span', { class: 'brand-metric-label' }, selected.label),
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (_value, model) => labelPresentation(model),
        onActivate: (model) => toggle(model.group),
      },
    },
    {
      prop: 'portfolio',
      name: 'Portfolio',
      size: 84,
      pin: 'colPinStart',
      columnType: 'number',
      columnTemplate: (h) =>
        renderColumnHeader(h, {
          className: 'brand-column-summary',
          label: 'Portfolio',
          subtitle: `${visible.length} brands`,
        }),
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (_value, model) => {
          if (model.ranking)
            return { kind: 'empty', className: 'brand-empty-rank' };
          if (model.overall)
            return {
              kind: 'empty',
              className: 'brand-empty-hatch',
              hatch: true,
            };
          if (model.band && view === 'Styles')
            return {
              kind: 'stat-list',
              className: 'brand-month-summary',
              items: [
                { label: 'Styles', value: String(allStyles.length) },
                {
                  label: 'At a loss',
                  value: String(
                    allStyles.filter((style) => styleProfit(style) < 0).length,
                  ),
                },
                {
                  label: 'Best style',
                  value: allStyles.length ? brandCurrency(bestProfit) : '–',
                },
              ],
            };
          if (model.band)
            return orderedMonths.length && monthlyMedian !== null
              ? {
                  kind: 'stat-list',
                  className: 'brand-month-summary',
                  items: [
                    {
                      label: `Highest, ${orderedMonths[orderedMonths.length - 1].month}`,
                      value: selected.format(
                        orderedMonths[orderedMonths.length - 1].value,
                      ),
                    },
                    {
                      label: 'Median',
                      value: selected.format(monthlyMedian),
                    },
                    {
                      label: `Lowest, ${orderedMonths[0].month}`,
                      value: selected.format(orderedMonths[0].value),
                    },
                  ],
                }
              : { kind: 'text', element: 'small', text: 'No data' };
          return model.metric
            ? {
                kind: 'text',
                element: 'strong',
                className: 'metric-number',
                text: `${model.metric.key === 'change' && model.portfolio > 0 ? '+' : ''}${model.metric.format(model.portfolio)}`,
              }
            : undefined;
        },
      },
    },
    ...visible.map((brand): ColumnRegular => ({
      prop: brand.id,
      name: brand.label,
      size: 78,
      columnType: 'number',
      excelExport: {
        cellProperties: ({ model }) => {
          if (!model.call && !model.ranking && !model.overall) return;
          const presentation = brandPresentation(brand, model);
          if (
            presentation?.kind === 'decision' ||
            presentation?.kind === 'text'
          ) {
            return presentation.text;
          }
        },
      },
      columnTemplate(h) {
        return h(
          'div',
          { class: 'brand-heading', style: { '--brand': brand.color } },
          [
            h(
              'svg',
              {
                class: 'brand-symbol',
                viewBox:
                  brandMarks[brands.indexOf(brand) % brandMarks.length].viewBox,
                fill: 'currentColor',
                'aria-hidden': 'true',
              },
              [
                h('path', {
                  d: brandMarks[brands.indexOf(brand) % brandMarks.length].path,
                }),
              ],
            ),
            cellAction(
              h,
              `Open ${brand.label}`,
              brand.label.split(' ')[0],
              () => showBrand(brand),
            ),
          ],
        );
      },
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (_value, model) => brandPresentation(brand, model),
        onActivate: () => edit(brand),
      },
    })),
    {
      prop: 'spread',
      name: 'Spread',
      size: 124,
      columnTemplate: (h) =>
        renderColumnHeader(h, {
          className: 'brand-column-summary',
          label: 'Spread',
          subtitle: 'Right is best',
        }),
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (_value, model) => {
          if (model.call)
            return {
              kind: 'text',
              element: 'small',
              text: 'Weaker        Stronger',
            };
          if (model.ranking || model.overall || model.band)
            return {
              kind: 'empty',
              className: 'brand-empty-hatch',
              hatch: true,
            };
          if (!model.metric || !active.length) return;
          const metric = model.metric as Metric;
          const sizeMetric = [
            'sales',
            'orders',
            'newCustomers',
            'stockCost',
          ].includes(metric.key);
          const result = brandSpread(
            active.map((brand) => ({
              value:
                metric.key === 'change' && brand.isNew
                  ? null
                  : Number(model[brand.id]),
              sales: read(brand, 'sales'),
            })),
            sizeMetric ? null : Number(model.portfolio),
            'lower' in metric && metric.lower,
            ['change', 'profitPerStyle'].includes(metric.key),
          );
          if (!result) return;
          return {
            kind: 'strip',
            options: {
              label: 'Relative position of each brand',
              domain: { min: 0, max: 1 },
              reference: result.portfolio ?? undefined,
              zero: result.zero ?? undefined,
              points: result.points.map((point) => {
                const brand = active[point.index];
                return {
                  value: point.position,
                  size: point.size,
                  color: `color-mix(in srgb, ${brand.color} 40%, var(--rv-ui-surface))`,
                  borderColor: brand.color,
                  title: `${brand.label} · ${metric.format(Number(model[brand.id]))}`,
                };
              }),
            },
          };
        },
      },
    },
  ];
  return columns;
}
