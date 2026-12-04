import { fixedDate } from '../../shared/workbench-values';
import { visitDate, visitDateLabel } from './visit-display';
import {
  services,
  coverage,
  kitchenPlan,
  type Kitchen,
  type Visit,
} from './visit-model';
import type { VisitActivity } from './visit-activity';
export function siteDetails(
  site: Kitchen,
  visits: readonly Visit[],
  activities: readonly VisitActivity[],
) {
  const plan = kitchenPlan(site, visits),
    history = visits
      .filter(
        (visit) => visit.kitchen === site.id && visit.status === 'Completed',
      )
      .sort((a, b) => b.day - a.day),
    changes = activities.filter((item) => item.kitchen === site.id),
    result = coverage(plan),
    important = result.important;
  const note =
    !important || !result.priority
      ? 'On track'
      : `${services[important.service].short} ${result.priority === 4 ? 'missed' : result.priority === 3 ? 'lapsed' : result.priority === 2 ? `due ${visitDateLabel.format(fixedDate(important.due))}` : 'booked late'}`;
  return { plan, history, changes, result, note };
}
export function exportSiteHistory(
  site: Kitchen,
  history: readonly Visit[],
  changes: readonly VisitActivity[],
) {
  const quote = (value: unknown) =>
    `"${String(value ?? '').replace(/"/g, '""')}"`;
  const lines = [
    ['Date', 'Service', 'Technician', 'Report', 'Notes'],
    ...changes.map((item) => [visitDate(4), item.title, '', '', item.detail]),
    ...history.map((visit) => [
      visitDate(visit.day),
      services[visit.service].label,
      visit.crew,
      visit.report,
      visit.notes ?? '',
    ]),
  ];
  const url = URL.createObjectURL(
    new Blob([lines.map((line) => line.map(quote).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `${site.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-history.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
