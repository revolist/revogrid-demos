import { describe, expect, it } from 'vitest';
import { CONSTRUCTION_MODEL } from '../../../../src/shared/data/model';
import { projectSource } from '../../../../src/shared/data/projections';
import { taskDatesFor } from '../../../../src/shared/scheduler/dates';
import { schedulerEventsFor } from '../../../../src/shared/scheduler/projection';
import { applyConstructionTaskChange } from '../../../../src/shared/services/task-change';

const masterId = 'task:2801:17';
const residualId = `${masterId}:residual`;
const executionId = 'task:2801:lookahead:8';

describe('authored construction schedule envelopes', () => {
  it('keeps remaining reservations inside an edited master window and on its assigned crew', () => {
    const result = applyConstructionTaskChange(
      {
        action: 'edit',
        taskId: masterId,
        changes: {
          startDate: '2026-08-17',
          endDate: '2026-09-11',
          resourceName: 'Install Crew B',
          calendarId: 'cal-site_mon_fri',
        },
      },
      CONSTRUCTION_MODEL.tasks,
      false,
    );

    expect(result.accepted).toBe(true);
    expect(result.refreshProjection).toBe(true);
    expect(result.tasks.find((task) => task.id === residualId)).toMatchObject({
      id: residualId,
      startDate: '2026-08-17',
      endDate: '2026-09-11',
      resourceName: 'Install Crew B',
      calendarId: 'cal-site_mon_fri',
      percentDone: 0,
      workflowStatus: 'not-started',
    });
    expect(result.tasks.find((task) => task.id === masterId)?.percentDone).toBe(
      45,
    );
    const bookings = schedulerEventsFor(
      projectSource(CONSTRUCTION_MODEL, '2801', result.tasks),
    ).filter((event) => String(event.id).startsWith(`${residualId}:`));
    expect(bookings.map(taskDatesFor)).toEqual([
      { startDate: '2026-08-29', endDate: '2026-09-11' },
    ]);
    expect(bookings.map((event) => event.resourceId)).toEqual([
      'resource:install-crew-b',
    ]);
  });

  it('does not turn a child overrun into additional authored reservations', () => {
    const residual = CONSTRUCTION_MODEL.tasks.find(
      (task) => task.id === residualId,
    );
    const result = applyConstructionTaskChange(
      {
        action: 'edit',
        taskId: executionId,
        changes: { startDate: '2026-09-21', endDate: '2026-09-25' },
      },
      CONSTRUCTION_MODEL.tasks,
      false,
    );
    const source = projectSource(CONSTRUCTION_MODEL, '2801', result.tasks);

    expect(result.refreshProjection).toBe(false);
    expect(result.tasks.find((task) => task.id === residualId)).toBe(residual);
    expect(source.find((task) => task.id === masterId)?.endDate).toBe(
      '2026-09-25',
    );
    const bookings = schedulerEventsFor(source).filter((event) =>
      String(event.id).startsWith(`${residualId}:`),
    );
    expect(bookings.map(taskDatesFor)).toEqual([
      { startDate: '2026-08-10', endDate: '2026-09-04' },
    ]);
  });

  it('keeps ordinary master edits and unchanged envelope fields incremental', () => {
    const master = CONSTRUCTION_MODEL.tasks.find(
      (task) => task.id === masterId,
    )!;
    const residual = CONSTRUCTION_MODEL.tasks.find(
      (task) => task.id === residualId,
    );
    const result = applyConstructionTaskChange(
      {
        action: 'edit',
        taskId: masterId,
        changes: {
          name: 'Fabricate balustrade panels — revised',
          startDate: master.startDate,
          percentDone: 60,
        },
      },
      CONSTRUCTION_MODEL.tasks,
      false,
    );

    expect(result.refreshProjection).toBe(false);
    expect(result.tasks.find((task) => task.id === residualId)).toBe(residual);
    expect(result.tasks.find((task) => task.id === masterId)).toMatchObject({
      name: 'Fabricate balustrade panels — revised',
      percentDone: 60,
    });
  });
});
