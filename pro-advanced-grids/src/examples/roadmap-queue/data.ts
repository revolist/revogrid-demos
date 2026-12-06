export const exhibitionOpening = '15 Jul 2026';
export type Stage = 'Proposed' | 'Scheduled' | 'In preparation' | 'Ready';
export type Signal =
  | 'Pending'
  | 'Needs review'
  | 'On schedule'
  | 'Delayed'
  | 'Ready';
export const signalOptions = (
  ['Delayed', 'Needs review', 'On schedule', 'Pending', 'Ready'] as Signal[]
).map((value) => ({ value, label: value }));
export const signalDropdownConfig = {
  multiSelect: true,
  selectedDisplay: 'count' as const,
  search: false,
  ariaLabel: 'Readiness',
  popupClassName: 'roadmap-readiness-menu',
};
export const signalTone: Record<Signal, string> = {
  Delayed: 'danger',
  'Needs review': 'warning',
  'On schedule': 'success',
  Pending: 'neutral',
  Ready: 'success',
};
export const displayOptions = [
  { value: 'compact', label: 'Compact density' },
  { value: 'context', label: 'Context line' },
  { value: 'owners', label: 'Coordinator' },
  { value: 'label', label: 'Collection area' },
  { value: 'due', label: 'Target date' },
  { value: 'progress', label: 'Readiness' },
  { value: 'signal', label: 'Status' },
];
export const displayDropdownConfig = {
  multiSelect: true,
  selectedDisplay: 'count' as const,
  search: false,
  ariaLabel: 'Display options',
};
export const initialDisplay = displayOptions
  .filter((option) => option.value !== 'context')
  .map((option) => option.value);
export type Task = {
  id: string;
  title: string;
  owners: string[];
  label: string;
  due: string;
  progress: number | null;
  signal: Signal;
  stage: Stage;
};
export const stages: Stage[] = [
  'Proposed',
  'Scheduled',
  'In preparation',
  'Ready',
];
export const descriptions: Record<Stage, string> = {
  Proposed: 'Objects and stories awaiting approval',
  Scheduled: 'Approved work awaiting its start',
  'In preparation': 'Conservation and installation underway',
  Ready: 'Completed work ready for opening',
};
const rows: Array<
  [string, string, string, string, string, number | null, Signal, Stage]
> = [
  [
    '401',
    'Confirm loan of the celestial globe',
    'Maya Bennett,Leonie Park',
    'Loans',
    '04 Mar',
    18,
    'Pending',
    'Proposed',
  ],
  [
    '408',
    'Assess light exposure for silk fragments',
    'Tomas Ibarra',
    'Conservation',
    '12 Mar',
    34,
    'Needs review',
    'Proposed',
  ],
  [
    '415',
    'Research provenance of the tidal atlas',
    'Leonie Park',
    'Research',
    '19 Mar',
    12,
    'Pending',
    'Proposed',
  ],
  [
    '422',
    'Translate oral histories from the harbor archive',
    'Nadia Benali,Maya Bennett',
    'Interpretation',
    '25 Mar',
    42,
    'On schedule',
    'Proposed',
  ],
  [
    '429',
    'Review insurance terms for the glass astrolabe',
    'Elias Reed,Nadia Benali',
    'Loans',
    '02 Apr',
    9,
    'Delayed',
    'Proposed',
  ],
  [
    '436',
    'Plan tactile replicas for the navigation gallery',
    '',
    'Access',
    '08 Apr',
    null,
    'Pending',
    'Proposed',
  ],
  [
    '443',
    'Measure cases for the cartography room',
    'Mika Solis',
    'Installation',
    '15 Apr',
    46,
    'On schedule',
    'Scheduled',
  ],
  [
    '450',
    'Arrange climate-controlled transport for the atlas',
    'Tomas Ibarra,Maya Bennett',
    'Transport',
    '21 Apr',
    58,
    'Needs review',
    'Scheduled',
  ],
  [
    '457',
    'Write labels for the lighthouse lens',
    'Leonie Park,Elias Reed',
    'Interpretation',
    '29 Apr',
    37,
    'Pending',
    'Scheduled',
  ],
  [
    '464',
    'Secure a courier for the brass chronometer',
    'Elias Reed,Nadia Benali,Tomas Ibarra',
    'Transport',
    '06 May',
    29,
    'Delayed',
    'Scheduled',
  ],
  [
    '471',
    'Test audio description at the listening station',
    'Maya Bennett',
    'Access',
    '13 May',
    51,
    'On schedule',
    'Scheduled',
  ],
  [
    '478',
    'Conserve the storm signal flags',
    'Nadia Benali,Leonie Park',
    'Conservation',
    '20 May',
    76,
    'On schedule',
    'In preparation',
  ],
  [
    '485',
    'Mount the coastal survey photographs',
    'Maya Bennett,Mika Solis',
    'Installation',
    '27 May',
    88,
    'On schedule',
    'In preparation',
  ],
  [
    '492',
    'Verify captions for the pilot interviews',
    'Mika Solis,Elias Reed',
    'Interpretation',
    '03 Jun',
    67,
    'Needs review',
    'In preparation',
  ],
  [
    '499',
    'Inspect the humidity sensors in gallery two',
    '',
    'Conservation',
    '10 Jun',
    41,
    'Delayed',
    'In preparation',
  ],
  [
    '506',
    'Rehearse the school-group route',
    'Tomas Ibarra,Maya Bennett',
    'Access',
    '17 Jun',
    82,
    'On schedule',
    'In preparation',
  ],
  [
    '513',
    'Complete loan paperwork for the sea charts',
    'Tomas Ibarra,Maya Bennett',
    'Loans',
    '24 Jun',
    100,
    'Ready',
    'Ready',
  ],
  [
    '520',
    'Digitize the 1891 harbor logbook',
    'Leonie Park,Elias Reed',
    'Research',
    '01 Jul',
    100,
    'Ready',
    'Ready',
  ],
  [
    '527',
    'Install the entrance orientation map',
    'Mika Solis,Nadia Benali',
    'Installation',
    '08 Jul',
    100,
    'Ready',
    'Ready',
  ],
];
export const initialTasks: Task[] = rows.map(
  ([id, title, owners, label, due, progress, signal, stage]) => ({
    id: `EXH-${id}`,
    title,
    owners: owners ? owners.split(',') : [],
    label,
    due,
    progress,
    signal,
    stage,
  }),
);
