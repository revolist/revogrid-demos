/** Slot boundaries count half-hours from the plant's Monday 00:00 UTC epoch. */
export const slotsPerDay = 48;
export const slotMs = 30 * 60_000;

export interface Window {
  start: number;
  end: number;
}

export interface Machine {
  id: string;
  name: string;
  department: string;
  capabilities: readonly string[];
}

export interface Employee {
  id: string;
  name: string;
  qualifications: readonly string[];
  shift: string;
}

export interface Shift {
  id: string;
  weekdays: readonly number[];
  start: number;
  end: number;
  overtimeEnd: number;
  overtimeRate: number;
}

export interface Downtime extends Window {
  machineId: string;
  reason: string;
}

export interface Order {
  id: string;
  customer: string;
  product: string;
  quantity: number;
  value: number;
  priority: 1 | 2 | 3;
  release: number;
  due: number;
}

export interface Operation {
  id: string;
  orderId: string;
  name: string;
  capability: string;
  duration: number;
  material: string;
  materialReady: number;
  predecessors: readonly string[];
  preferredMachineId?: string;
}

export interface ProductionData {
  epoch: number;
  horizon: number;
  /** Fixed reporting window for comparing utilization across proposals. */
  reportingEnd: number;
  allowOvertime: boolean;
  machines: readonly Machine[];
  employees: readonly Employee[];
  shifts: readonly Shift[];
  maintenance: readonly Downtime[];
  orders: readonly Order[];
  operations: readonly Operation[];
}

export interface Placement extends Window {
  operationId: string;
  machineId: string;
  employeeId: string;
}

export type IssueCode =
  | 'no-capacity'
  | 'dependency'
  | 'cycle'
  | 'machine'
  | 'operator'
  | 'material'
  | 'shift'
  | 'downtime'
  | 'overlap'
  | 'invalid';

export interface Issue {
  operationId: string;
  code: IssueCode;
}

export interface Plan {
  placements: readonly Placement[];
  issues: readonly Issue[];
  outages: readonly Downtime[];
}

export const strategies = ['delivery', 'overtime', 'balance'] as const;
export type Strategy = (typeof strategies)[number];

export interface Index {
  machines: Map<string, Machine>;
  employees: Map<string, Employee>;
  shifts: Map<string, Shift>;
  orders: Map<string, Order>;
  operations: Map<string, Operation>;
  successors: Map<string, string[]>;
}

export function indexData(data: ProductionData): Index {
  const successors = new Map<string, string[]>();
  for (const operation of data.operations) {
    for (const id of operation.predecessors) {
      const next = successors.get(id) ?? [];
      next.push(operation.id);
      successors.set(id, next);
    }
  }
  return {
    machines: byId(data.machines),
    employees: byId(data.employees),
    shifts: byId(data.shifts),
    orders: byId(data.orders),
    operations: byId(data.operations),
    successors,
  };
}

function byId<T extends { id: string }>(items: readonly T[]) {
  return new Map(items.map((item) => [item.id, item]));
}

export function overlaps(a: Window, b: Window) {
  return a.start < b.end && b.start < a.end;
}

export function placementsById(plan: Plan) {
  return new Map(
    plan.placements.map((placement) => [placement.operationId, placement]),
  );
}

export function downstream(index: Index, seeds: readonly string[]) {
  const ids = new Set(seeds);
  for (const id of ids) {
    for (const next of index.successors.get(id) ?? []) {
      ids.add(next);
    }
  }
  return ids;
}
