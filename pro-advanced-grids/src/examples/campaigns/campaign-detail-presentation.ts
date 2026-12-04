import { compactMoney, number } from '../../shared/workbench-values';
import type { Campaign } from './data/campaign-fixtures';
import {
  campaignWeeks,
  changePercent,
  safeRatio,
} from './campaign-detail-model';
import { flags } from './campaign-model';
import { marketNames } from './campaign-options';
export const campaignDollars = (value: number) =>
  `$${Math.round(value).toLocaleString('en-US')}`;
export const campaignDate = (offset: number) =>
  new Date(Date.UTC(2026, 8, 6 + offset)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
export const campaignCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});
const compact = (value: number) =>
  new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
const percentage = (value: number | null) =>
  value === null ? 'New' : `${value > 0 ? '+' : ''}${value.toFixed(1)}%`;
export interface CampaignDefinition {
  title: string;
  items: [string, string][];
}
export function campaignDetailPresentation(row: Campaign) {
  const cpa = safeRatio(row.spend, row.conversions),
    priorCpa = safeRatio(row.previousSpend, row.previousConversions),
    roas = safeRatio(row.revenue, row.spend);
  const stats: [string, string, string][] = [
    [
      'Spend',
      compactMoney(row.spend),
      row.budget
        ? `${Math.round((row.spend / row.budget) * 100)}% of ${compactMoney(row.budget)}`
        : 'No budget',
    ],
    [
      'Conversions',
      number(row.conversions),
      percentage(changePercent(row.conversions, row.previousConversions)),
    ],
    [
      'CPA',
      cpa === null ? '–' : campaignCurrency.format(cpa),
      percentage(
        cpa === null || priorCpa === null ? null : changePercent(cpa, priorCpa),
      ),
    ],
    [
      'ROAS',
      roas === null ? '–' : `${roas.toFixed(1)}x`,
      `Target ${row.target.toFixed(1)}x`,
    ],
  ];
  const overview: CampaignDefinition[] = [
    {
      title: 'Campaign',
      items: [
        ['Owner', row.owner || 'Unassigned'],
        [
          'Market',
          `${flags[row.market] ?? ''} ${marketNames[row.market] ?? row.market}`,
        ],
        ['Type', row.audience],
        [
          'Delivery',
          row.activeFrom > row.activeTo
            ? 'No delivery yet'
            : `Serving since ${campaignDate(row.activeFrom)}`,
        ],
      ],
    },
    {
      title: 'Subscription funnel',
      items: [
        ['Trial starts', number(row.trialStarts)],
        ['Paid subscriptions', number(row.conversions)],
        [
          'Trial to paid',
          row.trialStarts
            ? `${((row.conversions / row.trialStarts) * 100).toFixed(1)}%`
            : '–',
        ],
      ],
    },
    {
      title: 'Budget',
      items: [
        ['30-day budget', campaignDollars(row.budget)],
        [
          'Spent',
          `${campaignDollars(row.spend)}${row.budget ? `  ${Math.round((row.spend / row.budget) * 100)}% paced` : ''}`,
        ],
        ['Revenue', campaignDollars(row.revenue)],
        ['Target ROAS', `${row.target.toFixed(1)}x`],
      ],
    },
  ];
  const ctr = safeRatio(row.clicks, row.impressions),
    rate = safeRatio(row.conversions, row.clicks),
    cpm = safeRatio(row.spend * 1000, row.impressions),
    cpc = safeRatio(row.spend, row.clicks),
    value = safeRatio(row.revenue, row.conversions);
  const audience: CampaignDefinition[] = [
    {
      title: 'Funnel',
      items: [
        ['Impressions', compact(row.impressions)],
        [
          'Clicks',
          `${compact(row.clicks)}${ctr === null ? '' : `  ${(ctr * 100).toFixed(1)}% CTR`}`,
        ],
        [
          'Conversions',
          `${number(row.conversions)}${rate === null ? '' : `  ${(rate * 100).toFixed(1)}% of clicks`}`,
        ],
      ],
    },
    {
      title: 'Unit Costs',
      items: [
        ['CPM', cpm === null ? '–' : campaignCurrency.format(cpm)],
        ['CPC', cpc === null ? '–' : campaignCurrency.format(cpc)],
        ['Order value', value === null ? '–' : campaignCurrency.format(value)],
      ],
    },
  ];
  return {
    stats,
    overview,
    audience,
    cpa,
    weeks: campaignWeeks(row.dailySpend, row.trend),
    buyers: Math.round((row.conversions * row.buyers) / 100),
  };
}
