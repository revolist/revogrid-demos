import {
  slotsPerDay,
  type Downtime,
  type Employee,
  type Index,
  type Placement,
  type ProductionData,
  type Shift,
  type Window,
} from './types.ts';

export function shiftBounds(
  shift: Shift,
  start: number,
  allowOvertime: boolean,
) {
  const day = Math.floor(start / slotsPerDay);
  if (!shift.weekdays.includes(day % 7)) return;
  const offset = day * slotsPerDay;
  return {
    start: offset + shift.start,
    regularEnd: offset + shift.end,
    end: offset + (allowOvertime ? shift.overtimeEnd : shift.end),
  };
}

export function shiftContains(
  shift: Shift,
  placement: Window,
  allowOvertime: boolean,
) {
  const bounds = shiftBounds(shift, placement.start, allowOvertime);
  return (
    !!bounds && placement.start >= bounds.start && placement.end <= bounds.end
  );
}

export function overtimeCost(shift: Shift, placement: Window) {
  const day = Math.floor(placement.start / slotsPerDay);
  return (
    (Math.max(
      0,
      placement.end - Math.max(placement.start, day * slotsPerDay + shift.end),
    ) *
      shift.overtimeRate) /
    2
  );
}

export class Capacity {
  private machineSlots: Map<string, Uint8Array>;
  private employeeSlots: Map<string, Uint8Array>;
  private machineLoad = new Map<string, number>();

  private data: ProductionData;
  private index: Index;

  constructor(
    data: ProductionData,
    index: Index,
    outages: readonly Downtime[],
  ) {
    this.data = data;
    this.index = index;
    this.machineSlots = new Map(
      data.machines.map(({ id }) => [id, new Uint8Array(data.horizon)]),
    );
    this.employeeSlots = new Map(
      data.employees.map(({ id }) => [id, new Uint8Array(data.horizon)]),
    );
    for (const outage of [...data.maintenance, ...outages]) {
      this.machineSlots
        .get(outage.machineId)
        ?.fill(1, outage.start, outage.end);
    }
  }

  reserve(placement: Placement) {
    const { machineId, employeeId, start, end } = placement;
    this.machineSlots.get(machineId)!.fill(1, start, end);
    this.employeeSlots.get(employeeId)!.fill(1, start, end);
    this.machineLoad.set(machineId, this.load(machineId) + end - start);
  }

  load(id: string) {
    return this.machineLoad.get(id) ?? 0;
  }

  private firstBlocked(
    machineId: string,
    employeeId: string,
    start: number,
    end: number,
  ) {
    const machine = this.machineSlots.get(machineId)!;
    const employee = this.employeeSlots.get(employeeId)!;
    for (let slot = start; slot < end; slot++) {
      if (machine[slot] || employee[slot]) return slot;
    }
    return -1;
  }

  firstSlot(request: {
    machineId: string;
    employee: Employee;
    earliest: number;
    duration: number;
    overtime: boolean;
    exact?: boolean;
  }) {
    const { machineId, employee, earliest, duration, overtime, exact } =
      request;
    const shift = this.index.shifts.get(employee.shift)!;
    const maxLength = (overtime ? shift.overtimeEnd : shift.end) - shift.start;
    if (duration > maxLength) return;
    let cursor = earliest;
    while (cursor + duration <= this.data.horizon) {
      const day = Math.floor(cursor / slotsPerDay);
      const bounds = shiftBounds(shift, cursor, overtime);
      if (bounds) {
        cursor = Math.max(bounds.start, cursor);
        const limit = Math.min(bounds.end, this.data.horizon);
        while (cursor + duration <= limit) {
          if (exact && cursor !== earliest) return;
          const blocked = this.firstBlocked(
            machineId,
            employee.id,
            cursor,
            cursor + duration,
          );
          if (blocked < 0) return { start: cursor, end: cursor + duration };
          cursor = blocked + 1;
        }
      }
      if (exact) return;
      cursor = (day + 1) * slotsPerDay;
    }
  }
}
