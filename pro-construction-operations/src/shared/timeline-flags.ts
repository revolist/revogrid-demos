import { commonColors } from '@revolist/ui/color-palette/common-palettes';
import { isValidIsoDate } from '@revolist/ui/dates';
import { demoColors } from '../../../composables/demo-colors';
import { CONSTRUCTION_MODEL } from './data/model';

export const CONSTRUCTION_TIME_ZONE = 'Australia/Sydney';

const milestoneCaptions: Readonly<Record<string, string>> = {
  'task:2801:3': 'Contract',
  'task:2801:9': 'Approval',
  'task:2801:15': 'Materials',
  'task:2801:21': 'Access',
  'task:2801:27': 'Completion',
};

// These are project reference dates from the demo fixture, shared independently
// of the task or resource rows projected by an individual view.
const flags = CONSTRUCTION_MODEL.projects.flatMap((project) => {
  const projectFlags = [
    {
      id: `${project.id}:start-flag`,
      date: project.startDate,
      label: 'Start',
      tooltip: `${project.name} · Project start`,
      color: commonColors.hexffcb00,
    },
    ...CONSTRUCTION_MODEL.tasks
      .filter(
        (task) =>
          task.projectRef === project.projectRef &&
          task.source === 'master' &&
          task.type === 'milestone',
      )
      .map((task, index) => ({
        id: `${task.id}:flag`,
        date: task.startDate,
        label: milestoneCaptions[task.id] ?? 'Milestone',
        tooltip: task.name,
        color: index % 2 === 0 ? demoColors.pink : demoColors.blue,
      })),
    {
      id: `${project.id}:finish-flag`,
      date: project.endDate,
      label: 'Finish',
      tooltip: `${project.name} · Project finish`,
      color: demoColors.blue,
    },
  ];

  const dates = new Set<string>();
  return projectFlags.flatMap((flag) => {
    if (!isValidIsoDate(flag.date) || dates.has(flag.date)) return [];
    dates.add(flag.date);
    return [{ ...flag, projectRef: project.projectRef }];
  });
});

export function constructionTimelineFlags(projectRef?: string) {
  return projectRef
    ? flags.filter((flag) => flag.projectRef === projectRef)
    : flags;
}
