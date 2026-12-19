import { orderOutcomes, planMetrics } from './metrics.ts';
import { schedule } from './schedule.ts';
import {
  downstream,
  indexData,
  overlaps,
  placementsById,
  strategies,
  type Downtime,
  type Placement,
  type Plan,
  type ProductionData,
  type Strategy,
} from './types.ts';
import { validOutage } from './validate.ts';

export function simulateBreakdown(
  data: ProductionData,
  current: Plan,
  outage: Downtime,
) {
  if (!validOutage(data, outage)) throw new Error('Invalid machine downtime');
  if (
    current.outages.some(
      ({ machineId, start, end }) =>
        machineId === outage.machineId &&
        start === outage.start &&
        end === outage.end,
    )
  ) {
    throw new Error('This breakdown is already in the approved schedule');
  }

  const index = indexData(data);
  const direct = current.placements.filter(
    (work) => work.machineId === outage.machineId && overlaps(work, outage),
  );
  const directIds = new Set(direct.map(({ operationId }) => operationId));
  const affected = downstream(index, [...directIds]);
  const fixed = current.placements.filter(
    ({ operationId }) => !affected.has(operationId),
  );
  const previous = placementsById(current);
  const outages = [...current.outages, outage];
  const options = { previous, fixed, outages, earliest: outage.start };
  const wait = schedule(data, { ...options, strategy: 'wait' });
  const expected = new Map(
    orderOutcomes(data, wait).map((outcome) => [outcome.order.id, outcome]),
  );
  const alternatives = direct.map(({ operationId }) => {
    const operation = index.operations.get(operationId)!;
    const compatible = data.machines.filter(
      (machine) =>
        machine.id !== outage.machineId &&
        machine.capabilities.includes(operation.capability),
    );
    return { operation, compatible };
  });
  const impacted = new Set(
    [...affected].map((id) => index.operations.get(id)!.orderId),
  );
  const orders = orderOutcomes(data, current)
    .filter(({ order }) => impacted.has(order.id))
    .map((before) => {
      const after = expected.get(before.order.id)!;
      const deferredBy =
        before.finish === null || after.finish === null
          ? null
          : Math.max(0, after.finish - before.finish);
      return {
        order: before.order,
        before: before.finish,
        after: after.finish,
        deferredBy,
      };
    });
  const proposals = strategies.map((strategy) => {
    const plan = schedule(data, { ...options, strategy });
    return describeProposal(data, previous, strategy, plan);
  });

  return {
    outage,
    direct: [...directIds],
    downstream: [...affected].filter((id) => !directIds.has(id)),
    alternatives,
    orders,
    affectedValue: orders.reduce((total, { order }) => total + order.value, 0),
    wait: describeProposal(data, previous, 'wait', wait),
    proposals,
  };
}

function describeProposal<T extends Strategy | 'wait'>(
  data: ProductionData,
  previous: ReadonlyMap<string, Placement>,
  strategy: T,
  plan: Plan,
) {
  const next = placementsById(plan);
  let moved = 0;
  let reassigned = 0;
  for (const [id, before] of previous) {
    const after = next.get(id);
    if (
      !after ||
      after.start !== before.start ||
      after.machineId !== before.machineId
    )
      moved++;
    if (after && after.machineId !== before.machineId) reassigned++;
  }
  return {
    strategy,
    plan,
    metrics: planMetrics(data, plan),
    moved,
    reassigned,
  };
}

export function rescheduleOperation(
  data: ProductionData,
  plan: Plan,
  move: Pick<Placement, 'operationId' | 'machineId' | 'start'>,
) {
  const index = indexData(data);
  const affected = downstream(index, [move.operationId]);
  return schedule(data, {
    strategy: 'delivery',
    fixed: plan.placements.filter(
      ({ operationId }) => !affected.has(operationId),
    ),
    previous: placementsById(plan),
    outages: plan.outages,
    move,
  });
}
