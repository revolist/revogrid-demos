import { campaignOwners } from './data/campaign-fixtures';
import { personPortrait } from '../../../../composables/demo-portraits';
import { flags, marks } from './campaign-model';

export const channels = [
  'LinkedIn Ads',
  'Microsoft Ads',
  'Twitch',
  'TikTok',
  'Pinterest',
  'Meta Ads',
];
export const states = ['Live', 'Learning', 'Limited', 'Paused', 'Ended'];
export const markets = [
  'US',
  'GB',
  'CA',
  'AU',
  'DE',
  'FR',
  'ES',
  'JP',
  'BR',
  'MX',
];
export const owners = campaignOwners;
export const audiences = [
  'Prospecting',
  'Retargeting',
  'Brand Search',
  'Lookalike',
  'Winback',
];
export const marketNames: Record<string, string> = {
  US: 'United States',
  GB: 'United Kingdom',
  CA: 'Canada',
  AU: 'Australia',
  DE: 'Germany',
  FR: 'France',
  ES: 'Spain',
  JP: 'Japan',
  BR: 'Brazil',
  MX: 'Mexico',
};
export type CampaignOptionKind = 'channel' | 'market' | 'owner' | 'status';
export function renderCampaignOption(
  kind: CampaignOptionKind,
  h: (...args: any[]) => any,
  option: { label: string; value: string },
) {
  const value = String(option.value);
  const content =
    kind === 'owner'
      ? h('img', {
          class: 'campaign-owner-photo',
          src: personPortrait(value),
          alt: '',
        })
      : kind === 'channel'
        ? h('i', {
            class: `fa-brands ${marks[value] ?? ''}`,
            'aria-hidden': 'true',
          })
        : kind === 'market'
          ? h(
              'span',
              { 'aria-hidden': 'true' },
              flags[
                markets.find((code) => marketNames[code] === value) ?? ''
              ] ?? '',
            )
          : h('span', {
              class: `campaign-choice-status is-${value.toLowerCase()}`,
              'aria-hidden': 'true',
            });
  return h(
    'span',
    { class: `campaign-rich-option campaign-rich-option--${kind}` },
    [content, h('span', {}, option.label)],
  );
}
