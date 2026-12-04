import { fixedDate } from '../../shared/workbench-values';
import { visitDateLabel, visitWeekday } from './visit-display';
export interface VisitActivity {
  kitchen: number;
  title: string;
  detail: string;
}
export const visitActivityDate = (day: number) =>
  `${visitWeekday.format(fixedDate(day))}, ${visitDateLabel.format(fixedDate(day))}`;
/** Add activities newest first and return an undo callback for exactly those entries. */
export function addVisitActivities(
  activities: VisitActivity[],
  items: VisitActivity[],
) {
  activities.unshift(...items.slice().reverse());
  return () => {
    for (const item of items) {
      const index = activities.indexOf(item);
      if (index >= 0) activities.splice(index, 1);
    }
  };
}
