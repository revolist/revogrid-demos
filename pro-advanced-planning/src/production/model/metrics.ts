import { overtimeCost, shiftBounds } from './capacity.ts';
import {
  indexData,
  slotsPerDay,
  type Plan,
  type ProductionData,
} from './types.ts';
import { validatePlan } from './validate.ts';

export function orderOutcomes(data: ProductionData, plan: Plan) {
  const operationCounts = new Map<string, number>();
  for (const { orderId } of data.operations) {
    operationCounts.set(orderId, (operationCounts.get(orderId) ?? 0) + 1);
  }
  const index = indexData(data);
  const completed = new Map<string, { count: number; end: number }>();
  for (const placement of plan.placements) {
    const { orderId } = index.operations.get(placement.operationId)!;
    const order = completed.get(orderId) ?? { count: 0, end: 0 };
    order.count++;
    order.end = Math.max(order.end, placement.end);
    completed.set(orderId, order);
  }
  return data.orders.map((order) => {
    const scheduled = completed.get(order.id);
    const allScheduled =
      !!scheduled && scheduled.count === operationCounts.get(order.id);
    const finish = allScheduled ? scheduled.end : null;
    const delay = finish === null ? null : Math.max(0, finish - order.due);
    return { order, finish, delay };
  });
}

export function machineWorkload(data: ProductionData, plan: Plan) {
  return data.machines.map((machine) => {
    const slots = new Uint8Array(data.reportingEnd);
    const assigned = new Set(
      data.employees
        .filter((employee) =>
          employee.qualifications.some((skill) =>
            machine.capabilities.includes(skill),
          ),
        )
        .map(({ shift }) => shift),
    );
    for (const shift of data.shifts) {
      if (!assigned.has(shift.id)) continue;
      for (let day = 0; day < data.reportingEnd; day += slotsPerDay) {
        const bounds = shiftBounds(shift, day, data.allowOvertime);
        if (bounds) slots.fill(1, bounds.start, bounds.end);
      }
    }
    for (const window of [...data.maintenance, ...plan.outages]) {
      if (window.machineId === machine.id)
        slots.fill(0, window.start, window.end);
    }
    const available = slots.reduce((total, slot) => total + slot, 0) / 2;
    let scheduled = 0;
    for (const placement of plan.placements) {
      if (
        placement.machineId === machine.id &&
        placement.start < slots.length
      ) {
        scheduled +=
          (Math.min(placement.end, slots.length) - placement.start) / 2;
      }
    }
    return {
      ...machine,
      available,
      scheduled,
      utilization: available ? scheduled / available : 0,
    };
  });
}

export function planMetrics(data: ProductionData, plan: Plan) {
  const orders = orderOutcomes(data, plan);
  const machines = machineWorkload(data, plan);
  const index = indexData(data);
  const late = orders.filter(({ delay }) => delay !== null && delay > 0);
  const unplanned = orders.filter(({ delay }) => delay === null);
  const usable = machines.reduce((sum, machine) => sum + machine.available, 0);
  const busy = machines.reduce((sum, machine) => sum + machine.scheduled, 0);
  const utilization = usable ? busy / usable : 0;
  const capacityConflicts = new Set(
    [
      ...validatePlan(data, plan).filter(
        ({ code }) =>
          code === 'overlap' || code === 'downtime' || code === 'no-capacity',
      ),
      ...plan.issues.filter(({ code }) => code === 'no-capacity'),
    ].map(({ operationId }) => operationId),
  ).size;
  const overtime = plan.placements.reduce((sum, placement) => {
    const employee = index.employees.get(placement.employeeId)!;
    return sum + overtimeCost(index.shifts.get(employee.shift)!, placement);
  }, 0);
  return {
    onTime: orders.length
      ? (orders.length - late.length - unplanned.length) / orders.length
      : 0,
    delayed: late.length,
    unplanned: unplanned.length,
    delayHours: late.reduce((hours, { delay }) => hours + delay! / 2, 0),
    valueAtRisk: [...late, ...unplanned].reduce(
      (total, { order }) => total + order.value,
      0,
    ),
    utilization,
    busiestMachine: machines.reduce(
      (peak, machine) => Math.max(peak, machine.utilization),
      0,
    ),
    overtime,
    capacityConflicts,
  };
}
