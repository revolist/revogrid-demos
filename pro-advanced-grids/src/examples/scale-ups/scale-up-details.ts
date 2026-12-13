import {
  percentChange,
  quarterDirections,
  scoreComponents,
} from './scale-up-financials';
import { scoreCompany, previousCompanyScore } from './scale-up-projection';
import type { Company } from './data/scale-up-data';
export const scaleQuarterLabels = [
  'Q3 2024',
  'Q4 2024',
  'Q1 2025',
  'Q2 2025',
  'Q3 2025',
  'Q4 2025',
  'Q1 2026',
  'Q2 2026',
  'Q3 2026',
];
/** Position within the current filtered list. An excluded company stays open without navigation. */
export function companyPeerNavigation(index: number, count: number) {
  const included = index >= 0;
  return {
    label: included ? `${index + 1} of ${count}` : 'Outside the current filter',
    count: included ? count : 0,
    previousDisabled: index <= 0,
    nextDisabled: !included || index >= count - 1,
  };
}

export function canSetCompanyStage(company: Company, stage: string) {
  return !(
    ['Shortlisted', 'In Talks'].includes(stage) &&
    (Object.values(company.screening).includes('No') ||
      company.audited === 'No')
  );
}
export function companyDetail(company: Company) {
  const score = scoreCompany(company),
    previousScore = previousCompanyScore(company);
  const components = scoreComponents(
    company.growth,
    company.margin,
    company.revenue,
  );
  const revenue = [
    ['FY23', company.priorRevenue, null],
    ['FY24', company.previousRevenue, company.priorRevenue],
    ['FY25', company.revenue, company.previousRevenue],
  ] as [string, number | null, number | null][];
  const revenueMaximum = Math.max(1, ...revenue.map(([, value]) => value ?? 0));
  const earnings = [
    ['FY24', company.previousEbitda, company.previousRevenue],
    [
      'FY25',
      company.margin == null ? null : (company.revenue * company.margin) / 100,
      company.revenue,
    ],
  ] as const;
  const staffMaximum = Math.max(
    1,
    ...company.staffSeries.map((value) => value ?? 0),
  );
  const quarters = company.staffSeries
    .map((value, index) => ({
      label: scaleQuarterLabels[index],
      value,
      delta: index
        ? percentChange(value, company.staffSeries[index - 1])
        : null,
    }))
    .reverse();
  return {
    score,
    previousScore,
    components,
    revenue,
    revenueMaximum,
    earnings,
    staffMaximum,
    quarters,
    directions: quarterDirections(company.staffSeries),
  };
}
export function exportCompanyCsv(company: Company) {
  const quote = (value: unknown) =>
    `"${String(value ?? '').replace(/"/g, '""')}"`;
  const rows = [
    [
      'Company',
      'Province',
      'City',
      'Sector',
      'Revenue FY23',
      'Revenue FY24',
      'Revenue FY25',
      'EBITDA FY24',
      'EBITDA FY25',
      'Staff',
      'Score',
    ],
    [
      company.label,
      company.province,
      company.city,
      company.sectorName,
      company.priorRevenue,
      company.previousRevenue,
      company.revenue,
      company.previousEbitda,
      company.margin == null ? null : (company.margin * company.revenue) / 100,
      company.staff,
      scoreCompany(company),
    ],
  ];
  const url = URL.createObjectURL(
    new Blob([rows.map((row) => row.map(quote).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `${company.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-index.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
