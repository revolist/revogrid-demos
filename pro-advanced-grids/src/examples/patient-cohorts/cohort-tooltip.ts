import { TooltipController } from '@revolist/ui/core/popover-controller';
import { createBenchmarkCardContent } from '@revolist/ui/benchmark-card';
import '@revolist/ui/benchmark-card.scss';

/** Bind the shared benchmark tooltip to a Patient Access grid. */
export function bindCohortTooltip(grid: HTMLRevoGridElement) {
  const tooltip = new TooltipController();
  tooltip.bind(grid, '', {
    filter: '[data-benchmark-label]',
    delay: 200,
    side: 'bottom',
    align: 'end',
    sideOffset: 4,
    width: 290,
    style: {
      pointerEvents: 'none',
      '--rv-tooltip-bg': 'var(--rv-ui-surface)',
      '--rv-tooltip-fg': 'var(--rv-ui-text)',
      '--rv-benchmark-progress-track': 'var(--rv-ui-border)',
      '--rv-benchmark-progress-fill': 'var(--rv-ui-text)',
    },
    renderContent: ({ target }) => {
      const anchor = target as HTMLElement;
      const document = anchor.ownerDocument;
      const {
        benchmarkLabel: title = '',
        benchmarkOutcome: badge = '',
        benchmarkDescription: description = '',
        benchmarkCount: count = '',
        benchmarkAnswers: answers = '',
        benchmarkRate = '0',
        benchmarkAverage = '0',
      } = anchor.dataset;
      const rate = Number(benchmarkRate),
        average = Number(benchmarkAverage);
      if (!Number.isFinite(rate) || !Number.isFinite(average)) return '';
      const delta = rate - average;
      const favorable = badge === 'Hold' ? delta < 0 : delta > 0;
      const changeTone =
        delta === 0 ? 'neutral' : favorable ? 'positive' : 'negative';
      return createBenchmarkCardContent(document, {
        title,
        badge,
        description,
        value: `${rate}%`,
        detail: `${count} of ${answers} answers`,
        change: `${delta > 0 ? '+' : ''}${delta} pts`,
        changeTone,
        benchmark: `Cohort average ${average}%`,
        progress: { value: rate, label: `${rate}%` },
      });
    },
  });
  return () => tooltip.destroy();
}
