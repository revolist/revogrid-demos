import {
  indexScore,
  percentChange,
  quarterDirections,
} from './scale-up-financials';
import type { Company, Flag } from './data/scale-up-data';
export const scaleSectors = [
  'Energy',
  'Food & Agri',
  'Health',
  'Industrial',
  'Logistics',
  'Mobility',
  'Software',
  'Water & Marine',
];
export const scaleStages = ['Tracked', 'Shortlisted', 'In Talks', 'Passed'];
export const scaleQuestions = [
  ['Founder', 'Founder still leads it'],
  ['Exports', 'A quarter of sales abroad'],
  ['Raising', 'Open to a round in 12 months'],
  ['Audited', 'Audited FY25 accounts'],
] as const;
export interface CompanyDraft {
  label: string;
  city: string;
  focus: string;
  founded: string | number;
  province: string;
  sectorName: string;
  stage: string;
  revenue24: string | number;
  revenue25: string | number;
  ebitda25: string | number;
  staff: string | number;
  answers: Record<Flag | 'Audited', string>;
}
export function createCompanyDraft(company?: Company): CompanyDraft {
  return {
    label: company?.label ?? '',
    city: company?.city ?? '',
    focus: company?.focus ?? '',
    founded: company ? String(company.founded) : '',
    province: company?.province ?? 'Utrecht',
    sectorName: company?.sectorName ?? 'Software',
    stage: company?.stage ?? 'Tracked',
    revenue24:
      company?.previousRevenue == null
        ? ''
        : String(company.previousRevenue / 1_000_000),
    revenue25: company ? String(company.revenue / 1_000_000) : '',
    ebitda25:
      company?.margin == null
        ? ''
        : String(
            Math.round(
              ((company.revenue * company.margin) / 100 / 1_000_000) * 10,
            ) / 10,
          ),
    staff: company?.staff == null ? '' : String(company.staff),
    answers: {
      Founder: company?.screening.Founder ?? 'N/A',
      Exports: company?.screening.Exports ?? 'N/A',
      Raising: company?.screening.Raising ?? 'N/A',
      Audited: company?.audited ?? 'N/A',
    },
  };
}
export function companyDraftError(
  draft: CompanyDraft,
  companies: readonly Company[],
  current?: Company,
) {
  const key = (value: string) =>
    value
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  if (!draft.label.trim()) return 'Enter a company name.';
  if (!draft.city.trim()) return 'Enter a city.';
  if (
    companies.some(
      (item) => item.id !== current?.id && key(item.label) === key(draft.label),
    )
  )
    return 'Another company has this name.';
  if (
    ['Shortlisted', 'In Talks'].includes(draft.stage) &&
    Object.values(draft.answers).includes('No')
  )
    return 'Clear every No in the screen first.';
  return undefined;
}
export function companyScorePreview(draft: CompanyDraft) {
  const revenue =
      draft.revenue25 === '' ? null : Number(draft.revenue25) * 1_000_000,
    previous =
      draft.revenue24 === '' ? null : Number(draft.revenue24) * 1_000_000,
    ebitda = draft.ebitda25 === '' ? null : Number(draft.ebitda25) * 1_000_000;
  return indexScore(
    percentChange(revenue, previous),
    revenue && ebitda != null ? (ebitda / revenue) * 100 : null,
    revenue,
  );
}
export function companyDraftValues(draft: CompanyDraft, company?: Company) {
  const revenue = Number(draft.revenue25) * 1_000_000,
    previousRevenue =
      draft.revenue24 === '' ? null : Number(draft.revenue24) * 1_000_000,
    ebitda = Number(draft.ebitda25) * 1_000_000,
    staff = draft.staff === '' ? null : Number(draft.staff);
  const staffSeries = company ? [...company.staffSeries] : Array(9).fill(null);
  staffSeries[staffSeries.length - 1] = staff;
  return {
    label: draft.label.trim(),
    province: draft.province,
    city: draft.city.trim(),
    sectorName: draft.sectorName,
    focus: draft.focus.trim(),
    sector: `${draft.focus.trim()}, ${draft.city.trim()}`,
    founded: Number(draft.founded),
    stage: draft.stage,
    revenue,
    previousRevenue,
    margin: revenue ? (ebitda / revenue) * 100 : null,
    growth: percentChange(revenue, previousRevenue),
    staff,
    staffSeries,
    staffGrowth: percentChange(staff, staffSeries.at(-5) ?? null),
    staffHistory: quarterDirections(staffSeries),
    screening: {
      Founder: draft.answers.Founder,
      Exports: draft.answers.Exports,
      Raising: draft.answers.Raising,
    },
    audited: draft.answers.Audited,
  };
}
export function createCompany(
  draft: CompanyDraft,
  companies: readonly Company[],
): Company {
  let sequence = 1;
  while (companies.some((company) => company.id === `co-new-${sequence}`))
    sequence++;
  return {
    ...companyDraftValues(draft),
    id: `co-new-${sequence}`,
    priorRevenue: null,
    previousEbitda: null,
  };
}

/** Apply a screening answer and return an undo callback and user-facing message. */
export function updateCompanyScreen(
  company: Company,
  key: Flag | 'Audited',
  value: string,
) {
  const previousStage = company.stage;
  const previous = key === 'Audited' ? company.audited : company.screening[key];
  if (key === 'Audited') company.audited = value;
  else company.screening[key] = value;
  if (
    ['Shortlisted', 'In Talks'].includes(company.stage ?? '') &&
    (Object.values(company.screening).includes('No') ||
      company.audited === 'No')
  )
    company.stage = 'Tracked';
  return {
    message: `${key} set to ${value}.${company.stage !== previousStage ? ' The company moved back to Tracked.' : ''}`,
    undo: () => {
      if (key === 'Audited') company.audited = previous;
      else company.screening[key] = previous;
      company.stage = previousStage;
    },
  };
}
