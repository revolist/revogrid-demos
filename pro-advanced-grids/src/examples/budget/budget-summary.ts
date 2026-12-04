import walletIcon from '@fortawesome/fontawesome-free/svgs/solid/wallet.svg?raw';
import spendIcon from '@fortawesome/fontawesome-free/svgs/solid/credit-card.svg?raw';
import forecastIcon from '@fortawesome/fontawesome-free/svgs/solid/chart-line.svg?raw';
import riskIcon from '@fortawesome/fontawesome-free/svgs/solid/triangle-exclamation.svg?raw';
import {
  createMetricTileElement,
  releaseMetricElement,
} from '@revolist/ui/native';
import { demoColors } from '../../../../composables/demo-colors';
import { money, pct, total } from '../../shared/workbench-values';
import { budgetLineTotals, contingencyScale } from './budget-math';
import type { Line } from './budget-model';
import type { projectBudgetRows } from './budget-projection';
import '@revolist/ui/metric-panel.scss';

export function mountBudgetSummary(host: HTMLElement, compactMetrics: boolean) {
  let metricCards: HTMLElement[] = [];
  const releaseCards = () => {
    metricCards.forEach(releaseMetricElement);
    metricCards = [];
  };
  function update(
    visible: Line[],
    summary: ReturnType<typeof projectBudgetRows>['summary'],
    reserve: number,
  ) {
    const risk = total(visible, (row) =>
      Math.max(0, -budgetLineTotals(row).delta),
    );
    const overCount = visible.filter(
      (row) => budgetLineTotals(row).delta < 0,
    ).length;
    const contingency = contingencyScale(
      summary.budget,
      summary.forecast,
      reserve,
    );
    const cards = [
      {
        name: 'At Risk',
        value: money(risk),
        detailLead: `${overCount} of ${visible.length}`,
        detailRest: ' lines over',
        progress: contingency.progress,
        captionLead: money(contingency.overrun),
        captionRest: ` net overrun · ${money(Math.abs(contingency.remaining))} ${contingency.remaining < 0 ? 'beyond contingency' : 'remaining'}`,
      },
      {
        name: 'Total Budget',
        value: money(summary.budget),
        detailLead: money(reserve),
        detailRest: ' contingency',
        progress: summary.spent ?? 0,
        captionLead: `${Math.round(summary.spent ?? 0)}%`,
        captionRest: ' of budget spent',
      },
      {
        name: 'Actual Spend',
        value: money(summary.actual),
        detailLead: money(Math.max(0, summary.forecast - summary.actual)),
        detailRest: ' still projected',
        progress: summary.forecast
          ? (summary.actual / summary.forecast) * 100
          : 0,
        captionLead: `${summary.forecast ? Math.round((summary.actual / summary.forecast) * 100) : 0}%`,
        captionRest: ' of the forecast billed',
      },
      {
        name: 'Forecast',
        value: money(summary.forecast),
        detailLead: `${summary.budget && summary.forecast > summary.budget ? '+' : ''}${summary.budget ? pct((summary.forecast / summary.budget - 1) * 100) : '–'}`,
        detailRest: ' vs. budget',
        progress: summary.budget
          ? (summary.forecast / summary.budget) * 100
          : 0,
        captionLead: summary.budget
          ? pct((summary.forecast / summary.budget) * 100)
          : '–',
        captionRest: ' of approved budget',
      },
    ];
    {
      host.hidden = false;
      releaseCards();
      const accents = [
        demoColors.pink,
        demoColors.purple,
        demoColors.teal,
        demoColors.blue,
      ];
      const icons = [riskIcon, walletIcon, spendIcon, forecastIcon];
      metricCards = cards.map((card, index) =>
        createMetricTileElement(document, {
          label: card.name,
          value: card.value,
          ...(compactMetrics
            ? { compact: { badge: `${Math.round(card.progress)}%` } }
            : {}),
          visual: {
            accent: accents[index],
            iconSvg: icons[index],
            detailLead: card.detailLead,
            detailRest: card.detailRest,
            ...(card.name === 'Forecast'
              ? {
                  detailTone:
                    summary.forecast > summary.budget
                      ? ('negative' as const)
                      : ('positive' as const),
                }
              : {}),
            progress: {
              value: card.progress,
              label:
                card.name === 'At Risk'
                  ? `${card.captionLead}${card.captionRest}; ${money(reserve)} contingency`
                  : `${card.captionLead}${card.captionRest}`,
              captionLead: card.captionLead,
              captionRest: card.captionRest,
            },
          },
        }),
      );
      host.replaceChildren(...metricCards);
    }
  }
  return { update, destroy: releaseCards };
}
