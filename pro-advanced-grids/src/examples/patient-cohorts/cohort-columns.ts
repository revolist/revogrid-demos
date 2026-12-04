import { badgeClassName, type ElementFactory } from '@revolist/ui/native';
import {
  renderSortMenuHeader,
  entityCellRenderer,
  visualCellRenderer,
  heatActionRenderer,
} from '@revolist/revogrid-pro';
import { createBenchmarkCardContent } from '@revolist/ui/benchmark-card';
import type { ColumnData, ColumnRegular, DataType } from '@revolist/revogrid';
import { make, number, total } from '../../shared/workbench-values';
import { cohortHeatTier } from './cohort-heat';
import { cohortTransition } from './cohort-transition';
import {
  outcomeDescriptions,
  outcomes,
  rate,
  type Signal,
} from './cohort-model';
import type { CohortSortKey } from './cohort-sort';

export interface CohortColumnContext {
  sort: () => { key: CohortSortKey; direction: 1 | -1 } | null;
  showNotes: () => boolean;
  signals: () => Signal[];
  toggleGroup: (name: string) => void;
  showDetails: (content: HTMLElement) => void;
}

/** Grid definitions and renderers shared by each Patient Access implementation. */
export function createCohortColumns(context: CohortColumnContext): ColumnData {
  const sortableHeader =
    (key: CohortSortKey, label: string) =>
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
        className: `cohort-sort-header ${key === 'label' ? '' : 'numeric'}`,
        direction:
          context.sort()?.key === key
            ? context.sort()?.direction === 1
              ? 'asc'
              : 'desc'
            : undefined,
      });
  return [
    {
      prop: 'label',
      name: 'Intake Signal',
      columnTemplate: sortableHeader('label', 'Intake Signal'),
      size: 292,
      pin: 'colPinStart',
      cellTemplate(h, { model }) {
        if (model.footer)
          return h('strong', { class: 'cohort-footer-label' }, [
            h('span', {}, `Visible Signals `),
            h(
              'span',
              {
                class:
                  badgeClassName({ variant: 'neutral', shape: 'rounded' }) +
                  ' demo-inline-badge',
              },
              String(model.count),
            ),
          ]);
        return entityCellRenderer!(h, {
          model,
          value: model.label,
          column: {
            prop: 'label',
            entityCell: {
              format: () =>
                model.group
                  ? {
                      kind: 'group',
                      variant: 'tree',
                      className: 'cohort-group',
                      label: String(model.label),
                      expanded: !!model.open,
                      actionClassName: 'cell-action',
                      actionLabel: `${model.open ? 'Collapse' : 'Expand'} ${model.label}`,
                      leading: (h: ElementFactory) =>
                        h(
                          'svg',
                          {
                            class: 'cohort-wave',
                            'aria-hidden': 'true',
                            viewBox: '0 0 24 24',
                            fill: 'none',
                            stroke: 'currentColor',
                            'stroke-width': '2',
                            'stroke-linecap': 'round',
                            'stroke-linejoin': 'round',
                          },
                          [h('path', { d: 'M22 12h-4l-3 9L9 3l-3 9H2' })],
                        ),
                      detail: context.showNotes()
                        ? String(model.note ?? '')
                        : undefined,
                      trailing: (h: ElementFactory) =>
                        h(
                          'span',
                          {
                            class: `${badgeClassName({ variant: 'neutral', shape: 'rounded' }) + ' demo-inline-badge'} cohort-count`,
                          },
                          String(model.count),
                        ),
                    }
                  : {
                      kind: 'identity',
                      interactive: false,
                      className: 'cohort-signal',
                      label: String(model.label),
                      detail: context.showNotes()
                        ? String(model.note ?? '')
                        : undefined,
                      prefix: (h: ElementFactory) =>
                        h(
                          'span',
                          {
                            class: `${badgeClassName({ variant: 'neutral', shape: 'rounded' }) + ' demo-inline-badge'} cohort-id`,
                          },
                          String(model.id),
                        ),
                    },
              onActivate: () => {
                context.toggleGroup(String(model.label));
              },
            },
          },
        } as any);
      },
    },
    {
      prop: 'answers',
      columnType: 'number',
      name: 'Answers',
      columnTemplate: sortableHeader('answers', 'Answers'),
      size: 127,
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (_value, model) => ({
          kind: 'text',
          className: `cohort-answers${model.group ? ' is-group' : ''}`,
          text: number(model.answers),
        }),
      },
    },
    ...outcomes.map((key) => ({
      prop: key,
      columnType: 'number',
      name: key[0].toUpperCase() + key.slice(1),
      columnTemplate: sortableHeader(key, key[0].toUpperCase() + key.slice(1)),
      size: 145,
      cellTemplate(
        h: Parameters<NonNullable<ColumnRegular['cellTemplate']>>[0],
        props: Parameters<NonNullable<ColumnRegular['cellTemplate']>>[1],
      ) {
        if (props.model.footer) {
          const n = Number(props.model[key]);
          return h(
            'strong',
            { class: `cohort-total ${key === 'hold' ? 'risk' : ''}` },
            `${number(n)} / ${rate(n, props.model.answers)}%`,
          );
        }
        return heatActionRenderer!(h, props);
      },
      heatAction: {
        format: (_value: unknown, model: DataType) => {
          const n = Number(model[key]);
          const percent = rate(n, model.answers);
          const label = `${model.label}, ${key}: ${number(n)} of ${number(model.answers)} answers, ${percent}%`;
          return {
            label,
            tooltip: label,
            value: number(n),
            detail: `${percent}%`,
            className: `cohort-heat ${cohortHeatTier(key, percent)}`,
            data: {
              'benchmark-label': String(model.label),
              'benchmark-outcome': key[0].toUpperCase() + key.slice(1),
              'benchmark-description': outcomeDescriptions[key],
              'benchmark-count': number(n),
              'benchmark-answers': number(model.answers),
              'benchmark-rate': String(percent),
              'benchmark-average': String(
                rate(
                  total(context.signals(), (row) => row[key]),
                  total(context.signals(), (row) => row.answers),
                ),
              ),
            },
          };
        },
        onActivate: (model: DataType) => {
          const answers = Number(model.answers);
          const count = Number(model[key]);
          const percent = rate(count, answers);
          const average = rate(
            total(context.signals(), (row) => row[key]),
            total(context.signals(), (row) => row.answers),
          );
          const delta = percent - average;
          const favorable = key === 'hold' ? delta < 0 : delta > 0;
          const content = createBenchmarkCardContent(document, {
            title: String(model.label),
            badge: key[0].toUpperCase() + key.slice(1),
            description: outcomeDescriptions[key],
            value: answers ? `${percent}%` : '—',
            detail: `${number(count)} of ${number(answers)} answers`,
            ...(answers
              ? {
                  change: `${delta > 0 ? '+' : ''}${delta} pts`,
                  changeTone:
                    delta === 0
                      ? ('neutral' as const)
                      : favorable
                        ? ('positive' as const)
                        : ('negative' as const),
                  progress: { value: percent, label: `${percent}%` },
                }
              : {}),
            benchmark: `Cohort average ${average}%`,
          });
          content.classList.add('cohort-checkpoint');
          const transition = cohortTransition(key, model);
          if (transition && key !== 'verified') {
            const detail = make('div', '', 'cohort-transition');
            detail.append(
              make(
                'strong',
                transition.percent == null ? '—' : `${transition.percent}%`,
              ),
              make(
                'span',
                `${number(transition.count)} of ${number(transition.denominator)} ${transition.label} progressed to ${key}`,
              ),
            );
            content.append(detail);
          }
          context.showDetails(content);
        },
      },
    })),
  ];
}
