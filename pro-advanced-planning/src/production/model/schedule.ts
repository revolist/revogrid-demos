import { Capacity, overtimeCost } from './capacity.ts';
import {
  indexData,
  type Downtime,
  type Index,
  type Issue,
  type Operation,
  type Placement,
  type ProductionData,
  type Strategy,
} from './types.ts';

interface ScheduleOptions {
  strategy: Strategy | 'baseline' | 'wait';
  outages?: readonly Downtime[];
  fixed?: readonly Placement[];
  previous?: ReadonlyMap<string, Placement>;
  earliest?: number;
  move?: Pick<Placement, 'operationId' | 'machineId' | 'start'>;
}

function orderRank(
  index: Index,
  options: ScheduleOptions,
  a: Operation,
  b: Operation,
) {
  const orderA = index.orders.get(a.orderId)!;
  const orderB = index.orders.get(b.orderId)!;
  if (options.strategy === 'overtime' || options.strategy === 'balance') {
    const startA = options.previous?.get(a.id)?.start ?? orderA.release;
    const startB = options.previous?.get(b.id)?.start ?? orderB.release;
    if (startA !== startB) return startA - startB;
  }
  return (
    orderA.priority - orderB.priority ||
    orderA.due - orderB.due ||
    a.id.localeCompare(b.id)
  );
}

/** Priority queue for eligible operations. Each dependency edge is visited once. */
class ReadyQueue {
  private nodes: Operation[] = [];

  private rank: (a: Operation, b: Operation) => number;

  constructor(rank: (a: Operation, b: Operation) => number) {
    this.rank = rank;
  }

  add(operation: Operation) {
    const nodes = this.nodes;
    let index = nodes.length;
    nodes.push(operation);
    while (index) {
      const parent = Math.floor((index - 1) / 2);
      if (this.rank(nodes[parent], operation) <= 0) break;
      nodes[index] = nodes[parent];
      index = parent;
    }
    nodes[index] = operation;
  }

  take() {
    const nodes = this.nodes;
    const first = nodes[0];
    const last = nodes.pop();
    if (!last || !nodes.length) return first;
    let index = 0;
    while (index * 2 + 1 < nodes.length) {
      let child = index * 2 + 1;
      if (
        child + 1 < nodes.length &&
        this.rank(nodes[child + 1], nodes[child]) < 0
      )
        child++;
      if (this.rank(last, nodes[child]) <= 0) break;
      nodes[index] = nodes[child];
      index = child;
    }
    nodes[index] = last;
    return first;
  }
}

function candidateScore(
  options: ScheduleOptions,
  placement: Placement,
  capacity: Capacity,
  cost: number,
  preferred?: string,
) {
  const { end, machineId } = placement;
  if (options.strategy === 'overtime')
    return [cost, end, Number(machineId !== preferred)];
  if (options.strategy === 'balance') {
    const loadPenalty = Math.min(24, capacity.load(machineId) / 10);
    return [end + loadPenalty, end, cost];
  }
  if (options.strategy === 'baseline')
    return [Number(machineId !== preferred), end, cost];
  return [end, cost, Number(machineId !== preferred)];
}

function outranks(score: number[], current: number[]) {
  const index = score.findIndex((value, i) => value !== current[i]);
  return index !== -1 && score[index] < current[index];
}

function selectPlacement(
  operation: Operation,
  earliest: number,
  context: {
    data: ProductionData;
    index: Index;
    options: ScheduleOptions;
    capacity: Capacity;
  },
) {
  const { data, index, options, capacity } = context;
  const { id, capability, duration } = operation;
  const move = options.move?.operationId === id ? options.move : undefined;
  if (move && move.start < earliest) return;
  const preferred =
    options.previous?.get(id)?.machineId ?? operation.preferredMachineId;
  const requiredMachine =
    move?.machineId ?? (options.strategy === 'wait' ? preferred : undefined);
  const employees = data.employees.filter((employee) =>
    employee.qualifications.includes(capability),
  );
  let best: { placement: Placement; score: number[] } | undefined;

  for (const machine of data.machines) {
    if (
      !machine.capabilities.includes(capability) ||
      (requiredMachine && requiredMachine !== machine.id)
    )
      continue;
    for (const employee of employees) {
      const request = {
        machineId: machine.id,
        employee,
        earliest: move?.start ?? earliest,
        exact: !!move,
        duration,
      };
      const regularFirst = options.strategy === 'overtime';
      let window = capacity.firstSlot({
        ...request,
        overtime: !regularFirst && data.allowOvertime,
      });
      if (!window && regularFirst && data.allowOvertime) {
        window = capacity.firstSlot({ ...request, overtime: true });
      }
      if (!window) continue;
      const placement = {
        ...window,
        operationId: id,
        machineId: machine.id,
        employeeId: employee.id,
      };
      const cost = overtimeCost(index.shifts.get(employee.shift)!, placement);
      const score = candidateScore(
        options,
        placement,
        capacity,
        cost,
        preferred,
      );
      if (!best || outranks(score, best.score)) best = { placement, score };
    }
  }

  return best?.placement;
}

export function schedule(data: ProductionData, options: ScheduleOptions) {
  const index = indexData(data);
  const outages = options.outages ?? [];
  const capacity = new Capacity(data, index, outages);
  const placements = new Map(
    (options.fixed ?? []).map((placement) => [
      placement.operationId,
      placement,
    ]),
  );
  const issues: Issue[] = [];
  for (const placement of placements.values()) capacity.reserve(placement);

  const queue = new ReadyQueue((a, b) => orderRank(index, options, a, b));
  const pending = new Map<string, number>();
  for (const operation of data.operations) {
    pending.set(operation.id, operation.predecessors.length);
    if (!operation.predecessors.length) queue.add(operation);
  }

  let operation: Operation | undefined;
  while ((operation = queue.take())) {
    pending.delete(operation.id);
    if (!placements.has(operation.id)) {
      const order = index.orders.get(operation.orderId)!;
      const predecessors = operation.predecessors.map((id) =>
        placements.get(id),
      );
      if (predecessors.some((placement) => !placement)) {
        issues.push({ operationId: operation.id, code: 'dependency' });
      } else {
        const earliest = Math.max(
          order.release,
          operation.materialReady,
          options.earliest ?? 0,
          ...predecessors.map((p) => p!.end),
        );
        const placement = selectPlacement(operation, earliest, {
          data,
          index,
          options,
          capacity,
        });
        if (placement) {
          placements.set(operation.id, placement);
          capacity.reserve(placement);
        } else {
          issues.push({ operationId: operation.id, code: 'no-capacity' });
        }
      }
    }

    for (const successor of index.successors.get(operation.id) ?? []) {
      const left = pending.get(successor)! - 1;
      pending.set(successor, left);
      if (!left) queue.add(index.operations.get(successor)!);
    }
  }
  for (const operationId of pending.keys())
    issues.push({ operationId, code: 'cycle' });
  return { placements: [...placements.values()], issues, outages };
}
