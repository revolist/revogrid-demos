import { renderControl } from '@revolist/ui/native';
import { ROW_ACTION_COLUMN_WIDTH } from '../../../../composables/row-action';
import type { ColumnData } from '@revolist/revogrid';
import {
  entityCellRenderer,
  groupSummaryRenderer,
  metricTrendRenderer,
  metricStackRenderer,
  stripPlotRenderer,
  createScaledPlotColumnType,
  renderSortMenuHeader,
  timelineRenderer,
  cellActionRenderer,
} from '@revolist/revogrid-pro';
import {
  colors,
  money,
  score,
  rate,
  scoreChange,
  rateChange,
  type Division,
  type Tier,
  type Disposition,
  type Supplier,
  type Reading,
  type QualityRow,
} from './data/supplier-quality-data';

export interface SupplierColumnContext {
  period: () => string;
  groupMode: () => string;
  expandedDivisions: () => ReadonlySet<Division>;
  highlight: () => Disposition | undefined;
  toggleHighlight: (value: Disposition) => void;
  toggleDivision: (division: Division) => void;
  toggleTier: (row: QualityRow) => void;
  showSupplier: (supplier: Supplier) => void;
  editSupplier: (supplier?: Supplier, division?: Division, tier?: Tier) => void;
}

/** Grid renderers and interaction callbacks shared by Supplier Quality views. */
export function createSupplierColumns(context: SupplierColumnContext) {
  const columnTypes = {
    qualityScorePlot: createScaledPlotColumnType({
      title: 'Lot Scores',
      titleContent: (h) =>
        renderSortMenuHeader(h, {
          label: 'Lot Scores',
          ariaLabel: 'Lot Scores column menu',
          className: 'quality-header-menu',
        }),
      domain: { min: 3.5, max: 10 },
      ticks: [4, 5, 6, 7, 8, 9, 10],
      formatTick: (value) => value.toFixed(1),
      headerContent: (h) =>
        (['Accepted', 'Rework', 'Rejected'] as Disposition[]).map((key) =>
          renderControl(
            h,
            'button',
            {
              type: 'button',
              class: `rv-btn-sm quality-legend is-${key.toLowerCase()}`,
              'aria-pressed': String(context.highlight() === key),
              onClick: (event: MouseEvent) => {
                event.stopPropagation();
                context.toggleHighlight(key);
              },
            },
            key,
          ),
        ),
      cell: (h, props, extra, domain) => {
        const row = props.model as QualityRow;
        const r = row.reading;
        if (!r.lots.length)
          return h('span', { class: 'quality-no-lots' }, 'No lots inspected');
        if (row.group || (row as QualityRow & { total?: boolean }).total) {
          const sorted = r.lots.map((lot) => lot.score).sort((a, b) => a - b);
          const at = (q: number) => sorted[Math.round((sorted.length - 1) * q)];
          return timelineRenderer!(
            h,
            {
              ...props,
              value: [
                {
                  start: at(0),
                  end: at(1),
                  label: 'Score range',
                  className: 'quality-range__whisker',
                },
                {
                  start: at(0.1),
                  end: at(0.9),
                  label: 'Middle 80%',
                  className: 'quality-range__band',
                },
              ],
              column: {
                ...props.column,
                timelineRange: { start: domain.min, end: domain.max },
                timelineAriaLabel: `Average ${score(r)}, scores from ${at(0).toFixed(1)} to ${at(1).toFixed(1)}`,
                timelineTooltip: {
                  title: `${row.division ?? 'All divisions'}${row.tier ? `, ${row.tier} tier` : ''}`,
                  subtitle: `Spread of ${r.lots.length} lots, ${context.period().toLowerCase()}`,
                  rows: [
                    { label: 'Average', value: score(r) },
                    {
                      label: 'Middle 80% of Lots',
                      value: `${at(0.1).toFixed(1)} to ${at(0.9).toFixed(1)}`,
                    },
                    {
                      label: 'Lowest Lot',
                      value: `${at(0).toFixed(1)}, ${r.lots.find((lot) => lot.score === at(0))!.product}`,
                    },
                    {
                      label: 'Highest Lot',
                      value: `${at(1).toFixed(1)}, ${r.lots.find((lot) => lot.score === at(1))!.product}`,
                    },
                  ],
                  footer: {
                    text: `${r.rejected} rejected, ${r.rework} sent to rework`,
                    color: colors.Rejected.stroke,
                  },
                },
                timelineMarkers: [
                  { value: r.score!, className: 'quality-range__mean' },
                ],
              },
            },
            extra,
          );
        }
        return stripPlotRenderer!(
          h,
          {
            ...props,
            column: {
              ...props.column,
              stripPlot: {
                domain,
                reference: r.score ?? undefined,
                label: `Average ${score(r)} over ${r.lots.length} lots: ${r.accepted} accepted, ${r.rework} rework, ${r.rejected} rejected`,
              },
            },
          },
          extra,
        );
      },
    }),
  };
  let columns: ColumnData = [
    {
      prop: 'division',
      name: 'Division',
      size: 170,
      pin: 'colPinStart',
      cellTemplate: groupSummaryRenderer,
      groupSummary: {
        format: (_value, model) => {
          if (!model.divisionHead) return;
          const row = model as QualityRow,
            r = row.divisionReading!,
            n = r.lots.length;
          const expanded =
            context.groupMode() !== 'Divisions' &&
            context.expandedDivisions().has(row.division);
          return {
            className: `quality-rail${row.divisionCompact ? ' quality-rail--compact' : ''}`,
            title: `${row.division}  ${row.divisionCount}`,
            actionLabel: `${row.division}, ${expanded ? 'fold' : 'expand'} its tiers`,
            expanded,
            value: score(r),
            valueDetail: ' avg score',
            description: `${r.rejected} of ${n} lots rejected`,
            parts: {
              heading: 'quality-rail__heading',
              value: 'quality-rail__score',
              description: 'quality-rail__warning',
              bar: 'quality-rail__bar',
              segment: 'quality-rail__key',
            },
            segments: (['Accepted', 'Rework', 'Rejected'] as Disposition[]).map(
              (key) => {
                const count =
                  key === 'Accepted'
                    ? r.accepted
                    : key === 'Rework'
                      ? r.rework
                      : r.rejected;
                const percent = n ? (count / n) * 100 : 0;
                return {
                  id: key,
                  label: `${key}    ${count}    ${Math.round(percent)}%`,
                  percent,
                  pressed: context.highlight() === key,
                  className: `is-${key.toLowerCase()}`,
                };
              },
            ),
          };
        },
        onToggle: (model) =>
          context.toggleDivision((model as QualityRow).division),
        onSegment: (_model, id) => {
          const key = id as Disposition;
          context.toggleHighlight(key);
        },
      },
    },
    {
      prop: 'label',
      name: 'Supplier',
      size: 212,
      pin: 'colPinStart',
      cellTemplate: entityCellRenderer,
      entityCell: {
        format: (_value, model) => {
          const row = model as QualityRow & { total?: boolean };
          if (row.total)
            return { kind: 'identity', label: row.label, interactive: false };
          if (row.divisionHead && row.divisionCompact)
            return { kind: 'identity', label: row.label, interactive: false };
          if (row.group)
            return {
              kind: 'group',
              variant: 'tree',
              expandIcon: 'chevron',
              className: 'quality-tier',
              label: row.label,
              detail: `Avg ${score(row.reading)}`,
              expanded: row.expanded,
              actionLabel: `${row.expanded ? 'Collapse' : 'Expand'} ${row.division} ${row.tier ?? 'division'}`,
              leading: row.tier
                ? (h) =>
                    renderControl(h, 'button',
                      {
                        type: 'button',
                        class: 'quality-tier-add demo-cell-add',
                        title: `Add ${row.tier} supplier in ${row.division}`,
                        'aria-label': `Add ${row.tier} supplier in ${row.division}`,
                        onMouseDown: (event: MouseEvent) =>
                          event.stopPropagation(),
                        onClick: (event: MouseEvent) => {
                          event.stopPropagation();
                          context.editSupplier(
                            undefined,
                            row.division,
                            row.tier,
                          );
                        },
                      },
                      '+',
                    )
                : undefined,
            };
          return {
            kind: 'identity',
            className: 'quality-supplier',
            label: row.label,
            detail:
              row.reading.score === null
                ? 'Awaiting first lot'
                : `Avg ${score(row.reading)}  /  ${scoreChange(row.reading, row.previous)}${row.supplier?.status === 'Probation' ? ' · Probation' : ''}`,
            actionLabel: `Open ${row.label}`,
          };
        },
        onActivate: (model) => {
          const row = model as QualityRow;
          if (row.group && row.tier) context.toggleTier(row);
          else if (row.group && context.groupMode() === 'Divisions') {
            context.toggleDivision(row.division);
          } else if (row.group) context.toggleDivision(row.division);
          else if (row.supplier) context.showSupplier(row.supplier);
        },
      },
    },
    {
      prop: 'accepted',
      columnType: 'number',
      name: 'Accepted',
      size: 106,
      cellTemplate: metricStackRenderer,
      metricStack: {
        format: (_value, model) => {
          const r = model.reading as Reading;
          return {
            value: rate(r),
            detail:
              r.rate === null
                ? undefined
                : rateChange(r, model.previous as Reading),
          };
        },
      },
    },
    {
      prop: 'spend',
      columnType: 'currency',
      name: 'Spend',
      size: 160,
      cellTemplate: metricTrendRenderer,
      metricTrend: {
        format: (_value, model) => {
          const r = model.reading as Reading;
          const previous = model.previous as Reading;
          const delta = r.spend - previous.spend;
          const change = previous.spend ? delta / previous.spend : 0;
          const tone =
            !previous.spend || Math.abs(change) < 0.02
              ? 'neutral'
              : delta > 0
                ? 'positive'
                : 'negative';
          return {
            className: 'quality-spend',
            layout: 'inline',
            value: r.lots.length ? money(r.spend) : 'No lots',
            detail: r.lots.length
              ? previous.spend
                ? money(Math.abs(delta))
                : 'New'
              : undefined,
            detailLabel: previous.spend
              ? `${money(Math.abs(delta))} ${delta >= 0 ? 'above' : 'below'} previous period`
              : 'New spend',
            tone,
            trend:
              tone === 'neutral'
                ? undefined
                : tone === 'positive'
                  ? 'up'
                  : 'down',
          };
        },
        showSparkline: (model) => (model.reading as Reading).lots.length > 0,
        sparkline: {
          label: (model) => `Spend trend for ${model.label}`,
          series: [
            {
              prop: 'trend',
              color: 'var(--rv-ui-text-muted)',
              endpoint: 'hollow',
            },
          ],
          tooltip: (_model, index, values) =>
            `Period ${index + 1}: ${money(values[0] ?? 0)}`,
        },
      },
    },
    {
      prop: 'lots',
      columnType: 'number',
      name: 'Lots',
      size: 96,
      cellTemplate: metricStackRenderer,
      metricStack: {
        format: (_value, model) => {
          const r = model.reading as Reading;
          return {
            value: r.lots.length ? String(r.lots.length) : 'No lots',
            detail: r.lots.length ? `${r.rejected} rejected` : undefined,
            tone: r.rejected ? 'negative' : 'neutral',
          };
        },
      },
    },
    {
      prop: 'plot',
      name: 'Lot Scores',
      size: 390,
      columnType: 'qualityScorePlot',
      excelExport: {
        cellProperties: ({ model }) => {
          const { lots } = model.reading as Reading;
          return lots.length
            ? lots.map(({ id, score }) => `${id}: ${score}`).join(', ')
            : 'No lots inspected';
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
        label: (model) => `Actions for ${model.label}`,
        visible: (model) => !!model.supplier,
        onActivate: (model) => context.showSupplier(model.supplier as Supplier),
      },
    },
  ];
  columns = columns.map((column) =>
    column.name && 'prop' in column && column.prop !== 'plot'
      ? {
          ...column,
          columnTemplate: (h) =>
            renderSortMenuHeader(h, {
              label: String(column.name),
              ariaLabel: `${column.name} column menu`,
              className: 'quality-header-menu',
            }),
        }
      : column,
  );
  return { columns, columnTypes };
}
