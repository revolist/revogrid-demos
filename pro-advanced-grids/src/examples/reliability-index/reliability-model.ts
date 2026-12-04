import { personPortrait } from '../../../../composables/demo-portraits';

export type Slo = {
  id: string;
  name: string;
  service: string;
  team: string;
  objective: number;
  window: number;
  budget: number;
  days: number;
  alert: 'Quiet' | 'Paging' | 'Ticket' | 'Muted';
  kind: string;
  owner: string;
  trend: number[];
};
export type ViewRow = Slo & {
  measured: number;
  ownerAvatar: string;
  status: 'Exhausted' | 'At Risk' | 'Healthy';
};
// Fictional service-health snapshots: objective, window, remaining budget and estimated days.
const source: [
  string,
  string,
  string,
  number,
  number,
  number,
  number,
  Slo['alert'],
][] = [
  [
    'Order journal durability',
    'order-journal',
    'Platform',
    99.95,
    28,
    -67.2,
    0,
    'Paging',
  ],
  [
    'Mobile alert delivery',
    'message-router',
    'Messaging',
    99.9,
    30,
    -42.8,
    0,
    'Quiet',
  ],
  [
    'Catalog search freshness',
    'catalog-indexer',
    'Search',
    99.5,
    7,
    -24.6,
    0,
    'Ticket',
  ],
  [
    'Settlement batch timeliness',
    'settlement-runner',
    'Payments',
    99.9,
    28,
    -12.7,
    0,
    'Quiet',
  ],
  ['Risk scoring latency', 'risk-engine', 'Risk', 99.95, 30, -3.8, 0, 'Quiet'],
  [
    'Transaction journal freshness',
    'order-journal',
    'Platform',
    99.9,
    7,
    5.6,
    3,
    'Paging',
  ],
  [
    'Settlement API availability',
    'settlement-runner',
    'Payments',
    99.95,
    30,
    13.8,
    6,
    'Quiet',
  ],
  [
    'Checkout API latency',
    'checkout-gateway',
    'Payments',
    99.5,
    7,
    21.4,
    9,
    'Ticket',
  ],
  [
    'Event delivery success',
    'event-relay',
    'Platform',
    99.95,
    30,
    38.2,
    18,
    'Quiet',
  ],
  [
    'Settlement reconciliation',
    'settlement-reporter',
    'Platform',
    99.5,
    28,
    44.1,
    21,
    'Quiet',
  ],
  [
    'Catalog query latency',
    'catalog-indexer',
    'Search',
    99.9,
    30,
    48.6,
    8,
    'Quiet',
  ],
  [
    'Checkout gateway availability',
    'checkout-gateway',
    'Payments',
    99.99,
    28,
    57.9,
    32,
    'Quiet',
  ],
  [
    'Event relay latency',
    'event-relay',
    'Platform',
    99.5,
    28,
    63.4,
    26,
    'Muted',
  ],
  [
    'Mobile push latency',
    'message-router',
    'Messaging',
    99.5,
    30,
    69.8,
    41,
    'Quiet',
  ],
  [
    'Settlement report freshness',
    'settlement-reporter',
    'Platform',
    99.9,
    7,
    75.3,
    38,
    'Muted',
  ],
  [
    'Receipt email delivery',
    'message-router',
    'Messaging',
    99.95,
    30,
    80.2,
    87,
    'Quiet',
  ],
  [
    'Returns API availability',
    'checkout-gateway',
    'Payments',
    99.95,
    7,
    85.6,
    123,
    'Quiet',
  ],
  [
    'Risk model availability',
    'risk-engine',
    'Risk',
    99.99,
    30,
    94.1,
    192,
    'Quiet',
  ],
];
export const initialSlos: Slo[] = source.map(
  ([name, service, team, objective, window, budget, days, alert], id) => ({
    id: `slo-${id}`,
    name,
    service,
    team,
    objective,
    window,
    budget,
    days,
    alert,
    kind: name.toLowerCase().includes('latency') ? 'Latency' : 'Availability',
    owner: ['Rina Patel', 'Milo Chen', 'Sofia Reyes', 'Avery Brooks'][id % 4],
    // A stepped workload profile and occasional incident provide varied fictional histories.
    trend: Array.from({ length: 30 }, (_, day) => {
      const openingBudget = 62 + (id % 5) * 5;
      const baseline = openingBudget + ((budget - openingBudget) * day) / 29;
      const variation = day === 29 ? 0 : (((day * 11 + id * 7) % 9) - 4) * 0.45;
      const incident = day === 9 + ((id * 3) % 17) ? 9 + (id % 4) * 3 : 0;
      return baseline + variation - incident;
    }),
  }),
);
export const signed = (value: number) =>
  `${value > 0 ? '+' : ''}${value.toFixed(1)}%`;
export const level = (budget: number): ViewRow['status'] =>
  budget < 0 ? 'Exhausted' : budget < 25 ? 'At Risk' : 'Healthy';

export type ReliabilitySort = 'triage' | 'budget' | 'name' | 'days' | 'alert';
export interface ReliabilityViewOptions {
  data: Slo[];
  scope: string;
  windowValue: string;
  tab: 'All' | ViewRow['status'];
  team: string;
  query: string;
  sort: ReliabilitySort;
  ascending: boolean;
}
export function measureReliability(
  row: Slo,
  scope: string,
  windowValue: string,
) {
  if (scope === 'Own objective' && windowValue === 'Own') return row.budget;
  const objective =
    scope === 'Own objective' ? row.objective : Number(scope.replace('%', ''));
  const targetAllowance = Math.max(0.0001, 100 - objective),
    originalAllowance = Math.max(0.0001, 100 - row.objective);
  const targetWindow =
    windowValue === 'Own' ? row.window : Number(windowValue.slice(0, -1));
  const spent =
    (((100 - row.budget) * originalAllowance) / targetAllowance) *
    (targetWindow / row.window);
  return Math.max(-500, Math.min(100, 100 - spent));
}
export function projectReliability(options: ReliabilityViewOptions) {
  const all = options.data.map((row) => {
    const measured = measureReliability(
      row,
      options.scope,
      options.windowValue,
    );
    return {
      ...row,
      measured,
      status: level(measured),
      ownerAvatar: personPortrait(row.owner),
    };
  });
  const visible = all
    .filter(
      (row) =>
        (options.tab === 'All' || row.status === options.tab) &&
        (options.team === 'All teams' || row.team === options.team) &&
        (!options.query ||
          [row.name, row.service, row.team, row.owner].some((value) =>
            value.toLowerCase().includes(options.query),
          )),
    )
    .sort((a, b) => {
      if (options.sort === 'triage')
        return (
          Number(b.alert === 'Paging') - Number(a.alert === 'Paging') ||
          a.measured - b.measured ||
          a.days - b.days ||
          a.name.localeCompare(b.name)
        );
      const result =
        options.sort === 'name'
          ? a.name.localeCompare(b.name)
          : options.sort === 'alert'
            ? a.alert.localeCompare(b.alert)
            : options.sort === 'days'
              ? a.days - b.days
              : a.measured - b.measured;
      return (
        (options.ascending ? 1 : -1) * result || a.name.localeCompare(b.name)
      );
    });
  return { all, visible };
}

export interface SloDraft {
  name: string;
  service: string;
  objective: number;
  window: number;
  owner: string;
  team: string;
}
export function createSloDraft(row?: Slo): SloDraft {
  return {
    name: row?.name ?? '',
    service: row?.service ?? '',
    objective: row?.objective ?? 99.9,
    window: row?.window ?? 28,
    owner: row?.owner ?? '',
    team: row?.team ?? 'Platform',
  };
}
