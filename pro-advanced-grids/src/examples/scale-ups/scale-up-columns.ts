import { renderControl } from '@revolist/ui/native';
import {
  renderExpandIcon,
  renderColumnHeader,
  renderIconStack,
  metricDetailRenderer,
  splitValueRenderer,
  choiceStatusRenderer,
  cellActionRenderer,
  rankingRenderer,
  entityCellRenderer,
  type EntityCellPresentation,
} from '@revolist/revogrid-pro';
import type { ColumnData, ColumnRegular, DataType } from '@revolist/revogrid';
import { demoColors } from '../../../../composables/demo-colors';
import { ROW_ACTION_COLUMN_WIDTH } from '../../../../composables/row-action';
import { groupedMetrics } from '../../shared/workbench-columns';
import { number, pct } from '../../shared/workbench-values';
import { provincePaths, provincePathIndex } from './scale-up-map';
import { quarterDirectionLabel } from './scale-up-financials';
import {
  provinces,
  flags,
  euros,
  capital,
  type Flag,
  type Company,
} from './data/scale-up-data';
export function createScaleColumns({
  companies,
  expanded,
  toggleAll,
  toggle,
  showCompany,
  showProvince,
  edit,
  openScreen,
}: {
  companies: Company[];
  expanded: Set<string>;
  toggleAll: () => void;
  toggle: (province: string) => void;
  showCompany: (company: Company) => void;
  showProvince: (model: DataType) => void;
  edit: (company: Company) => void;
  openScreen: (company: Company, flag: Flag, current: string) => void;
}) {
  const screeningColumns: ColumnRegular[] = flags.map((flag) => ({
    prop: flag,
    name: flag,
    size: 96,
    minSize: 96,
    cellTemplate: choiceStatusRenderer,
    choiceStatus: {
      format: (value, model) => {
        const answer = String(value);
        if (!model.company) {
          const ratio = answer.split('/').map(Number);
          const breakdown = model.screenCounts?.[flag] ?? {
            yes: ratio[0],
            no: ratio[1] - ratio[0],
            missing: 0,
          };
          return {
            kind: 'summary',
            text: `${ratio[0]} of ${ratio[1]}`,
            segments: {
              parts: [
                { value: breakdown.yes, className: 'screen-yes' },
                { value: breakdown.missing, className: 'screen-missing' },
                { value: breakdown.no, className: 'screen-no' },
              ],
              total: ratio[1],
              label: `${flag}: ${breakdown.yes} yes, ${breakdown.no} no, ${breakdown.missing} not applicable`,
            },
          };
        }
        return {
          kind: 'choice',
          text: answer,
          label: `${flag} for ${model.label}: ${answer}`,
          tone:
            answer === 'Yes'
              ? 'positive'
              : answer === 'No'
                ? 'negative'
                : 'neutral',
        };
      },
      onActivate: (model) => {
        openScreen(model.company as Company, flag, String(model[flag]));
      },
    },
  }));
  const companyLogo = (
    h: Parameters<NonNullable<ColumnRegular['cellTemplate']>>[0],
    model: DataType,
  ) => {
    const company = model.company as Company;
    const index = companies.indexOf(company);
    const colors = ['green', 'orange', 'blue', 'black', 'violet'];
    const mark = company.markKind;
    const logo =
      mark === undefined
        ? h(
            'span',
            {
              class: `scale-company__mark ${colors[Math.max(0, index) % colors.length]}`,
              'aria-hidden': 'true',
            },
            model.mark,
          )
        : h(
            'svg',
            {
              class: `scale-company__logo logo-${mark}`,
              viewBox: '0 0 24 24',
              'aria-hidden': 'true',
            },
            [
              mark === 0 || mark === 3
                ? h('rect', {
                    width: 24,
                    height: 24,
                    rx: 6.5,
                    fill: 'currentColor',
                  })
                : mark === 1 || mark === 4
                  ? h('circle', {
                      cx: 12,
                      cy: 12,
                      r: 12,
                      fill: 'currentColor',
                      opacity: mark === 1 ? '.14' : '1',
                    })
                  : null,
              mark === 0
                ? h(
                    'text',
                    {
                      x: 12,
                      y: 16,
                      'text-anchor': 'middle',
                      'font-size': 13,
                      'font-weight': 500,
                      fill: demoColors.white,
                    },
                    company.label.charAt(0).toUpperCase(),
                  )
                : null,
              mark === 1
                ? h('path', {
                    d: 'M13.5 2 5 13.5h6L9.5 22 19 9.5h-6.2Z',
                    transform: 'translate(5.4 5.4) scale(.55)',
                    fill: 'currentColor',
                  })
                : null,
              mark === 2
                ? h('path', {
                    d: 'M19.5 12A7.5 7.5 0 1 1 12 4.5',
                    fill: 'none',
                    stroke: 'currentColor',
                    'stroke-width': 3.4,
                    'stroke-linecap': 'round',
                  })
                : null,
              mark === 2
                ? h('circle', { cx: 19, cy: 5, r: 2.4, fill: 'currentColor' })
                : null,
              mark === 3
                ? h('path', {
                    d: 'M5 19A14 14 0 0 1 19 5M10 19a9 9 0 0 1 9-9M15 19a4 4 0 0 1 4-4',
                    transform: 'translate(5.4 5.4) scale(.55)',
                    fill: 'none',
                    stroke: demoColors.white,
                    'stroke-width': 2.6,
                    'stroke-linecap': 'round',
                  })
                : null,
              mark === 4
                ? h('path', {
                    d: 'M4 17h16v3H4Zm3-6h13v3H7Zm3-6h10v3H10Z',
                    transform: 'translate(5.4 5.4) scale(.55)',
                    fill: demoColors.white,
                  })
                : null,
            ],
          );
    return logo;
  };
  const flagIcon =
    (model: DataType) =>
    (h: Parameters<NonNullable<ColumnRegular['cellTemplate']>>[0]) =>
      h('span', {
        class: `province-flag ${String(model.province).toLowerCase().replaceAll(' ', '-')}`,
        'aria-hidden': 'true',
      });
  const provinceDetails =
    (model: DataType) =>
    (h: Parameters<NonNullable<ColumnRegular['cellTemplate']>>[0]) =>
      renderControl(
        h,
        'button',
        {
          type: 'button',
          class: 'rv-btn province-details-trigger',
          'aria-label': `View ${model.province} details`,
          title: `View ${model.province} details`,
          onMouseDown: (event: MouseEvent) => event.stopPropagation(),
          onClick: (event: MouseEvent) => {
            event.stopPropagation();
            showProvince(model);
          },
        },
        'i',
      );
  const rankTone = (rank: number) =>
    rank === 1
      ? ('gold' as const)
      : rank === 2
        ? ('silver' as const)
        : rank === 3
          ? ('bronze' as const)
          : ('neutral' as const);
  const companyPresentation = (
    model: DataType,
    compact: boolean,
  ): EntityCellPresentation => {
    if (compact && model.total)
      return {
        kind: 'group',
        variant: 'inline',
        label: 'Netherlands',
        detail: model.label,
        interactive: false,
        leading: (h) => h('span', { 'aria-hidden': 'true' }, '🇳🇱'),
      };
    if (compact && model.provinceHead)
      return {
        kind: 'group',
        variant: 'inline',
        label: model.province,
        expanded: !!model.expanded,
        actionLabel: `${model.expanded ? 'Collapse' : 'Expand'} ${model.province}`,
        leading: flagIcon(model),
        trailing: provinceDetails(model),
        rank: { label: `#${model.rank}`, tone: rankTone(model.rank) },
      };
    if (!model.company)
      return {
        kind: 'group',
        variant: 'inline',
        className: 'scale-company--summary',
        label: model.label,
        interactive: false,
        leading: (h) =>
          renderIconStack(h, {
            items: ((model.companies ?? []) as Company[])
              .slice(0, 3)
              .map((company) => ({
                content: company.label.charAt(0).toUpperCase(),
                color: [
                  demoColors.teal,
                  demoColors.blue,
                  demoColors.purple,
                  demoColors.pink,
                ][Number(company.id.replace(/\D/g, '')) % 4],
              })),
          }),
      };
    const company = model.company as Company;
    return {
      kind: 'identity',
      label: model.label,
      detail: model.subtitle,
      actionLabel: `Open ${model.label}`,
      leading: (h) => companyLogo(h, model),
      ...(company.stage && company.stage !== 'Tracked'
        ? {
            badge: {
              text: company.stage,
              tone: company.stage === 'In Talks' ? 'positive' : 'neutral',
            },
          }
        : {}),
    };
  };
  const activateCompany = (model: DataType) =>
    model.company ? showCompany(model.company) : toggle(model.province);
  const columns: ColumnData = groupedMetrics([
    {
      prop: 'rank',
      columnType: 'number',
      name: 'Rank',
      size: 72,
      cellTemplate: rankingRenderer,
      ranking: {
        format: (_value, model) =>
          model.provinceHead
            ? {
                label: `#${model.rank}`,
                tone:
                  model.rank === 1
                    ? 'gold'
                    : model.rank === 2
                      ? 'silver'
                      : model.rank === 3
                        ? 'bronze'
                        : 'neutral',
              }
            : undefined,
      },
    },
    {
      prop: 'province',
      name: 'Province',
      size: 172,
      columnTemplate: (h) =>
        renderColumnHeader(h, {
          className: 'province-header',
          label: 'Province',
          action: {
            label: 'Fold every province',
            className: 'cell-action',
            content: (h) =>
              renderExpandIcon(h, expanded.size === provinces.length),
            onActivate: () => toggleAll(),
          },
        }),
      cellTemplate: entityCellRenderer,
      entityCell: {
        format: (_value, model) =>
          !model.provinceHead
            ? undefined
            : {
                kind: 'group',
                label: model.province,
                expanded: !!model.expanded,
                className: `province-cell ${model.expanded ? 'is-expanded' : ''}`,
                actionLabel: `${model.expanded ? 'Collapse' : 'Expand'} ${model.province}`,
                leading: flagIcon(model),
                trailing: provinceDetails(model),
                ...(model.expanded && model.provinceCount >= 2
                  ? {
                      summary: {
                        label: 'Index score',
                        value:
                          model.provinceScore == null
                            ? 'Not scored'
                            : Number(model.provinceScore).toFixed(1),
                        change:
                          model.provinceScoreChange == null
                            ? 'New'
                            : `${model.provinceScoreChange >= 0 ? '↗ +' : '↘ '}${Number(model.provinceScoreChange).toFixed(1)}`,
                        map: {
                          paths: provincePaths,
                          activeIndex: provincePathIndex[model.province],
                        },
                      },
                      ...(model.provinceCount >= 5
                        ? {
                            fields: [
                              {
                                label: 'Capital',
                                value: capital[model.province] ?? '—',
                              },
                              {
                                label: 'Companies',
                                value: String(model.provinceCount),
                              },
                              {
                                label: 'Revenue',
                                value: euros(Number(model.provinceRevenue)),
                              },
                              {
                                label: 'Staff',
                                value: number(model.provinceStaff),
                              },
                            ],
                          }
                        : {}),
                    }
                  : {}),
              },
        onActivate: (model) => toggle(model.province),
      },
    },
    {
      prop: 'label',
      name: 'Company',
      size: 274,
      cellTemplate: entityCellRenderer,
      entityCell: {
        format: (_value, model) => companyPresentation(model, false),
        onActivate: activateCompany,
      },
    },
    ...screeningColumns,
    {
      prop: 'revenue',
      name: 'Revenue',
      size: 136,
      columnType: 'currency',
      cellTemplate: metricDetailRenderer,
      metricDetail: {
        format: (value, model) => ({
          value: euros(Number(value)),
          detail:
            model.growth == null
              ? '—'
              : `${model.growth >= 0 ? '↗ +' : '↘ '}${Number(model.growth).toFixed(1)}%`,
          track: {
            kind: 'meter',
            value: Number(value),
            max: Number(model.revenueMaximum) || 1,
            label: 'Revenue scale',
            ...(model.company && model.revenueBenchmark != null
              ? { reference: Number(model.revenueBenchmark) }
              : {}),
          },
        }),
      },
    },
    {
      prop: 'margin',
      name: 'EBITDA',
      size: 112,
      columnType: 'number',
      cellTemplate: metricDetailRenderer,
      metricDetail: {
        format: (value, model) => {
          const margin = Number(value ?? 0),
            benchmark = Number(model.marginBenchmark ?? 0);
          return {
            value: value == null ? '—' : pct(Number(value)),
            valueTone: margin < 0 ? 'negative' : 'neutral',
            alignValue: 'positive-negative',
            track: {
              kind: 'variance',
              value: margin,
              min: -25,
              max: 25,
              reference: benchmark,
              label: `EBITDA ${pct(margin)}, benchmark ${pct(benchmark)}`,
            },
          };
        },
      },
    },
    {
      prop: 'staff',
      name: 'Staff',
      size: 112,
      columnType: 'number',
      cellTemplate: metricDetailRenderer,
      metricDetail: {
        format: (value, model) => ({
          value: value == null ? 'None' : number(Number(value)),
          detail:
            model.staffGrowth == null
              ? '—'
              : `${Number(model.staffGrowth) >= 0 ? '↗ +' : '↘ '}${Number(model.staffGrowth).toFixed(1)}%`,
          detailTone:
            Number(model.staffGrowth ?? 0) < 0 ? 'negative' : 'positive',
          track: {
            kind: 'tiles',
            label: `${model.company?.label ?? model.province} headcount by quarter`,
            items: Array.from({ length: 8 }, (_, index) =>
              model.staffHistory
                ? model.staffHistory[index] == null
                  ? 'unknown'
                  : model.staffHistory[index] > 0
                    ? 'positive'
                    : model.staffHistory[index] < 0
                      ? 'negative'
                      : 'neutral'
                : Number(model.staffGrowth ?? 0) >= 10 ||
                    (Number(model.staffGrowth ?? 0) > 0 && index < 7) ||
                    (index === 0 && Number(model.staffGrowth ?? 0) < 0)
                  ? 'positive'
                  : 'neutral',
            ),
            history: {
              title: `${model.company?.label ?? model.province}, headcount`,
              subtitle: 'Q4 2024 to Q3 2026',
              rows: [
                'Q4 2024',
                'Q1 2025',
                'Q2 2025',
                'Q3 2025',
                'Q4 2025',
                'Q1 2026',
                'Q2 2026',
                'Q3 2026',
              ].map((label, index) => {
                const current = model.staffSeries?.[index + 1] as
                  number | null | undefined;
                const direction = quarterDirectionLabel(
                  model.staffHistory?.[index],
                );
                return {
                  label,
                  value:
                    current == null
                      ? '—'
                      : `${number(current)}${direction || ', no comparison'}`,
                };
              }),
            },
          },
        }),
      },
    },
    {
      prop: 'score',
      name: 'Score',
      size: 100,
      columnType: 'number',
      cellTemplate: splitValueRenderer,
      splitValue: {
        format: (value, model) => ({
          value: value == null ? 'Not scored' : Number(value).toFixed(1),
          badge: value != null,
          detail:
            model.scoreChange == null
              ? 'New'
              : `${Number(model.scoreChange) > 0 ? '+' : ''}${Number(model.scoreChange).toFixed(1)}`,
          detailTone: Number(model.scoreChange) < 0 ? 'negative' : 'positive',
        }),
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
        visible: (row) => !!row.company,
        onActivate: (row) => edit(row.company),
      },
    },
  ]);

  const compactColumns: ColumnData = [
    {
      prop: 'label',
      name: 'Company',
      size: 273,
      pin: 'colPinStart',
      cellTemplate: entityCellRenderer,
      entityCell: {
        format: (_value, model) => companyPresentation(model, true),
        onActivate: activateCompany,
      },
    },
    ...columns.slice(3),
  ];

  return { columns, compactColumns };
}
