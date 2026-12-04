import { compareCohorts } from './cohort-sort';

export type Outcome = 'verified' | 'booked' | 'arrived' | 'started' | 'hold';
export interface Signal {
  id: string;
  label: string;
  note: string;
  area: string;
  answers: number;
  verified: number;
  booked: number;
  arrived: number;
  started: number;
  hold: number;
}
export const signals: Signal[] = [
  {
    id: 'Q1',
    label: 'Referral priority recorded',
    note: 'Referral urgency confirmed by the clinic',
    area: 'Clinical Fit',
    answers: 812,
    verified: 720,
    booked: 520,
    arrived: 450,
    started: 385,
    hold: 61,
  },
  {
    id: 'Q2',
    label: 'Rehabilitation goals documented',
    note: 'Care goals shared before triage',
    area: 'Clinical Fit',
    answers: 638,
    verified: 525,
    booked: 385,
    arrived: 315,
    started: 264,
    hold: 82,
  },
  {
    id: 'Q3',
    label: 'Primary care referral received',
    note: 'Referral information available for review',
    area: 'Coverage Fit',
    answers: 745,
    verified: 604,
    booked: 442,
    arrived: 359,
    started: 310,
    hold: 66,
  },
  {
    id: 'Q4',
    label: 'Benefits estimate reviewed',
    note: 'Coverage and expected costs discussed',
    area: 'Coverage Fit',
    answers: 590,
    verified: 452,
    booked: 317,
    arrived: 249,
    started: 205,
    hold: 92,
  },
  {
    id: 'Q5',
    label: 'Evening appointment requested',
    note: 'Availability after the working day',
    area: 'Visit Fit',
    answers: 702,
    verified: 548,
    booked: 420,
    arrived: 357,
    started: 296,
    hold: 58,
  },
  {
    id: 'Q6',
    label: 'Accessible transport arranged',
    note: 'A suitable journey to the clinic is available',
    area: 'Visit Fit',
    answers: 561,
    verified: 423,
    booked: 290,
    arrived: 232,
    started: 196,
    hold: 78,
  },
  {
    id: 'Q7',
    label: 'Remote consultation considered',
    note: 'Patient preference for an initial video visit',
    area: 'Visit Fit',
    answers: 487,
    verified: 390,
    booked: 312,
    arrived: 261,
    started: 231,
    hold: 37,
  },
  {
    id: 'Q8',
    label: 'Communication preferences recorded',
    note: 'Preferred contact and language documented',
    area: 'Visit Fit',
    answers: 679,
    verified: 529,
    booked: 391,
    arrived: 322,
    started: 278,
    hold: 51,
  },
];
export const cardiology: Signal[] = [
  {
    id: 'Q1',
    label: 'Screening results received',
    note: 'Recent screening results added to the referral',
    area: 'Clinical Fit',
    answers: 674,
    verified: 581,
    booked: 431,
    arrived: 363,
    started: 314,
    hold: 42,
  },
  {
    id: 'Q2',
    label: 'Medication list reconciled',
    note: 'Current medicines available to the care team',
    area: 'Clinical Fit',
    answers: 594,
    verified: 480,
    booked: 351,
    arrived: 291,
    started: 248,
    hold: 65,
  },
  {
    id: 'Q3',
    label: 'Coverage confirmation requested',
    note: 'Eligibility check started before scheduling',
    area: 'Coverage Fit',
    answers: 713,
    verified: 555,
    booked: 401,
    arrived: 320,
    started: 274,
    hold: 84,
  },
  {
    id: 'Q4',
    label: 'Financial assistance discussed',
    note: 'Support options reviewed with the patient',
    area: 'Coverage Fit',
    answers: 478,
    verified: 350,
    booked: 245,
    arrived: 187,
    started: 154,
    hold: 76,
  },
  {
    id: 'Q5',
    label: 'Preferred clinic selected',
    note: 'Location preference recorded',
    area: 'Visit Fit',
    answers: 629,
    verified: 502,
    booked: 381,
    arrived: 326,
    started: 281,
    hold: 53,
  },
  {
    id: 'Q6',
    label: 'Telephone follow-up accepted',
    note: 'A phone appointment is suitable',
    area: 'Visit Fit',
    answers: 532,
    verified: 411,
    booked: 319,
    arrived: 265,
    started: 222,
    hold: 47,
  },
  {
    id: 'Q7',
    label: 'Caregiver contact identified',
    note: 'Support person included in coordination',
    area: 'Visit Fit',
    answers: 456,
    verified: 330,
    booked: 222,
    arrived: 177,
    started: 145,
    hold: 72,
  },
];
export const outcomeDescriptions: Record<Outcome, string> = {
  verified: 'Coverage cleared',
  booked: 'First slot held',
  arrived: 'Visit completed',
  started: 'Care plan opened',
  hold: 'Manual review',
};
export const outcomes: Outcome[] = [
  'verified',
  'booked',
  'arrived',
  'started',
  'hold',
];
export const notes: Record<string, string> = {
  'Clinical Fit': 'Need, referral, and record readiness',
  'Coverage Fit': 'Plan match and prior authorization',
  'Visit Fit': 'Slot, travel, caregiver, and language fit',
  'Strong booking': '55%+ booked',
  'Moderate booking': '35 to 54% booked',
  'High hold risk': '14%+ held',
  'Watch list': '10 to 13% held',
  'Low hold risk': 'Under 10% held',
};
export const rate = (value: number, count: number) =>
  count ? Math.round((value / count) * 100) : 0;
export const stageNames = [
  'Verification',
  'Booking',
  'Arrival',
  'Care start',
] as const;
export function stageDrops(
  row: Pick<Signal, 'answers' | 'verified' | 'booked' | 'arrived' | 'started'>,
) {
  return [
    row.answers - row.verified,
    row.verified - row.booked,
    row.booked - row.arrived,
    row.arrived - row.started,
  ];
}
export function matchesStage(row: Signal, stage: string) {
  if (stage === 'All stages') return true;
  const drops = stageDrops(row);
  const selected =
    drops[stageNames.indexOf(stage as (typeof stageNames)[number])];
  return selected > 0 && selected === Math.max(...drops);
}
export function risk(row: Signal) {
  const value = rate(row.hold, row.answers);
  return value >= 14
    ? 'High hold risk'
    : value >= 10
      ? 'Watch list'
      : 'Low hold risk';
}
export function aggregate(rows: Signal[]) {
  return Object.fromEntries(
    ['answers', ...outcomes].map((key) => [
      key,
      rows.reduce(
        (sum, row) => sum + row[key as keyof Pick<Signal, 'answers' | Outcome>],
        0,
      ),
    ]),
  );
}

export type CohortGrouping = 'Intake area' | 'Booking strength' | 'Hold risk';

export function cohortGroup(row: Signal, mode: CohortGrouping) {
  return mode === 'Intake area'
    ? row.area
    : mode === 'Booking strength'
      ? rate(row.booked, row.answers) >= 55
        ? 'Strong booking'
        : 'Moderate booking'
      : risk(row);
}
export function cohortGroupNames(mode: CohortGrouping) {
  return mode === 'Intake area'
    ? ['Clinical Fit', 'Coverage Fit', 'Visit Fit']
    : mode === 'Booking strength'
      ? ['Strong booking', 'Moderate booking']
      : ['High hold risk', 'Watch list', 'Low hold risk'];
}

export interface CohortViewOptions {
  signals: Signal[];
  mode: CohortGrouping;
  riskFilter: string;
  stageFilter: string;
  query: string;
  expanded: ReadonlySet<string>;
  sort: {
    key: import('./cohort-sort').CohortSortKey;
    direction: 1 | -1;
  } | null;
}

/** Filter, group and order the rows shown by every framework. */
export function projectCohorts(options: CohortViewOptions) {
  const { signals, mode, riskFilter, stageFilter, query, expanded, sort } =
    options;
  const filtered = signals.filter(
    (row) =>
      (riskFilter === 'All hold risk' || risk(row) === riskFilter) &&
      matchesStage(row, stageFilter) &&
      [row.label, row.note, row.area, row.id].some((value) =>
        value.toLowerCase().includes(query),
      ),
  );
  const names = cohortGroupNames(mode);
  const groups = names
    .map((name) => {
      const items = filtered.filter((row) => cohortGroup(row, mode) === name);
      return {
        name,
        items,
        stats: {
          ...aggregate(items),
          label: name,
        } as import('./cohort-sort').CohortSortable,
      };
    })
    .filter((group) => group.items.length);
  if (sort) {
    groups.sort((a, b) =>
      compareCohorts(a.stats, b.stats, sort.key, sort.direction),
    );
    groups.forEach(({ items }) =>
      items.sort((a, b) => compareCohorts(a, b, sort.key, sort.direction)),
    );
  }
  const rows: import('@revolist/revogrid').DataType[] = [];
  for (const { name, items } of groups) {
    rows.push({
      ...aggregate(items),
      label: name,
      note: notes[name],
      count: items.length,
      group: true,
      open: expanded.has(name),
    });
    if (expanded.has(name)) rows.push(...items);
  }
  return {
    filtered,
    rows,
    stats: aggregate(filtered),
    groups,
    allExpanded:
      groups.length > 0 && groups.every((group) => expanded.has(group.name)),
  };
}

/** Headline totals and the largest loss between successive care stages. */
export function summarizeCohorts(stats: Record<string, number>) {
  const answers = stats.answers;
  const stages = [
    ['Verification', answers, stats.verified],
    ['Booking', stats.verified, stats.booked],
    ['Arrival', stats.booked, stats.arrived],
    ['Care start', stats.arrived, stats.started],
  ] as const;
  const biggest = stages.reduce((a, b) => (b[1] - b[2] > a[1] - a[2] ? b : a));
  return {
    answers,
    started: stats.started,
    hold: stats.hold,
    drop:
      biggest[1] > biggest[2]
        ? { stage: biggest[0], count: biggest[1] - biggest[2] }
        : null,
  };
}
