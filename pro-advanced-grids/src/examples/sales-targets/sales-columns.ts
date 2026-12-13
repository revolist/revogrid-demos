import {
  renderCellAction,
  renderExpandIcon,
  divergingBarsRenderer,
  entityCellRenderer,
  visualCellRenderer,
  cellActionRenderer,
} from '@revolist/revogrid-pro';
import type { ColumnData, ColumnRegular, DataType } from '@revolist/revogrid';
import { ROW_ACTION_COLUMN_WIDTH } from '../../../../composables/row-action';
import { groupedMetrics } from '../../shared/workbench-columns';
import { salesHeaderTemplate, salesPeriodLabel } from './sales-config';
import { number } from '../../shared/workbench-values';
import {
  regions,
  season,
  storeMoney,
  varianceMoney,
  type Region,
  type Store,
} from './sales-model';

export function createSalesColumns({
  getMonth,
  folded,
  toggleAll,
  refresh,
  showStore,
  edit,
}: {
  getMonth: () => number;
  folded: Set<Region>;
  toggleAll: () => void;
  refresh: () => void;
  showStore: (store: Store) => void;
  edit: (store: Store) => void;
}) {
  const ratioColumn = (index: number): ColumnRegular => ({
    prop: `ratio${index}`,
    name: '% Target',
    size: 80,
    sortable: true,
    columnType: 'number',
    cellTemplate: visualCellRenderer,
    visualCell: {
      format: (value) => {
        const ratio = value as number | null,
          rounded = ratio === null ? null : Math.round(ratio);
        const tone =
          rounded === null
            ? 'neutral'
            : rounded >= 108
              ? 'very-positive'
              : rounded >= 100
                ? 'positive'
                : rounded < 85
                  ? 'very-negative'
                  : rounded < 95
                    ? 'negative'
                    : 'warning';
        const state =
          tone === 'very-positive'
            ? 'ahead'
            : tone === 'positive'
              ? 'good'
              : tone === 'very-negative'
                ? 'far-behind'
                : tone === 'negative'
                  ? 'bad'
                  : tone === 'warning'
                    ? 'warn'
                    : '';
        return {
          kind: 'heat-value',
          text: rounded === null ? '–' : `${rounded}%`,
          tone,
          className: `sales-tile ${state}`,
        };
      },
    },
  });
  const history: ColumnRegular = {
    prop: 'history',
    name: 'By Month',
    size: 112,
    cellTemplate: divergingBarsRenderer,
    divergingBars: {
      label: 'Monthly variance across the fiscal year',
      maxAbs: (model) =>
        Math.max(
          1,
          ...model.history.map((value: number | null) => Math.abs(value ?? 0)),
        ),
      highlightIndex: (model) => model.history.length - 1,
    },
  };
  const variance = (index: number): ColumnRegular => ({
    prop: `variance${index}`,
    name: 'Variance',
    size: 80,
    sortable: true,
    columnType: 'currency',
    cellTemplate: visualCellRenderer,
    visualCell: {
      format: (raw, model) => {
        if (model[`ratio${index}`] === null)
          return { kind: 'text', className: 'metric-number', text: '–' };
        const value = Number(raw);
        return {
          kind: 'text',
          className: `sales-variance ${value < 0 ? 'bad' : 'good'}`,
          tone: value < 0 ? 'negative' : 'positive',
          text: `${value < 0 ? '▼' : '▲'} ${varianceMoney(Math.abs(value))}`,
        };
      },
    },
  });
  const columns: ColumnData = groupedMetrics([
    {
      name: 'Stores',
      children: [
        {
          prop: 'regionLabel',
          name: '',
          size: 28,
          pin: 'colPinStart',
          columnProperties: () => ({ class: 'sales-region-toggle-header' }),
          columnTemplate: (h) =>
            renderCellAction(h, {
              label: 'Toggle all regions',
              className: 'cell-action',
              content: (h) =>
                renderExpandIcon(h, folded.size !== regions.length),
              onActivate: () => toggleAll(),
            }),
          cellTemplate: visualCellRenderer,
          visualCell: {
            format: (_value, model) =>
              model.total || (model.group && model.expanded)
                ? undefined
                : {
                    kind: 'rail',
                    className: `sales-region-rail region-${String(model.regionLabel).toLowerCase()} ${model.regionHead || model.group ? 'rail-start' : ''} ${model.regionSize === 1 ? 'rail-single' : ''}`,
                    parts: { action: 'cell-action' },
                    text:
                      model.regionHead && !model.group ? model.regionLabel : '',
                    actionLabel: `${model.group ? 'Expand' : 'Collapse'} ${model.regionLabel}`,
                    ...(model.regionHead || model.group
                      ? { expanded: !model.group }
                      : {}),
                  },
            onActivate: (model) => {
              if (model.group) folded.delete(model.regionLabel);
              else folded.add(model.regionLabel);
              refresh();
            },
          },
        },
        {
          prop: 'country',
          name: 'Country',
          size: 136,
          pin: 'colPinStart',
          cellTemplate: entityCellRenderer,
          entityCell: {
            format: (_value, model) => {
              if (model.total)
                return {
                  kind: 'identity',
                  label: 'Grand Total',
                  interactive: false,
                };
              if (model.group)
                return {
                  kind: 'group',
                  variant: 'inline',
                  label: model.label,
                  actionClassName: 'cell-action',
                  actionLabel: `${model.expanded ? 'Collapse' : 'Expand'} ${model.regionLabel}`,
                  expanded: !!model.expanded,
                };
              if (!model.countryHead) return;
              return {
                kind: 'identity',
                className: 'sales-country',
                label: `${model.flag ?? ''} ${model.country}`,
                detail: `${model.countryCount} stores`,
                interactive: false,
              };
            },
            onActivate: (model) => {
              if (folded.has(model.regionLabel))
                folded.delete(model.regionLabel);
              else folded.add(model.regionLabel);
              refresh();
            },
          },
        },
        {
          prop: 'label',
          name: 'Store',
          size: 275,
          pin: 'colPinStart',
          cellTemplate: entityCellRenderer,
          entityCell: {
            format: (_value, model) => {
              const compact = window.matchMedia('(max-width: 650px)').matches;
              if (model.total || model.group)
                return compact
                  ? {
                      kind: 'group',
                      variant: 'inline',
                      className: 'sales-total-compact',
                      label: model.label,
                      detail: model.subtitle,
                      interactive: false,
                    }
                  : {
                      kind: 'identity',
                      className: 'sales-total-detail',
                      label: model.subtitle,
                      labelElement: 'span',
                      interactive: false,
                    };
              const reason = model.store.missingSales[getMonth()]
                ? 'No sales'
                : (model.store.monthlyTargets?.[getMonth()] ??
                      model.store.target * season[getMonth()]) <= 0
                  ? 'No target'
                  : '';
              const detail = [model.note, reason].filter(Boolean).join(' · ');
              return {
                kind: 'identity',
                className: 'sales-store',
                label: model.label,
                actionLabel: `Open ${model.label}`,
                actionClassName: 'cell-action',
                detailPosition: 'inline',
                ...(detail ? { detail: `• ${detail}` } : {}),
                ...(compact && model.flag
                  ? {
                      leading: (h) =>
                        h(
                          'span',
                          {
                            class: 'sales-store__flag',
                            'aria-hidden': 'true',
                          },
                          model.flag,
                        ),
                    }
                  : {}),
              };
            },
            onActivate: (model) => showStore(model.store),
          },
        },
      ],
    },
    {
      prop: 'members',
      name: 'Memberships',
      size: 140,
      sortable: true,
      columnType: 'number',
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (value: unknown) => ({
          kind: 'text' as const,
          className: 'metric-number',
          text: number(Number(value)),
        }),
      },
    },
    ...['Month', 'Last 3 Months', 'Year to Date'].map((name, index) => ({
      name,
      children: [
        {
          prop: `actual${index}`,
          name: 'Actual',
          size: 74,
          sortable: true,
          columnType: 'currency',
          cellTemplate: visualCellRenderer,
          visualCell: {
            format: (value: unknown, model: DataType) => ({
              kind: 'text' as const,
              className: 'metric-number',
              text: model[`hasActual${index}`]
                ? storeMoney(Number(value))
                : '–',
            }),
          },
        },
        ...(index < 2 ? [variance(index)] : []),
        ratioColumn(index),
        ...(index === 2 ? [history] : []),
      ].map(
        (column): ColumnRegular => ({
          ...column,
          excelExport: {
            columnProperties: ({ value }) =>
              `${value} · ${salesPeriodLabel(name, getMonth())}`,
          },
        }),
      ),
    })),
    {
      prop: 'actions',
      columnChooser: false,
      name: '',
      size: ROW_ACTION_COLUMN_WIDTH,
      cellTemplate: cellActionRenderer,
      cellAction: {
        label: (row) => `Actions for ${row.label}`,
        visible: (row) => !row.total && !row.group,
        onActivate: (row) => edit(row.store),
      },
    },
  ]);
  for (const column of columns) {
    if ('children' in column && column.name)
      column.columnTemplate = salesHeaderTemplate(
        String(column.name),
        getMonth,
      );
  }
  const lead = columns[0];
  const compactColumns: ColumnData =
    'children' in lead
      ? [
          { ...lead, children: [{ ...lead.children[2], size: 149 }] },
          ...columns.slice(1),
        ]
      : columns;
  return { columns, compactColumns };
}
