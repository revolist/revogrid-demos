import { describe, expect, it } from 'vitest';
import { constructionAssignmentsFor } from '../../../../src/shared/data/assignments';
import { CONSTRUCTION_MODEL } from '../../../../src/shared/data/model';
import { projectSource } from '../../../../src/shared/data/projections';
import {
  schedulerDatesFor,
  taskDatesFor,
} from '../../../../src/shared/scheduler/dates';
import {
  schedulerEventsFor,
  schedulerResourcesFor,
} from '../../../../src/shared/scheduler/projection';
import { applySchedulerTaskChanges } from '../../../../src/shared/scheduler/updates';

const basePlateId = 'task:2801:lookahead:1';

describe('construction schedule synchronization', () => {
  it.each([
    [
      'winter',
      '2026-08-24',
      '2026-08-26',
      '2026-08-23T14:00:00.000Z',
      '2026-08-26T14:00:00.000Z',
    ],
    [
      'summer',
      '2027-01-04',
      '2027-01-06',
      '2027-01-03T13:00:00.000Z',
      '2027-01-06T13:00:00.000Z',
    ],
    [
      'daylight saving transition',
      '2026-10-02',
      '2026-10-05',
      '2026-10-01T14:00:00.000Z',
      '2026-10-05T13:00:00.000Z',
    ],
  ])(
    'round-trips inclusive Sydney dates in %s',
    (_label, startDate, endDate, startDateTime, endDateTime) => {
      const dates = schedulerDatesFor({ startDate, endDate });
      expect(dates).toEqual({ startDateTime, endDateTime });
      expect(taskDatesFor(dates)).toEqual({ startDate, endDate });
    },
  );

  it('keeps a finish on the occupied Sydney date when the endpoint is not midnight', () => {
    expect(
      taskDatesFor({
        startDateTime: '2026-08-23T14:00:00.000Z',
        endDateTime: '2026-08-27T02:00:00.000Z',
      }),
    ).toEqual({ startDate: '2026-08-24', endDate: '2026-08-27' });
  });

  it('preserves dates and the reassigned crew when both views are rebuilt', () => {
    const source = projectSource(CONSTRUCTION_MODEL, '2801');
    const booking = schedulerEventsFor(source).find(
      (event) => event.id === basePlateId,
    )!;
    const changed = applySchedulerTaskChanges(CONSTRUCTION_MODEL.tasks, {
      events: [{ ...booking, resourceId: 'resource:install-crew-b' }],
    });
    const task = changed.find((item) => item.id === basePlateId)!;

    expect(task).toMatchObject({
      startDate: '2026-08-24',
      endDate: '2026-08-26',
      resourceName: 'Install Crew B',
      calendarId: 'cal-site_mon_fri',
    });
    expect(
      constructionAssignmentsFor(changed).find(
        (assignment) => assignment.taskId === task.id,
      ),
    ).toMatchObject({ resourceId: 'resource:install-crew-b' });
    expect(
      schedulerResourcesFor([task]).map((resource) => resource.name),
    ).toEqual(['Install Crew B']);
    const projected = schedulerEventsFor(
      projectSource(CONSTRUCTION_MODEL, '2801', changed),
    );
    expect(projected.find((event) => event.id === task.id)).toMatchObject({
      resourceId: 'resource:install-crew-b',
      startDateTime: booking.startDateTime,
      endDateTime: booking.endDateTime,
    });
  });

  it('does not accumulate date drift over repeated resource changes', () => {
    let tasks = CONSTRUCTION_MODEL.tasks;
    for (const resource of ['b', 'a', 'b']) {
      const booking = schedulerEventsFor(
        projectSource(CONSTRUCTION_MODEL, '2801', tasks),
      ).find((event) => event.id === basePlateId)!;
      tasks = applySchedulerTaskChanges(tasks, {
        events: [
          { ...booking, resourceId: `resource:install-crew-${resource}` },
        ],
      });
      expect(tasks.find((task) => task.id === basePlateId)).toMatchObject({
        startDate: '2026-08-24',
        endDate: '2026-08-26',
      });
    }
  });

  it('keeps an authored task calendar when its resource has not changed', () => {
    const original = CONSTRUCTION_MODEL.tasks.find(
      (task) => task.id === basePlateId,
    )!;
    const task = { ...original, calendarId: 'cal-office_mon_fri' };
    const [changed] = applySchedulerTaskChanges([task], {
      events: schedulerEventsFor([task]),
    });
    expect(changed.calendarId).toBe('cal-office_mon_fri');
  });

  it('preserves assignment metadata and resource aliases', () => {
    const original = CONSTRUCTION_MODEL.assignments.find(
      (assignment) => assignment.taskId === basePlateId,
    )!;
    const model = {
      ...CONSTRUCTION_MODEL,
      assignments: [{ ...original, allocationUnits: 60, notes: 'Shared crew' }],
    };
    const task = CONSTRUCTION_MODEL.tasks.find(
      (item) => item.id === basePlateId,
    )!;
    expect(
      constructionAssignmentsFor(
        [{ ...task, resourceName: 'Install Crew B' }],
        model,
      ),
    ).toEqual([
      {
        ...original,
        allocationUnits: 60,
        notes: 'Shared crew',
        resourceId: 'resource:install-crew-b',
      },
    ]);
    const lift = CONSTRUCTION_MODEL.tasks.find(
      (item) => item.resourceName === 'Hired EWP',
    )!;
    expect(constructionAssignmentsFor([lift])[0].resourceId).toBe(
      'resource:hired-ewp-scissor-lift',
    );
  });
  it('retains multiple resources across scheduler and Gantt projections', () => {
    const task = CONSTRUCTION_MODEL.tasks.find(
      (item) => item.id === basePlateId,
    )!;
    const [event] = schedulerEventsFor([task]);
    const ids = ['resource:install-crew-a', 'resource:install-crew-b'];
    const [changed] = applySchedulerTaskChanges([task], {
      event: { ...event, resourceId: undefined, resourceIds: ids },
    });
    expect(changed.schedulerResourceIds).toEqual(ids);
    expect(schedulerEventsFor([changed])[0].resourceIds).toEqual(ids);
    const assignments = constructionAssignmentsFor([changed]);
    expect(assignments.map((item) => item.resourceId)).toEqual(ids);
    expect(new Set(assignments.map((item) => item.id)).size).toBe(2);
  });
});
