import { compactMoney, number, pct } from '../../shared/workbench-values.ts';
import type { Campaign } from './data/campaign-fixtures';
import type { summarizeCampaigns } from './campaign-summary';

/** Color changes by whether the metric improved, with lower CPA being better. */
export function campaignSummaryTone(
  summary: ReturnType<typeof summarizeCampaigns>,
  index: number,
) {
  const value =
    index === 3
      ? summary.conversionChange
      : index === 4
        ? summary.cpaChange
        : null;
  if (value === null) return '';
  return (index === 4 ? value <= 0 : value >= 0)
    ? 'campaign-change-good'
    : 'campaign-change-bad';
}

/** Summary cards use the same visible totals in each framework. */
export function campaignSummaryTiles(
  s: ReturnType<typeof summarizeCampaigns>,
  count: number,
): [string, string, string][] {
  const fmt = (value: number) =>
    new Intl.NumberFormat('en', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(value);
  const change = (value: number | null) =>
    value === null ? 'New' : `${value > 0 ? '+' : ''}${pct(value)}`;
  return [
    [
      'Below Target',
      number(s.below),
      `of ${count} ${count === 1 ? 'campaign' : 'campaigns'}`,
    ],
    [
      'Spend',
      compactMoney(s.spend),
      `${s.budget ? Math.round((s.spend / s.budget) * 100) : 0}% of ${compactMoney(s.budget)} budget`,
    ],
    [
      'Impressions',
      fmt(s.impressions),
      `${s.impressions ? pct((s.clicks / s.impressions) * 100) : '0%'} CTR`,
    ],
    ['Conversions', fmt(s.conversions), change(s.conversionChange)],
    [
      'Blended CPA',
      s.conversions
        ? new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
          }).format(s.spend / s.conversions)
        : '–',
      s.conversions ? change(s.cpaChange) : '–',
    ],
    [
      'Blended ROAS',
      s.spend ? `${(s.revenue / s.spend).toFixed(1)}x` : '–',
      `Target ${s.target.toFixed(1)}x`,
    ],
  ];
}
/** Export the selected campaigns with proper CSV escaping. */
export function exportCampaignSelection(selected: readonly Campaign[]) {
  const csv = [
    ['Campaign', 'Channel', 'Market', 'Status', 'Spend', 'Conversions', 'ROAS'],
    ...selected.map((row) => [
      row.label,
      row.channel,
      row.market,
      row.status,
      row.spend,
      row.conversions,
      row.spend ? row.revenue / row.spend : '',
    ]),
  ];
  const quote = (value: unknown) =>
    `"${String(value ?? '').replace(/"/g, '""')}"`;
  const url = URL.createObjectURL(
    new Blob([csv.map((line) => line.map(quote).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'selected-campaigns.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
