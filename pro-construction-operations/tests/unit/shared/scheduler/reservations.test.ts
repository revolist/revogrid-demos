import { describe, expect, it } from 'vitest';
import { CONSTRUCTION_MODEL } from '../../../../src/shared/data/model';
import { projectSource } from '../../../../src/shared/data/projections';
import { taskDatesFor } from '../../../../src/shared/scheduler/dates';
import { schedulerEventsFor } from '../../../../src/shared/scheduler/projection';
import { applySchedulerTaskChanges } from '../../../../src/shared/scheduler/updates';
import type { ConstructionTask } from '../../../../src/shared/types';

const parentId = 'task:2801:17';
const executionId = 'task:2801:lookahead:8';
const residualId = `${parentId}:residual`;

function bookingsFor(tasks = CONSTRUCTION_MODEL.tasks) {
  return schedulerEventsFor(projectSource(CONSTRUCTION_MODEL, '2801', tasks));
}

function residualBookings(tasks = CONSTRUCTION_MODEL.tasks) {
  return bookingsFor(tasks).filter((event) =>
    String(event.id).startsWith(`${residualId}:`),
  );
}

describe('remaining construction work reservations', () => {
  it('books detailed work and uncovered scope once, without the parent rollup', () => {
    const events = bookingsFor();
    expect(events.some((event) => event.id === parentId)).toBe(false);
    expect(events.filter((event) => event.id === executionId)).toHaveLength(1);
    expect(residualBookings().map(taskDatesFor)).toEqual([
      { startDate: '2026-08-10', endDate: '2026-08-16' },
      { startDate: '2026-08-29', endDate: '2026-09-04' },
    ]);
    expect(residualBookings().every((event) => event.readonly)).toBe(true);
  });

  it.each([
    [
      '2026-08-24',
      '2026-09-02',
      [
        { startDate: '2026-08-10', endDate: '2026-08-23' },
        { startDate: '2026-09-03', endDate: '2026-09-04' },
      ],
    ],
    ['2026-08-10', '2026-09-04', []],
    [
      '2026-09-07',
      '2026-09-18',
      [{ startDate: '2026-08-10', endDate: '2026-09-04' }],
    ],
  ])(
    'recomputes uncovered scope after moving work to %s–%s',
    (startDate, endDate, expected) => {
      const changed = CONSTRUCTION_MODEL.tasks.map((task) =>
        task.id === executionId ? { ...task, startDate, endDate } : task,
      );
      expect(residualBookings(changed).map(taskDatesFor)).toEqual(expected);
      const unrelatedBefore = bookingsFor().find(
        (event) => event.id === 'task:2801:lookahead:1',
      );
      const unrelatedAfter = bookingsFor(changed).find(
        (event) => event.id === 'task:2801:lookahead:1',
      );
      expect(unrelatedAfter).toEqual(unrelatedBefore);
    },
  );

  it('keeps independent overlapping work visible as a real conflict', () => {
    const original = CONSTRUCTION_MODEL.tasks.find(
      (task) => task.id === executionId,
    )!;
    const independent: ConstructionTask = {
      ...original,
      id: 'independent-workshop-work',
      parentId: 'project:2801',
      entityKind: 'task',
      source: 'master',
    };
    const events = bookingsFor([...CONSTRUCTION_MODEL.tasks, independent]);
    const first = events.find((event) => event.id === executionId)!;
    const second = events.find((event) => event.id === independent.id)!;
    expect(second.resourceId).toBe(first.resourceId);
    expect(second.startDateTime).toBe(first.startDateTime);
    expect(second.endDateTime).toBe(first.endDateTime);
  });

  it('does not write derived reservation dates back into canonical tasks', () => {
    const residual = CONSTRUCTION_MODEL.tasks.find(
      (task) => task.id === residualId,
    )!;
    const changed = applySchedulerTaskChanges(CONSTRUCTION_MODEL.tasks, {
      events: bookingsFor(),
    });
    expect(changed.find((task) => task.id === residualId)).toBe(residual);
  });
});
