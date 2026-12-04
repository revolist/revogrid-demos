import {
  identityCellRenderer,
  statusActionRenderer,
  visualCellRenderer,
} from '@revolist/revogrid-pro';
import type { ColumnData } from '@revolist/revogrid';
import { fixedDate } from '../../shared/workbench-values';
import { visitDateLabel as dateLabel } from './visit-display';
import {
  services,
  dueVisits,
  effectiveStatus,
  kitchenPlan,
  type Kitchen,
  type Visit,
  type Service,
} from './visit-model';
export function createVisitPlanColumns({
  kitchen,
  visits,
  plan,
  compact,
  showVisit,
  bookVisit,
}: {
  kitchen: Kitchen;
  visits: Visit[];
  plan: ReturnType<typeof kitchenPlan>;
  compact: boolean;
  showVisit: (visit: Visit, anchor: HTMLElement) => void;
  bookVisit: (preset: {
    kitchen: Kitchen;
    day?: number;
    service?: Service;
  }) => void;
}): ColumnData {
  return [
    {
      prop: 'service',
      name: 'Service',
      size: compact ? 138 : 162,
      cellTemplate: identityCellRenderer,
      identityCell: {
        format: (_value, model) => {
          const key = model.service as Service;
          return {
            label: services[key].label,
            detail: `Every ${services[key][kitchen.volume]} days`,
            labelElement: 'span',
            className: 'visit-plan-service',
          };
        },
      },
    },
    ...(!compact
      ? [
          {
            prop: 'lastDone',
            name: 'Last Done',
            size: 104,
            cellTemplate: visualCellRenderer,
            visualCell: {
              format: (_value: unknown, model: any) => ({
                kind: 'text' as const,
                text:
                  model.lastDone == null
                    ? 'Never'
                    : dateLabel.format(fixedDate(Number(model.lastDone))),
              }),
            },
          },
        ]
      : []),
    {
      prop: 'due',
      name: 'Due',
      size: compact ? 70 : 80,
      cellTemplate: visualCellRenderer,
      visualCell: {
        format: (_value, model) => ({
          kind: 'text',
          className:
            Number(model.priority) >= 3
              ? 'visit-plan-due bad'
              : Number(model.priority)
                ? 'visit-plan-due warn'
                : '',
          text: dateLabel.format(fixedDate(Number(model.due))),
        }),
      },
    },
    {
      prop: 'next',
      name: 'Next',
      size: compact ? 105 : 173,
      cellTemplate: statusActionRenderer,
      statusAction: {
        format: (_value, model) => {
          const state = model as unknown as ReturnType<
            typeof kitchenPlan
          >[number];
          if (state.next) {
            const visit = state.next,
              status = effectiveStatus(visit),
              text =
                status === 'Booked'
                  ? 'Confirmed'
                  : status === 'Completed'
                    ? 'Done'
                    : status;
            return {
              className: 'visit-plan-status',
              actionClassName: `visit-plan-next visit-plan-next--${status.toLowerCase()}`,
              label: `${services[state.service].label}, ${text}, ${dateLabel.format(fixedDate(visit.day))}`,
              text,
              detail: dateLabel.format(fixedDate(visit.day)),
            };
          }
          if (state.state === 'gap')
            return {
              className: 'visit-plan-status',
              actionClassName: 'visit-plan-book',
              label: `Book ${services[state.service].label}`,
              text: 'Book',
            };
          return {
            label: 'Not due yet',
            text: 'Not due yet',
            asText: true,
            className: 'visit-plan-empty',
          };
        },
        onActivate: (model, event) => {
          const state = model as unknown as ReturnType<
            typeof kitchenPlan
          >[number];
          if (state.next)
            showVisit(state.next, event.currentTarget as HTMLElement);
          else {
            const due = dueVisits(kitchen, visits, plan).find(
              (item) => item.service === state.service,
            );
            bookVisit({ kitchen, day: due?.day, service: state.service });
          }
        },
      },
    },
  ];
}
