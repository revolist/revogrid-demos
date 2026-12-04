import { matches } from '../../shared/workbench-values';
import {
  services,
  serviceStates,
  dueVisits,
  effectiveStatus,
  coverage,
  type Kitchen,
  type Visit,
  type Service,
  type Status,
} from './visit-model';

export const serviceKeys: Service[] = [
  'air',
  'water',
  'electrical',
  'lift',
  'climate',
  'fire',
];
export const serviceLabels = serviceKeys.map((key) => services[key].label);
export const visitStatuses: Status[] = [
  'Due',
  'Booked',
  'Awaiting',
  'Completed',
  'Missed',
];
export function projectVisits(
  kitchens: readonly Kitchen[],
  visits: readonly Visit[],
  firstDay: number,
  query: string,
  selectedService: string,
  selectedStatuses: ReadonlySet<Status> = new Set(),
  applyStatus = true,
) {
  const selected = serviceKeys.find(
    (key) => services[key].label === selectedService,
  );
  return kitchens
    .flatMap((kitchen) => {
      if (selected && !kitchen.services.includes(selected)) return [];
      const allStates = serviceStates(kitchen, visits);
      const states = selected
        ? allStates.filter((state) => state.service === selected)
        : allStates;
      const schedule = [
        ...visits.filter((visit) => visit.kitchen === kitchen.id),
        ...dueVisits(kitchen, visits, allStates),
      ]
        .filter((visit) => visit.day >= firstDay && visit.day < firstDay + 21)
        .filter((visit) => !selected || visit.service === selected)
        .map((visit) =>
          visit.status === 'Due'
            ? visit
            : { ...visit, status: effectiveStatus(visit), original: visit },
        );
      if (
        query &&
        !matches(
          query,
          kitchen.label,
          kitchen.manager,
          ...schedule.map((visit) => visit.crew),
        )
      )
        return [];
      if (
        applyStatus &&
        selectedStatuses.size &&
        !schedule.some((visit) => selectedStatuses.has(visit.status))
      )
        return [];
      return [
        {
          ...kitchen,
          kitchen,
          subtitle: kitchen.manager,
          visits: schedule,
          coverage: coverage(states),
        },
      ];
    })
    .sort(
      (a, b) =>
        a.coverage.rank - b.coverage.rank || a.label.localeCompare(b.label),
    );
}
