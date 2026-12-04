import {
  partsAmount,
  primaryBasis,
  type BudgetParts,
  type BudgetPlan,
} from './budget-components';
import { budgetActivityFixtures } from './data/budget-activity-fixtures';
import { referenceSchedule } from './budget-reference-schedule';
import { monthNames } from './budget-schedule';

export const workstreams = [
  'Site planning',
  'Design',
  'Build',
  'Utilities',
  'Fit-out',
  'Launch',
];
// A fictional community studio buildout, grouped by delivery workstream.
const fixtures: ReadonlyArray<readonly [string, string]> = [
  ['Site planning', 'Community listening sessions'],
  ['Site planning', 'Building condition survey'],
  ['Site planning', 'Equipment inventory'],
  ['Design', 'Studio layout studies'],
  ['Design', 'Construction drawings'],
  ['Design', 'Accessibility consultation'],
  ['Build', 'Main studio construction'],
  ['Build', 'Workshop room fit-out'],
  ['Build', 'Equipment rental'],
  ['Build', 'Tool storage rental'],
  ['Build', 'Access inspection'],
  ['Utilities', 'Electrical installation'],
  ['Utilities', 'Lighting installation'],
  ['Utilities', 'Access control installation'],
  ['Fit-out', 'Acoustic treatment'],
  ['Fit-out', 'Salvage and preparation'],
  ['Fit-out', 'Furniture restoration'],
  ['Fit-out', 'Equipment installation'],
  ['Launch', 'Safety inspection'],
  ['Launch', 'Sound testing'],
  ['Launch', 'Volunteer training'],
  ['Launch', 'Opening support'],
];
export const decisions = ['Open', 'Cover', 'Adjust', 'Hold'];
export const units = ['Hours', 'Licenses', 'Fixed fee'];
export interface ActivityEntry {
  id: string;
  day: string;
  title: string;
  detail: string;
  amount: number;
}
export interface LineChange {
  id: string;
  day: string;
  by: string;
  note: string;
  kind: string;
  detail?: string;
}
export interface Line {
  id: string;
  activity: ActivityEntry[];
  changes: LineChange[];
  plan: BudgetPlan;
  billedParts: BudgetParts;
  leftParts: BudgetParts;
  lineStatus: string;
  label: string;
  stream: string;
  vendor: string;
  unit: string;
  units: number;
  rate: number;
  baseFee: number;
  actual: number;
  remaining: number;
  start: number;
  plannedEnd: number;
  decision: string;
}
export const plannedPeriods: readonly string[] = monthNames;
export const vendors = [
  ...new Set(Object.values(referenceSchedule).map((item) => item.vendor)),
];

export function createBudgetLines(): Line[] {
  return fixtures.map(([stream, label]) => ({
    id: budgetActivityFixtures[label as keyof typeof budgetActivityFixtures].id,
    activity: [
      ...budgetActivityFixtures[label as keyof typeof budgetActivityFixtures]
        .entries,
    ],
    changes: [
      ...budgetActivityFixtures[label as keyof typeof budgetActivityFixtures]
        .changes,
    ],
    plan: {
      ...budgetActivityFixtures[label as keyof typeof budgetActivityFixtures]
        .plan,
    },
    billedParts: {
      ...budgetActivityFixtures[label as keyof typeof budgetActivityFixtures]
        .actual,
    },
    leftParts: {
      ...budgetActivityFixtures[label as keyof typeof budgetActivityFixtures]
        .left,
    },
    lineStatus:
      budgetActivityFixtures[label as keyof typeof budgetActivityFixtures]
        .status,
    label,
    stream,
    ...primaryBasis(
      budgetActivityFixtures[label as keyof typeof budgetActivityFixtures].plan,
    ),
    actual: partsAmount(
      budgetActivityFixtures[label as keyof typeof budgetActivityFixtures]
        .actual,
      budgetActivityFixtures[label as keyof typeof budgetActivityFixtures].plan,
    ),
    remaining: partsAmount(
      budgetActivityFixtures[label as keyof typeof budgetActivityFixtures].left,
      budgetActivityFixtures[label as keyof typeof budgetActivityFixtures].plan,
    ),
    start: referenceSchedule[label].start,
    plannedEnd: referenceSchedule[label].plannedEnd,
    vendor: referenceSchedule[label].vendor,
    decision: 'Open',
  }));
}
