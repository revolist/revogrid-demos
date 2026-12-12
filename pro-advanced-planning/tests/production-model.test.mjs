import assert from 'node:assert/strict';
import test from 'node:test';
import {
  demoBreakdown,
  makeProductionData,
} from '../src/production/model/fixtures.ts';
import { orderOutcomes, planMetrics } from '../src/production/model/metrics.ts';
import {
  createProductionPlanner,
  localPlannerPersistence,
} from '../src/production/model/planner.ts';
import { schedule } from '../src/production/model/schedule.ts';
import { simulateBreakdown } from '../src/production/model/scenarios.ts';
import { validatePlan } from '../src/production/model/validate.ts';

function smallPlant() {
  const data = makeProductionData();
  const order = { ...data.orders[0], release: 12, due: 20, value: 1000 };
  const make = (id, materialReady, predecessors = []) => ({
    id,
    orderId: order.id,
    name: id,
    capability: 'cut',
    duration: 2,
    material: 'blank',
    materialReady,
    predecessors,
    preferredMachineId: 'CNC-01',
  });
  return {
    ...data,
    horizon: 336,
    reportingEnd: 48,
    maintenance: [
      { machineId: 'CNC-01', start: 16, end: 18, reason: 'service' },
    ],
    employees: [
      {
        id: 'E',
        name: 'Qualified operator',
        shift: 'early',
        qualifications: ['cut'],
      },
    ],
    machines: data.machines.filter(({ id }) =>
      ['CNC-01', 'CNC-02', 'CNC-03', 'CNC-04'].includes(id),
    ),
    orders: [order],
    operations: [make('A', 16), make('B', 12, ['A'])],
  };
}

test('finite capacity respects material, maintenance, shifts, staff, machines and dependencies', () => {
  const data = smallPlant();
  const plan = schedule(data, { strategy: 'baseline' });
  assert.deepEqual(
    plan.placements.map(({ start, end }) => [start, end]),
    [
      [18, 20],
      [20, 22],
    ],
  );
  assert.deepEqual(validatePlan(data, plan), []);

  const outage = { machineId: 'CNC-01', start: 18, end: 48, reason: 'test' };
  const result = simulateBreakdown(data, plan, outage);
  assert.deepEqual(result.direct, ['A', 'B']);
  assert.deepEqual(
    result.alternatives[0].compatible.map(({ id }) => id),
    ['CNC-02', 'CNC-03'],
  );
  assert.equal(result.affectedValue, 1000);
  assert.equal(result.wait.plan.placements[0].start, 60);
  assert.equal(result.wait.metrics.delayHours, 22);
  for (const candidate of result.proposals)
    assert.deepEqual(validatePlan(data, candidate.plan), []);
});

test('breakdown includes downstream operations and publishes distinct, feasible trade-offs', () => {
  const data = makeProductionData();
  const baseline = schedule(data, { strategy: 'baseline' });
  const result = simulateBreakdown(data, baseline, demoBreakdown);
  const [delivery, overtime, balance] = result.proposals;
  assert.equal(data.orders.length, 50);
  assert.equal(data.operations.length, 250);
  assert.equal(baseline.placements.length, 250);
  assert.ok(
    result.direct.length > 0 && result.downstream.length > result.direct.length,
  );
  assert.equal(
    result.affectedValue,
    result.orders.reduce((sum, { order }) => sum + order.value, 0),
  );
  assert.ok(delivery.metrics.delayHours < result.wait.metrics.delayHours);
  assert.ok(overtime.metrics.overtime < delivery.metrics.overtime);
  assert.ok(balance.metrics.busiestMachine < delivery.metrics.busiestMachine);
  for (const proposal of result.proposals) {
    assert.equal(proposal.plan.issues.length, 0);
    assert.deepEqual(validatePlan(data, proposal.plan), []);
    const changed = new Set([...result.direct, ...result.downstream]);
    for (const placement of baseline.placements.filter(
      ({ operationId }) => !changed.has(operationId),
    )) {
      assert.deepEqual(
        proposal.plan.placements.find(
          ({ operationId }) => operationId === placement.operationId,
        ),
        placement,
      );
    }
  }
});

test('infeasible capacity and dependency cycles appear as explicit issues', () => {
  const data = smallPlant();
  data.shifts = [
    {
      id: 'early',
      weekdays: [0],
      start: 12,
      end: 19,
      overtimeEnd: 21,
      overtimeRate: 42,
    },
  ];
  data.allowOvertime = false;
  const impossibleData = { ...data, machines: data.machines.slice(0, 1) };
  const planner = createProductionPlanner({ data: impossibleData });
  assert.deepEqual(
    planner.state.plan.issues.map(({ code }) => code),
    ['no-capacity', 'dependency'],
  );
  planner.simulate({
    machineId: 'CNC-01',
    start: 12,
    end: 40,
    reason: 'unavailable',
  });
  assert.throws(() => planner.approve('delivery'), /complete feasible/);
  const cyclic = {
    ...data,
    operations: [
      { ...data.operations[0], predecessors: ['B'] },
      data.operations[1],
    ],
  };
  assert.deepEqual(
    schedule(cyclic, { strategy: 'baseline' }).issues.map(({ code }) => code),
    ['cycle', 'cycle'],
  );
});

test('independent validator rejects malformed, overlapping, unstaffed and out-of-shift bookings', () => {
  const data = smallPlant();
  const baseline = schedule(data, { strategy: 'baseline' });
  const invalid = {
    ...baseline,
    placements: [
      { ...baseline.placements[0], start: 15, end: 17, machineId: 'CNC-04' },
      { ...baseline.placements[1], start: 15, end: 17, machineId: 'CNC-04' },
    ],
  };
  const violations = validatePlan(data, invalid);
  assert.ok(violations.some(({ code }) => code === 'overlap'));
  assert.ok(violations.some(({ code }) => code === 'dependency'));
  assert.ok(violations.some(({ code }) => code === 'material'));
  assert.ok(violations.some(({ code }) => code === 'machine'));

  const outOfShift = {
    ...baseline,
    placements: [
      { ...baseline.placements[0], start: 35, end: 37, employeeId: 'missing' },
    ],
  };
  const codes = validatePlan(data, outOfShift).map(({ code }) => code);
  assert.ok(
    codes.includes('shift') &&
      codes.includes('operator') &&
      codes.includes('no-capacity'),
  );
});

test('KPIs use actual lateness, scheduled capacity and the configured overtime rate', () => {
  const data = smallPlant();
  data.shifts = [
    {
      id: 'early',
      weekdays: [0],
      start: 12,
      end: 21,
      overtimeEnd: 24,
      overtimeRate: 40,
    },
  ];
  data.maintenance = [];
  data.operations = [{ ...data.operations[0], materialReady: 20 }];
  const plan = schedule(data, { strategy: 'baseline' });
  const metrics = planMetrics(data, plan);
  assert.equal(orderOutcomes(data, plan)[0].finish, 22);
  assert.equal(metrics.onTime, 0);
  assert.equal(metrics.delayed, 1);
  assert.equal(metrics.delayHours, 1);
  assert.equal(metrics.valueAtRisk, 1000);
  assert.equal(metrics.overtime, 20);
  assert.equal(metrics.capacityConflicts, 0);
  assert.equal(metrics.utilization, 1 / 18);
});

test('approval, discard, rollback, undo, redo, persistence and reset are atomic', () => {
  const data = makeProductionData();
  const history = [];
  const memory = new Map();
  const persistence = localPlannerPersistence(
    {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => memory.set(key, value),
    },
    'production',
  );
  const planner = createProductionPlanner({
    data,
    persistence,
    onChange: (entry) => history.push(entry.kind),
  });
  const original = planner.state.plan;
  planner.simulate(demoBreakdown);
  planner.discard();
  assert.throws(() => planner.approve('balance'), /complete feasible/);
  assert.equal(planner.state.revision, 0);
  const result = planner.simulate(demoBreakdown);
  planner.approve('delivery');
  assert.equal(planner.state.plan, result.proposals[0].plan);
  assert.equal(planner.state.plan.outages.length, 1);
  assert.throws(
    () => planner.simulate(demoBreakdown),
    /already in the approved schedule/,
  );
  const reload = createProductionPlanner({ data, persistence });
  assert.deepEqual(reload.state, planner.state);
  planner.undo();
  assert.equal(planner.state.plan, original);
  planner.redo();
  assert.equal(planner.state.plan.outages.length, 1);
  planner.rollback();
  assert.equal(planner.state.plan, original);
  planner.reset();
  assert.equal(planner.canUndo, false);
  assert.equal(planner.canRedo, false);
  assert.equal(
    createProductionPlanner({ data, persistence }).canRollback,
    false,
  );
  assert.deepEqual(history, ['approve', 'undo', 'redo', 'rollback', 'reset']);
});

test('actual move changes the machine, rejects invalid slots and preserves canonical state on save failure', () => {
  const data = makeProductionData();
  const options = { operationId: 'WO-2401-4', machineId: 'QA-02', start: 27 };
  const planner = createProductionPlanner({ data });
  planner.move(options);
  assert.equal(
    planner.state.plan.placements.find(
      ({ operationId }) => operationId === options.operationId,
    ).machineId,
    'QA-02',
  );
  assert.deepEqual(validatePlan(data, planner.state.plan), []);
  assert.throws(
    () => planner.move({ ...options, machineId: 'CNC-01' }),
    /conflicts/,
  );
  assert.throws(() => planner.move({ ...options, start: 0 }), /conflicts/);
  const readOnly = createProductionPlanner({ data, readOnly: true });
  assert.throws(() => readOnly.move(options), /read-only/);

  const persistence = {
    load: () => null,
    save: () => {
      throw new Error('save failed');
    },
  };
  const failing = createProductionPlanner({ data, persistence });
  failing.simulate(demoBreakdown);
  assert.throws(() => failing.approve('delivery'), /save failed/);
  assert.equal(failing.state.revision, 0);
  assert.equal(failing.canUndo, false);
  assert.ok(failing.pending);
});
