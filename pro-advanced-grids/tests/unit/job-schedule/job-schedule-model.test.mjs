import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  calculateScheduleChanges,
  hasScheduleDoubleBooking,
  moveWorkdays,
  scheduleCapacityChanges,
} from '../../../src/examples/job-schedule/job-schedule-model.ts';

const job = (id, lead, days) => ({
  id,
  lead,
  label: `Job ${id}`,
  type: 'Setup',
  status: 'On Track',
  street: '',
  finish: 'Oct 16',
  due: 'Oct 16',
  days,
});

test('slides across weekends in both directions', () => {
  assert.equal(moveWorkdays(4, 1), 7);
  assert.equal(moveWorkdays(7, -1), 4);
});

test('slide preview preserves finished entries and detects collisions without mutating jobs', () => {
  const original = job(1, 'Maeve', {
    4: { kind: 'planned', hours: 8 },
    7: { kind: 'done', hours: 4 },
  });
  const before = structuredClone(original);
  const [change] = calculateScheduleChanges([original], '2026-10-12', 1);
  assert.equal(change.collision, true);
  assert.equal(change.finish, 'Oct 19');
  assert.deepEqual(original, before);
  assert.equal(
    calculateScheduleChanges([original], '2026-10-12', 0),
    undefined,
  );
  assert.equal(
    calculateScheduleChanges([original], '2026-10-12', 61),
    undefined,
  );
});

test('capacity preview includes other jobs and flags a conflicting crew booking', () => {
  const first = job(1, 'Maeve', { 4: { kind: 'planned', hours: 8 } });
  const second = job(2, 'Maeve', { 7: { kind: 'planned', hours: 6 } });
  const changes = calculateScheduleChanges([first], '2026-10-12', 1);
  assert.deepEqual(scheduleCapacityChanges([first, second], changes), [
    { day: 4, before: 8, after: 0 },
    { day: 7, before: 6, after: 14 },
  ]);
  assert.equal(hasScheduleDoubleBooking([first, second], changes), true);
  assert.equal(hasScheduleDoubleBooking([first], changes), false);
});

test('filtering and crew totals preserve source data and include all jobs', async () => {
  const { filterJobs, crewLoad } = await import('../../../src/examples/job-schedule/job-schedule-model.ts');
  const first = job(1, 'Maeve', { 7: { kind: 'planned', hours: 8 } });
  const second = job(2, 'Maeve', { 7: { kind: 'planned', hours: 6 } });
  second.type = 'Audio';
  assert.deepEqual(filterJobs([first, second], 'Audio', 'All Jobs', 'maeve'), [
    second,
  ]);
  assert.deepEqual(crewLoad([first, second], 3, 7)['day-7'], {
    count: 1,
    hours: 14,
  });
});

test('new job planning skips weekends and applies an explicit due date', async () => {
  const { planJobDays } = await import('../../../src/examples/job-schedule/job-schedule-model.ts');
  const plan = planJobDays('Setup', '2026-10-16', '2026-10-25');
  assert.deepEqual(Object.keys(plan.days), ['4', '7', '8']);
  assert.equal(plan.finish, 'Oct 20');
  assert.equal(plan.due, 'Oct 25');
});

test('bulk selection counts only future planned hours and recognizes movable work', async () => {
  const { selectedFutureHours, canSlideJobs } =
    await import('../../../src/examples/job-schedule/job-schedule-model.ts');
  const first = job(1, 'Maeve', {
    14: { kind: 'planned', hours: 8 },
    15: { kind: 'done', hours: 5 },
    16: { kind: 'planned', hours: 6 },
  });
  assert.equal(selectedFutureHours([first]), 6);
  assert.equal(canSlideJobs([first]), true);
  assert.equal(
    canSlideJobs([job(2, 'Maeve', { 15: { kind: 'missed', hours: 8 } })]),
    false,
  );
});

test('crew load totals only the requested member and visible days', async () => {
  const { crewMemberHours } = await import('../../../src/examples/job-schedule/job-schedule-model.ts');
  const first = job(1, 'Maeve', {
    6: { kind: 'done', hours: 2 },
    7: { kind: 'planned', hours: 8 },
    32: { kind: 'planned', hours: 3 },
    33: { kind: 'planned', hours: 5 },
  });
  const other = job(2, 'Idris', { 7: { kind: 'planned', hours: 9 } });
  assert.equal(crewMemberHours([first, other], 'Maeve', 7), 11);
});
