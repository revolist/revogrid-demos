export type PlannerAnalyticsEvent =
  | 'demo_opened'
  | 'breakdown_simulated'
  | 'alternative_generated'
  | 'proposal_approved'
  | 'integration_example_opened'
  | 'consultation_requested';

export interface PlannerAnalytics {
  action: PlannerAnalyticsEvent;
  strategy?: string;
}

/** Host event for an existing analytics integration. The standalone host bridges to the consented data layer. */
export function pushPlannerAnalytics(detail: PlannerAnalytics) {
  const consent = document.cookie
    .split(';')
    .find((entry) => entry.trim().startsWith('cookieyes-consent='));
  if (!consent) return;
  try {
    if (
      !/(?:^|[,=])analytics:yes(?:,|$)/.test(decodeURIComponent(consent.trim()))
    )
      return;
  } catch {
    return;
  }
  const host = window as Window & { dataLayer?: Record<string, unknown>[] };
  (host.dataLayer ??= []).push({
    event:
      detail.action === 'demo_opened'
        ? 'demo_view'
        : detail.action === 'integration_example_opened'
          ? 'demo_implementation_open'
          : 'demo_action',
    demo_id: 'embedded-production-planning',
    demo_name: 'Embedded Production Planning',
    demo_slug: 'embedded-production-planning',
    demo_tier: 'pro',
    action_id: detail.action,
    placement: 'workspace',
    ...(detail.strategy ? { experiment_variant: detail.strategy } : {}),
  });
}
