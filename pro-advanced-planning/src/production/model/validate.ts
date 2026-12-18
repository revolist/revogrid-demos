import { shiftContains } from './capacity.ts';
import {
  indexData,
  overlaps,
  placementsById,
  slotsPerDay,
  type Downtime,
  type Index,
  type Issue,
  type IssueCode,
  type Placement,
  type Plan,
  type ProductionData,
} from './types.ts';

export function validSlot(slot: number) {
  return Number.isSafeInteger(slot) && slot >= 0;
}

export function validOutage(data: ProductionData, outage: Downtime) {
  return (
    validSlot(outage.start) &&
    validSlot(outage.end) &&
    outage.start < outage.end &&
    outage.end <= data.horizon &&
    data.machines.some(({ id }) => id === outage.machineId)
  );
}

/** Checks application input before array allocation or scheduling. */
export function assertProductionData(data: ProductionData) {
  const index = indexData(data);
  const monday = new Date(data.epoch);
  if (
    !Number.isSafeInteger(data.epoch) ||
    monday.getUTCDay() !== 1 ||
    data.epoch % 86_400_000 ||
    !validSlot(data.horizon) ||
    data.horizon < 1 ||
    data.horizon > 175_680 ||
    !validSlot(data.reportingEnd) ||
    !data.reportingEnd ||
    data.reportingEnd > data.horizon
  ) {
    throw new Error('Invalid production calendar');
  }
  const sets = [
    [index.machines.size, data.machines.length],
    [index.employees.size, data.employees.length],
    [index.orders.size, data.orders.length],
    [index.operations.size, data.operations.length],
    [index.shifts.size, data.shifts.length],
  ];
  if (sets.some(([unique, size]) => unique !== size))
    throw new Error('Duplicate production identifier');

  for (const shift of data.shifts) {
    const { start, end, overtimeEnd, weekdays, overtimeRate } = shift;
    if (
      ![start, end, overtimeEnd].every(validSlot) ||
      start >= end ||
      end > overtimeEnd ||
      overtimeEnd > slotsPerDay ||
      weekdays.some((day) => !validSlot(day) || day > 6) ||
      !Number.isFinite(overtimeRate) ||
      overtimeRate < 0
    ) {
      throw new Error(`Invalid shift ${shift.id}`);
    }
  }
  for (const employee of data.employees) {
    if (!index.shifts.has(employee.shift))
      throw new Error(`Unknown shift for ${employee.id}`);
  }
  for (const order of data.orders) {
    const validValues =
      validSlot(order.release) &&
      validSlot(order.due) &&
      order.release <= order.due &&
      [1, 2, 3].includes(order.priority) &&
      Number.isFinite(order.value) &&
      order.value >= 0;
    if (!validValues) throw new Error(`Invalid commitment for ${order.id}`);
  }
  for (const operation of data.operations) {
    const dependencies = operation.predecessors;
    const validDependencies =
      new Set(dependencies).size === dependencies.length &&
      dependencies.every((id) => index.operations.has(id));
    if (
      !validDependencies ||
      !index.orders.has(operation.orderId) ||
      !validSlot(operation.materialReady) ||
      !validSlot(operation.duration) ||
      !operation.duration
    )
      throw new Error(`Invalid operation ${operation.id}`);
  }
  if (data.maintenance.some((outage) => !validOutage(data, outage)))
    throw new Error('Invalid maintenance window');
}

function validatePlacement(
  placement: Placement,
  context: {
    data: ProductionData;
    index: Index;
    plan: Plan;
    byOperation: Map<string, Placement>;
  },
): IssueCode[] {
  const { data, index, plan, byOperation } = context;
  const { operationId, machineId, employeeId, start, end } = placement;
  const operation = index.operations.get(operationId);
  if (
    !operation ||
    !validSlot(start) ||
    !validSlot(end) ||
    end > data.horizon ||
    end - start !== operation.duration
  ) {
    return ['invalid'];
  }
  const issues: IssueCode[] = [];
  const machine = index.machines.get(machineId);
  const employee = index.employees.get(employeeId);
  const order = index.orders.get(operation.orderId)!;
  if (!machine?.capabilities.includes(operation.capability))
    issues.push('machine');
  if (!employee?.qualifications.includes(operation.capability))
    issues.push('operator');
  const shift = employee && index.shifts.get(employee.shift);
  if (!shift || !shiftContains(shift, placement, data.allowOvertime))
    issues.push('shift');
  if (start < Math.max(order.release, operation.materialReady))
    issues.push('material');
  if (
    operation.predecessors.some(
      (id) => (byOperation.get(id)?.end ?? Infinity) > start,
    )
  )
    issues.push('dependency');
  const downtime = [...data.maintenance, ...plan.outages].some(
    (window) => window.machineId === machineId && overlaps(placement, window),
  );
  if (downtime) issues.push('downtime');
  return issues;
}

function collectOverlaps(
  placements: readonly Placement[],
  key: 'machineId' | 'employeeId',
  issues: Issue[],
) {
  const groups = new Map<string, Placement[]>();
  for (const placement of placements) {
    const group = groups.get(placement[key]) ?? [];
    group.push(placement);
    groups.set(placement[key], group);
  }
  for (const group of groups.values()) {
    group.sort((a, b) => a.start - b.start);
    let greatestEnd = -1;
    for (const placement of group) {
      if (placement.start < greatestEnd)
        issues.push({ operationId: placement.operationId, code: 'overlap' });
      greatestEnd = Math.max(greatestEnd, placement.end);
    }
  }
}

/** Independent verification of reservations and constraints, including imported schedules. */
export function validatePlan(data: ProductionData, plan: Plan): Issue[] {
  const index = indexData(data);
  const byOperation = placementsById(plan);
  const issues: Issue[] = [];
  const unplaced = new Set(plan.issues.map(({ operationId }) => operationId));
  const context = { data, index, plan, byOperation };
  if (plan.outages.some((outage) => !validOutage(data, outage)))
    issues.push({ operationId: '', code: 'invalid' });
  if (byOperation.size !== plan.placements.length)
    issues.push({ operationId: '', code: 'invalid' });
  for (const id of unplaced) {
    if (!index.operations.has(id) || byOperation.has(id))
      issues.push({ operationId: id, code: 'invalid' });
  }
  for (const operation of data.operations) {
    if (!byOperation.has(operation.id) && !unplaced.has(operation.id))
      issues.push({ operationId: operation.id, code: 'no-capacity' });
  }
  for (const placement of plan.placements) {
    for (const code of validatePlacement(placement, context))
      issues.push({ operationId: placement.operationId, code });
  }
  collectOverlaps(plan.placements, 'machineId', issues);
  collectOverlaps(plan.placements, 'employeeId', issues);
  return issues;
}
