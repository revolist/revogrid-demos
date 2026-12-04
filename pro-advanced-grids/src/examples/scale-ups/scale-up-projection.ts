import type { DataType } from '@revolist/revogrid';
import type { MergeData } from '@revolist/revogrid-pro';
import { total } from '../../shared/workbench-values';
import { provinces, flags, type Company } from './data/scale-up-data';
import { summarizeScreening } from './scale-up-screening';
import {
  indexScore,
  averageScore,
  percentChange,
  aggregateQuarterDirections,
} from './scale-up-financials';

export function scoreCompany(company: Company) {
  return indexScore(company.growth, company.margin, company.revenue);
}
export function previousCompanyScore(company: Company) {
  return indexScore(
    percentChange(company.previousRevenue, company.priorRevenue),
    company.previousRevenue && company.previousEbitda != null
      ? (company.previousEbitda / company.previousRevenue) * 100
      : null,
    company.previousRevenue,
  );
}
function matchesScaleUp(query: string, ...values: string[]) {
  const key = query.trim().toLowerCase();
  return values.some((value) => value.toLowerCase().includes(key));
}
export function projectScaleUps(
  companies: Company[],
  query: string,
  provinceFilter: string,
  stageFilter: string,
  rankBy: string,
  expanded: ReadonlySet<string>,
  compact: boolean,
) {
  const visible = companies.filter(
    (row) =>
      (provinceFilter === 'All provinces' || row.province === provinceFilter) &&
      (stageFilter === 'All companies' ||
        row.stage === 'Shortlisted' ||
        row.stage === 'In Talks') &&
      matchesScaleUp(
        query,
        row.label,
        row.province,
        row.sector,
        row.sectorName,
      ),
  );
  const rankings = provinces.flatMap((label) => {
    const items = visible.filter((row) => row.province === label);
    if (!items.length) return [];
    const revenue = total(items, (row) => row.revenue);
    const comparableRevenue = items.filter(
      (row) => row.previousRevenue != null,
    );
    const previousRevenue = total(
      comparableRevenue,
      (row) => row.previousRevenue ?? 0,
    );
    const currentComparableRevenue = total(
      comparableRevenue,
      (row) => row.revenue,
    );
    const previousGrowthItems = items.filter(
      (row) => row.previousRevenue != null && row.priorRevenue != null,
    );
    const priorRevenue = total(
      previousGrowthItems,
      (row) => row.priorRevenue ?? 0,
    );
    const previousForGrowth = total(
      previousGrowthItems,
      (row) => row.previousRevenue ?? 0,
    );
    const staff = total(items, (row) => row.staff ?? 0);
    const comparableStaff = items.filter(
      (row) =>
        row.staffSeries.at(-5) != null &&
        row.staffSeries.at(-5)! > 0 &&
        row.staffSeries.at(-1) != null,
    );
    const previousStaff = total(
      comparableStaff,
      (row) => row.staffSeries.at(-5) ?? 0,
    );
    const currentComparableStaff = total(
      comparableStaff,
      (row) => row.staffSeries.at(-1) ?? 0,
    );
    const currentScores = averageScore(items.map(scoreCompany));
    const priorScores = averageScore(items.map(previousCompanyScore));
    return [
      {
        label,
        items,
        group: true,
        expanded: expanded.has(label),
        score: currentScores,
        previousScore: priorScores,
        scoreChange:
          currentScores != null && priorScores != null
            ? currentScores - priorScores
            : null,
        revenue,
        staff,
        margin: revenue
          ? total(items, (row) => (row.margin ?? 0) * row.revenue) / revenue
          : null,
        growth: percentChange(currentComparableRevenue, previousRevenue),
        previousGrowth: priorRevenue
          ? (previousForGrowth / priorRevenue - 1) * 100
          : null,
        previousRevenue: comparableRevenue.length ? previousRevenue : null,
        staffGrowth: percentChange(currentComparableStaff, previousStaff),
        staffHistory: aggregateQuarterDirections(
          items.map((row) => row.staffSeries),
        ),
        staffSeries: Array.from({ length: 9 }, (_, index) => {
          const values = items
            .map((item) => item.staffSeries[index])
            .filter((value): value is number => value != null);
          return values.length
            ? values.reduce((sum, value) => sum + value, 0)
            : null;
        }),
        screenCounts: Object.fromEntries(
          flags.map((flag) => [
            flag,
            summarizeScreening(items.map((item) => item.screening[flag])),
          ]),
        ),
        ...Object.fromEntries(
          flags.map((flag) => [
            flag,
            `${items.filter((item) => item.screening[flag] === 'Yes').length}/${items.length}`,
          ]),
        ),
      },
    ];
  });
  const sortBy =
    rankBy === 'Revenue' ? 'revenue' : rankBy === 'Growth' ? 'growth' : 'score';
  const companyRank = (company: Company) =>
    sortBy === 'revenue'
      ? company.revenue
      : sortBy === 'growth'
        ? company.growth
        : scoreCompany(company);
  rankings.sort(
    (a, b) =>
      Number(b[sortBy] ?? -Infinity) - Number(a[sortBy] ?? -Infinity) ||
      a.label.localeCompare(b.label),
  );
  const provinceRanks = new Map(
    rankings.map((group, index) => [group.label, index + 1]),
  );
  const ranges: MergeData[] = [];
  let start = 0;
  const source: DataType[] = rankings.flatMap(
    ({ items, ...group }, index): DataType[] => {
      const open = group.expanded || !!query;
      const province = {
        province: group.label,
        provinceHead: true,
        expanded: open,
        rank: index + 1,
        provinceScore: group.score,
        provinceScoreChange: group.scoreChange,
        scoreChange: group.scoreChange,
        provinceCount: items.length,
        provinceRevenue: group.revenue,
        provinceStaff: group.staff,
      };
      if (!open) {
        start++;
        return [
          {
            ...group,
            ...province,
            companies: items,
            label: `${items.length} companies`,
            mark: '◉',
          },
        ];
      }
      if (compact) {
        return [
          { ...group, ...province, label: group.label },
          ...items
            .slice()
            .sort(
              (a, b) =>
                (companyRank(b) ?? -Infinity) - (companyRank(a) ?? -Infinity) ||
                a.label.localeCompare(b.label),
            )
            .map((company) => ({
              ...company,
              ...company.screening,
              company,
              score: scoreCompany(company),
              scoreChange:
                scoreCompany(company) != null &&
                previousCompanyScore(company) != null
                  ? scoreCompany(company)! - previousCompanyScore(company)!
                  : null,
              subtitle: company.sector,
              mark: company.label.charAt(0),
            })),
        ];
      }
      if (items.length > 1) {
        ranges.push(
          { row: start, rowSpan: items.length, column: 0 },
          { row: start, rowSpan: items.length, column: 1 },
        );
      }
      start += items.length;
      return items
        .slice()
        .sort(
          (a, b) =>
            (companyRank(b) ?? -Infinity) - (companyRank(a) ?? -Infinity) ||
            a.label.localeCompare(b.label),
        )
        .map((company, row) => ({
          ...company,
          ...company.screening,
          ...(row === 0 ? province : {}),
          company,
          score: scoreCompany(company),
          scoreChange:
            scoreCompany(company) != null &&
            previousCompanyScore(company) != null
              ? scoreCompany(company)! - previousCompanyScore(company)!
              : null,
          subtitle: company.sector,
          mark: company.label.charAt(0),
        }));
    },
  );
  const screening = visible.flatMap((row) =>
    flags.map((flag) => row.screening[flag]),
  );
  const revenue = total(visible, (row) => row.revenue);
  const comparableRevenue = visible.filter(
    (row) => row.previousRevenue != null,
  );
  const previousRevenue = total(
    comparableRevenue,
    (row) => row.previousRevenue ?? 0,
  );
  const comparableCurrentRevenue = total(
    comparableRevenue,
    (row) => row.revenue,
  );
  const staff = total(visible, (row) => row.staff ?? 0);
  const comparableStaff = visible.filter(
    (row) =>
      row.staffSeries.at(-5) != null &&
      row.staffSeries.at(-5)! > 0 &&
      row.staffSeries.at(-1) != null,
  );
  const previousStaff = total(
    comparableStaff,
    (row) => row.staffSeries.at(-5) ?? 0,
  );
  const currentComparableStaff = total(
    comparableStaff,
    (row) => row.staffSeries.at(-1) ?? 0,
  );
  const revenueChange = percentChange(
    comparableCurrentRevenue,
    previousRevenue,
  );
  const staffChange = percentChange(currentComparableStaff, previousStaff);
  const currentScore = averageScore(visible.map(scoreCompany));
  const priorScore = averageScore(visible.map(previousCompanyScore));
  const scoreChange =
    currentScore != null && priorScore != null
      ? currentScore - priorScore
      : null;
  const marginComparable = visible.filter(
    (row) => row.previousRevenue != null && row.previousEbitda != null,
  );
  const previousMarginRevenue = total(
    marginComparable,
    (row) => row.previousRevenue ?? 0,
  );
  const previousMargin = previousMarginRevenue
    ? (total(marginComparable, (row) => row.previousEbitda ?? 0) /
        previousMarginRevenue) *
      100
    : null;
  const currentMargin = revenue
    ? total(visible, (row) => (row.margin ?? 0) * row.revenue) / revenue
    : null;
  const countryRow = {
    label: `${visible.length} companies`,
    total: true,
    province: 'Netherlands',
    score: currentScore,
    revenue: total(visible, (row) => row.revenue),
    staff: total(visible, (row) => row.staff ?? 0),
    growth: 0,
    screenCounts: Object.fromEntries(
      flags.map((flag) => [
        flag,
        summarizeScreening(visible.map((item) => item.screening[flag])),
      ]),
    ),
    ...Object.fromEntries(
      flags.map((flag) => [
        flag,
        `${visible.filter((row) => row.screening[flag] === 'Yes').length}/${visible.length}`,
      ]),
    ),
  };
  const revenueMaximum = Math.max(
    0,
    ...source.map((item) => Number(item.revenue) || 0),
  );
  const revenueBenchmark = visible.length ? revenue / visible.length : null;
  const marginBenchmark = revenue
    ? total(visible, (item) => (item.margin ?? 0) * item.revenue) / revenue
    : 0;
  const gridRows = source.map((row) => ({
    ...row,
    revenueMaximum,
    revenueBenchmark,
    marginBenchmark,
  }));
  return {
    visible,
    rankings,
    provinceRanks,
    ranges,
    source,
    screening,
    revenue,
    staff,
    revenueChange,
    staffChange,
    currentScore,
    scoreChange,
    previousMargin,
    currentMargin,
    countryRow,
    gridRows,
  };
}
