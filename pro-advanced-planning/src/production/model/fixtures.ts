import {
  slotsPerDay,
  type Downtime,
  type Employee,
  type Machine,
  type Operation,
  type Order,
  type ProductionData,
} from './types.ts';

const departments = [
  {
    name: 'Machining',
    prefix: 'CNC',
    capabilities: [
      ['cut', 'turn'],
      ['cut', 'mill'],
      ['mill', 'cut'],
      ['turn', 'mill'],
    ],
  },
  {
    name: 'Fabrication',
    prefix: 'FAB',
    capabilities: [
      ['weld', 'deburr'],
      ['weld'],
      ['coat', 'deburr'],
      ['coat', 'weld'],
    ],
  },
  {
    name: 'Assembly & QA',
    prefix: 'QA',
    capabilities: [
      ['assemble'],
      ['assemble', 'test'],
      ['test', 'pack'],
      ['pack', 'test'],
    ],
  },
];
const machines: Machine[] = departments.flatMap(
  ({ name, prefix, capabilities }) =>
    capabilities.map((skills, i) => ({
      id: `${prefix}-0${i + 1}`,
      name: `${prefix} Machine 0${i + 1}`,
      department: name,
      capabilities: skills,
    })),
);

const roster = [
  'Maya Chen',
  'Jon Bell',
  'Priya Shah',
  'Noah Grant',
  'Ines Costa',
  'Drew Hayes',
  'Leah Morgan',
  'Juan Rios',
  'Ari Foster',
  'Kai Owen',
  'Ana Kim',
  'Ravi Singh',
  'Ivy Wood',
  'Elias Cruz',
  'Nora Ali',
  'Jo Silva',
  'Sam Ellis',
  'Rosa Reed',
  'Ben Cole',
  'Mina Park',
];
const employees: Employee[] = roster.map((name, i) => ({
  id: `E-${i + 1}`,
  name,
  shift: i < 10 ? 'early' : 'late',
  qualifications: departments[i % 3].capabilities
    .flat()
    .filter((skill, i, all) => all.indexOf(skill) === i),
}));

const routes = [
  {
    product: 'Servo flange',
    stages: ['cut', 'mill', 'deburr', 'assemble', 'test'],
    material: '6061-T6 billet',
  },
  {
    product: 'Pump housing',
    stages: ['cut', 'mill', 'weld', 'coat', 'test'],
    material: 'A356 casting',
  },
  {
    product: 'Bearing carrier',
    stages: ['cut', 'turn', 'deburr', 'assemble', 'pack'],
    material: '4140 bar stock',
  },
  {
    product: 'Actuator frame',
    stages: ['cut', 'mill', 'weld', 'assemble', 'test'],
    material: 'A36 steel blanks',
  },
  {
    product: 'Spindle bracket',
    stages: ['cut', 'mill', 'coat', 'assemble', 'pack'],
    material: '304 stainless blanks',
  },
];
const customers = [
  'Vantage Robotics',
  'Orion Pump Systems',
  'Meridian Motion',
  'Northstar Packaging',
  'Aster Marine',
  'Kestrel Drives',
  'Summit Automation',
  'Sable Transit',
];
const workdays = [0, 1, 2, 3, 4];

function makeOrders(operationCount: number) {
  const orders: Order[] = [];
  const operations: Operation[] = [];
  for (let i = 0; i < Math.ceil(operationCount / 5); i++) {
    const route = routes[i % routes.length];
    const day = Math.floor(i / 10);
    const workday = Math.floor(day / 5) * 7 + (day % 5);
    const dayStart = workday * slotsPerDay;
    const id = `WO-${2401 + i}`;
    const quantity = 18 + ((i * 19) % 97);
    const order: Order = {
      id,
      customer: customers[i % customers.length],
      product: route.product,
      quantity,
      value: quantity * (205 + (i % 7) * 38),
      priority: i % 7 === 0 ? 1 : i % 4 === 0 ? 3 : 2,
      release: dayStart + 12,
      due: dayStart + (i % 7 === 0 ? 2 : 3 + (i % 3)) * slotsPerDay + 36,
    };
    orders.push(order);
    let predecessor: string | undefined;
    for (const [step, capability] of route.stages.entries()) {
      if (operations.length >= operationCount) break;
      const operationId = `${id}-${step + 1}`;
      const capable = machines.filter((machine) =>
        machine.capabilities.includes(capability),
      );
      const preferred = capable[(i + step * 2) % capable.length];
      operations.push({
        id: operationId,
        name: [
          'Stock prep',
          'Precision machining',
          'Surface processing',
          'Finishing',
          'Final inspection',
        ][step],
        orderId: id,
        capability,
        duration: 2 + ((i * 5 + step * 3) % 7),
        material: route.material,
        materialReady: order.release + (i % 9 === 2 ? 48 + (i % 3) * 4 : 0),
        predecessors: predecessor ? [predecessor] : [],
        preferredMachineId: preferred.id,
      });
      predecessor = operationId;
    }
  }
  return { orders, operations };
}

export function makeProductionData(operationCount = 250): ProductionData {
  const { orders, operations } = makeOrders(operationCount);
  const horizon =
    Math.ceil(orders.length / 50) * 7 * slotsPerDay + 14 * slotsPerDay;
  return {
    epoch: Date.UTC(2026, 11, 14),
    horizon,
    reportingEnd: horizon - 7 * slotsPerDay,
    allowOvertime: true,
    machines,
    employees,
    shifts: [
      {
        id: 'early',
        weekdays: workdays,
        start: 12,
        end: 28,
        overtimeEnd: 32,
        overtimeRate: 42,
      },
      {
        id: 'late',
        weekdays: workdays,
        start: 28,
        end: 44,
        overtimeEnd: 48,
        overtimeRate: 55,
      },
    ],
    maintenance: [
      {
        machineId: 'CNC-02',
        start: 60,
        end: 68,
        reason: 'Spindle calibration',
      },
      {
        machineId: 'FAB-03',
        start: 117,
        end: 124,
        reason: 'Coating booth service',
      },
      {
        machineId: 'QA-02',
        start: 174,
        end: 180,
        reason: 'Fixture inspection',
      },
    ],
    orders,
    operations,
  };
}

export const demoBreakdown: Downtime = {
  machineId: 'CNC-03',
  start: 60,
  end: 156,
  reason: 'Spindle failure',
};
