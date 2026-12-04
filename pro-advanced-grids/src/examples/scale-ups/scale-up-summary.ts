import { number, pct, total } from '../../shared/workbench-values';
import type { Workbench } from '../../shared/workbench-ui';
import { euros, type Company } from './data/scale-up-data';
import { scoreCompany, type projectScaleUps } from './scale-up-projection';
export function scaleSummary(
  projection: ReturnType<typeof projectScaleUps>,
): Parameters<Workbench['stats']>[0] {
  const {
    visible,
    rankings,
    screening,
    revenueChange,
    staff,
    staffChange,
    currentScore,
    scoreChange,
    previousMargin,
    currentMargin,
  } = projection;
  const signed = (value: number | null, suffix = '%') =>
    value === null
      ? '–'
      : `${value >= 0 ? '+' : ''}${value.toFixed(1)}${suffix}`;

  const marginCompanies = visible.filter((row) => row.margin != null);
  const hiringCompanies = visible.filter((row) => row.staffGrowth != null);
  const scoredCompanies = visible.filter((row) => scoreCompany(row) != null);
  const pointTooltip =
    (
      companies: Company[],
      metricLabel: string,
      format: (value: number) => string,
    ) =>
    (value: number, index: number) => ({
      title: companies[index].label,
      subtitle: `${companies[index].province}, ${companies[index].sector}`,
      metricLabel,
      metricValue: format(value),
    });
  return [
    [
      '2026 Index, FY25 vs FY24',
      `🇳🇱  ${visible.length} ${visible.length === 1 ? 'company' : 'companies'}`,
      `in ${rankings.length} ${rankings.length === 1 ? 'province' : 'provinces'} · ${visible.filter((row) => row.stage === 'Shortlisted' || row.stage === 'In Talks').length} shortlisted or in talks`,
    ],
    [
      'Screen',
      screening.length
        ? `${Math.round((screening.filter((value) => value === 'Yes').length / screening.length) * 100)}% yes`
        : '–',
      `● Yes ${screening.filter((answer) => answer === 'Yes').length}  ● No ${screening.filter((answer) => answer === 'No').length}  ● N/A ${screening.filter((answer) => answer === 'N/A').length}`,
    ],
    [
      'Revenue FY25',
      euros(total(visible, (row) => row.revenue)),
      signed(revenueChange),
      visible.map((row) => row.revenue),
      euros,
      pointTooltip(visible, 'Revenue', euros),
    ],
    [
      'EBITDA Margin',
      currentMargin == null ? '–' : pct(currentMargin),
      currentMargin != null && previousMargin != null
        ? signed(currentMargin - previousMargin, ' pts')
        : '',
      marginCompanies.map((row) => row.margin!),
      pct,
      pointTooltip(marginCompanies, 'EBITDA', pct),
    ],
    [
      'Hiring',
      number(staff),
      signed(staffChange),
      hiringCompanies.map((row) => row.staffGrowth!),
      (value) => `${value > 0 ? '+' : ''}${Math.round(value)}%`,
      pointTooltip(
        hiringCompanies,
        'Hiring',
        (value) => `${value > 0 ? '+' : ''}${Math.round(value)}%`,
      ),
    ],
    [
      'Index',
      currentScore != null ? currentScore.toFixed(1) : '–',
      signed(scoreChange, ''),
      scoredCompanies.map((row) => scoreCompany(row)!),
      number,
      pointTooltip(scoredCompanies, 'Index', (value) => value.toFixed(1)),
    ],
  ];
}
