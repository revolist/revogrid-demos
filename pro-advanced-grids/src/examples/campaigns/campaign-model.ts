import type { Campaign } from './data/campaign-fixtures';
import { summarizeCampaigns } from './campaign-summary';

export const flags: Record<string, string> = {
  BR: '🇧🇷',
  MX: '🇲🇽',
  FR: '🇫🇷',
  US: '🇺🇸',
  GB: '🇬🇧',
  DE: '🇩🇪',
  CA: '🇨🇦',
  AU: '🇦🇺',
  ES: '🇪🇸',
  JP: '🇯🇵',
};
export const marks: Record<string, string> = {
  'LinkedIn Ads': 'fa-linkedin',
  'Microsoft Ads': 'fa-microsoft',
  Twitch: 'fa-twitch',
  TikTok: 'fa-tiktok',
  Pinterest: 'fa-pinterest',
  'Meta Ads': 'fa-meta',
};

export function toGridRow(row: Campaign) {
  return {
    ...row,
    campaign: row,
    brandIcon: marks[row.channel],
    subtitleFlag: flags[row.market] ?? '',
    subtitle: `${row.market} · ${row.audience ?? row.channel}`,
    roas: row.spend ? row.revenue / row.spend : null,
    paidRate: row.trialStarts
      ? (row.conversions / row.trialStarts) * 100
      : null,
    cpa: row.conversions ? row.spend / row.conversions : null,
    change: row.previousConversions
      ? (row.conversions / row.previousConversions - 1) * 100
      : undefined,
    cpaChange:
      row.previousConversions && row.previousSpend && row.conversions
        ? (row.spend /
            row.conversions /
            (row.previousSpend / row.previousConversions) -
            1) *
          100
        : undefined,
  };
}

/** Apply the shared toolbar and grid filters before computing campaign totals. */
export function projectCampaigns(options: {
  rows: readonly Campaign[];
  query: string;
  pacing: string;
  belowTargetOnly: boolean;
  matchesGridFilter?: (row: Campaign) => boolean;
}) {
  const query = options.query.trim().toLowerCase();
  const candidates = options.rows.filter(
    (row) =>
      [
        row.label,
        row.channel,
        row.market,
        row.id,
        row.owner,
        row.audience,
      ].some((value) => value.toLowerCase().includes(query)) &&
      (options.pacing === 'All budgets' ||
        (row.budget > 0 &&
          (options.pacing === '90% or more'
            ? row.spend / row.budget >= 0.9
            : row.spend / row.budget < 0.9))),
  );
  const matching = options.matchesGridFilter
    ? candidates.filter(options.matchesGridFilter)
    : candidates;
  const belowCount = summarizeCampaigns(matching).below;
  const filtered = options.belowTargetOnly
    ? matching.filter(
        (row) => row.spend > 0 && row.revenue / row.spend < row.target,
      )
    : matching;
  return { filtered, belowCount, summary: summarizeCampaigns(filtered) };
}

export type CampaignDraft = Pick<
  Campaign,
  | 'label'
  | 'channel'
  | 'audience'
  | 'market'
  | 'owner'
  | 'status'
  | 'budget'
  | 'target'
>;

export function createCampaignDraft(
  row: Campaign | undefined,
  defaultOwner: string,
): CampaignDraft {
  return {
    label: row?.label ?? '',
    channel: row?.channel ?? 'Microsoft Ads',
    audience: row?.audience ?? 'Prospecting',
    market: row?.market ?? 'US',
    owner: row?.owner ?? defaultOwner,
    status: row?.status ?? 'Learning',
    budget: row?.budget ?? 0,
    target: row?.target ?? 2.5,
  };
}

export function campaignNameError(
  name: string,
  rows: readonly Campaign[],
  current?: Campaign,
): string | undefined {
  const key = (value: string) =>
    value
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  if (!name.trim()) return 'Enter a campaign name.';
  if (
    rows.some(
      (item) => item.id !== current?.id && key(item.label) === key(name),
    )
  )
    return 'Another campaign has this name.';
  return undefined;
}
