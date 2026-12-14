import { EventSchedulerPlugin } from '@revolist/scheduler';
import { parseZonedDateTimeControlValue } from '@revolist/ui/date-utils';
import { createBaseGridBindings } from '../base-grid';
import { CONSTRUCTION_TIME_ZONE } from '../data/time-zone';
import { constructionTimelineFlags } from '../timeline-flags';
import { schedulerEventsFor, schedulerResourcesFor } from './projection';
import { resourceIdsForSearch } from './search';
import type {
  ConstructionGridBindings,
  ConstructionGridOptions,
} from '../grid';
import type { ConstructionTask } from '../types';

export function createSchedulerBindings(
  source: ConstructionTask[],
  options: ConstructionGridOptions,
): ConstructionGridBindings {
  const resources = schedulerResourcesFor(source);
  return {
    ...createBaseGridBindings(),
    plugins: [EventSchedulerPlugin],
    columns: [],
    eventScheduler: {
      view: 'resourceTimeline',
      weekStartDate: options.period.start,
      dateRange: { start: options.period.start, end: options.period.end },
      locale: 'en-AU',
      timeZone: CONSTRUCTION_TIME_ZONE,
      durationMode: 'calendarDays',
      slotMinutes: 1440,
      timeRange: { start: '00:00', end: '24:00' },
      rowSize: 48,
      resourceTimelineRowSizing: { enabled: true, minEventHeight: 24 },
      resourceColumnSize: 176,
      timelineColumnSize: 88,
      editable: true,
      allowCreate: false,
      allowMove: true,
      allowResize: true,
      allowDelete: false,
      keyboardShortcuts: false,
      currentTimeMarker: false,
      timeAnnotations: constructionTimelineFlags(options.selectedProject).flatMap(
        ({ date, id, label, tooltip, color }) => {
          const dateTime = parseZonedDateTimeControlValue(
            `${date}T00:00`,
            CONSTRUCTION_TIME_ZONE,
          );
          return dateTime
            ? [{ id, label, tooltip, color, startDateTime: dateTime.toISOString() }]
            : [];
        },
      ),
      contextMenu: true,
      filters: {
        resourceIds: resourceIdsForSearch(
          resources,
          options.resourceQuery ?? '',
        ),
      },
      customization: {
        conflicts: {
          appearance: 'fill',
          className: 'construction-fabrication__scheduler-conflict-fill',
        },
      },
    },
    eventSchedulerResources: resources,
    eventSchedulerEvents: schedulerEventsFor(source),
    source: [],
  };
}
