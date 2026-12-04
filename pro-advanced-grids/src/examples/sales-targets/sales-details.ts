import {
  fixtures,
  months,
  season,
  readStores,
  varianceMoney,
  type Store,
} from './sales-model';

export const managers: Record<string, string> = {
  mgr_ms: 'Mira Stone',
  mgr_aj: 'Alex Johnson',
  mgr_tp: 'Theo Park',
  mgr_ns: 'Nina Santos',
  mgr_ew: 'Emma Wilson',
  mgr_lg: 'Leo Grant',
  mgr_nv: 'Nora Vale',
  mgr_lo: 'Lucia Ortega',
  mgr_dk: 'David Kim',
  mgr_sc: 'Sarah Chen',
};
export const countryOptions = [
  ...new Map(
    fixtures.map(([region, , country, flag]) => [
      country,
      { region, country, flag },
    ]),
  ).values(),
];

export const dollar = (value: number) =>
  `$${Math.round(value).toLocaleString('en-US')}`;
export const signedVariance = (value: number) =>
  `${value < 0 ? '−' : '+'}${varianceMoney(Math.abs(value))}`;
export const periodLabel = (index: number) =>
  `${months[index]} ${index < 2 ? 2025 : 2026}`;

export function exportStoreCsv(store: Store) {
  const quote = (value: unknown) =>
    `"${String(value ?? '').replace(/"/g, '""')}"`;
  const records = [
    ['Month', 'Actual', 'Target'],
    ...months.map((name, index) => [
      periodLabel(index),
      store.missingSales[index] ? '' : store.sales[index],
      store.monthlyTargets?.[index] ?? '',
    ]),
  ];
  const url = URL.createObjectURL(
    new Blob(
      [records.map((record) => record.map(quote).join(',')).join('\r\n')],
      { type: 'text/csv;charset=utf-8' },
    ),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `${store.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-sales.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Values shared by each framework's store detail view. */
export function storeDetail(store: Store, month: number) {
  const targets =
    store.monthlyTargets ?? season.map((value) => store.target * value);
  const result = readStores([store], month);
  const periods = [
    [
      'Month',
      periodLabel(month),
      result.comparableActual0,
      result.target0,
      result.variance0,
      result.ratio0,
    ],
    [
      'Last 3 Months',
      `${months[Math.max(0, month - 2)]} to ${periodLabel(month)}`,
      result.comparableActual1,
      result.target1,
      result.variance1,
      result.ratio1,
    ],
    [
      'Year to Date',
      `Nov 2025 to ${periodLabel(month)}`,
      result.comparableActual2,
      result.target2,
      result.variance2,
      result.ratio2,
    ],
  ] as const;
  const opened = store.opened
    ? new Date(`${store.opened}T00:00:00Z`).toLocaleDateString('en-US', {
        timeZone: 'UTC',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Not opened';
  return {
    targets,
    periods,
    opened,
    chartMax: Math.max(1, ...store.sales, ...targets) * 1.04,
  };
}
export function storeStandingLabel(ratio: number | null) {
  return ratio === null
    ? 'No comparison'
    : ratio >= 100
      ? 'On Target'
      : Math.round(ratio) >= 95
        ? 'Close'
        : 'Behind';
}
